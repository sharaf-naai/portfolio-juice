"""Entry point. Run headless:

  blender -b -P scripts/blender/render_all.py                      # everything: orange turn + lineup stills
  blender -b -P scripts/blender/render_all.py -- --still orange     # one front still (test / approval)
  blender -b -P scripts/blender/render_all.py -- --turn orange      # the 96-frame turn only
  blender -b -P scripts/blender/render_all.py -- --lineup           # front stills for mojito + grape
  blender -b -P scripts/blender/render_all.py -- --toss orange      # the toss: the hero bottle tumbling in the air
  blender -b -P scripts/blender/render_all.py -- --fruit all        # fruit cutouts (or one: orange, slice, grape, lime)

Options: --samples N (default 128), --scale P (resolution %, default 100),
         --frames a-b (subset of the turn, 1-based), --angle DEG (still at an angle), --out DIR,
         --tilt DEG (still tipped about its centre, base toward the camera: 90 = looking at the base).
Output: assets-src/render/<flavour>/turn_001.png … turn_096.png, and still.png;
        assets-src/render/fruit/<id>.png.
"""
import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

import bpy  # noqa: E402

import bottle  # noqa: E402
import materials  # noqa: E402
import studio  # noqa: E402
from common import RENDER, FLAVOURS, clear_scene  # noqa: E402

TURN_FRAMES = 96


def parse():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--still')
    ap.add_argument('--turn')
    ap.add_argument('--lineup', action='store_true')
    ap.add_argument('--toss')
    ap.add_argument('--fruit')
    ap.add_argument('--samples', type=int)
    ap.add_argument('--scale', type=int, default=100)
    ap.add_argument('--frames')
    ap.add_argument('--step', type=int, default=1)
    ap.add_argument('--angle', type=float, default=0.0)
    ap.add_argument('--tilt', type=float, default=0.0)
    ap.add_argument('--out')
    ap.add_argument('--blend', help='also save the scene as a .blend for inspection')
    return ap.parse_args(argv)


def scene_for(flavour, args):
    clear_scene()
    root = bottle.build(materials.all_for(flavour))
    studio.setup(args.samples, args.scale)
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=args.blend)
    return root


def out_dir(flavour, args):
    d = args.out or os.path.join(RENDER, flavour)
    os.makedirs(d, exist_ok=True)
    return d


def pivot(root):
    """Re-parents the bottle under an empty at its centre, so it can tumble in place."""
    import studio as st
    from common import mm
    piv = bpy.data.objects.new('pivot', None)
    bpy.context.scene.collection.objects.link(piv)
    piv.location = (0, 0, mm(st.CAMERA['target_z']))
    root.parent = piv
    root.location = (0, 0, -mm(st.CAMERA['target_z']))
    return piv


def render_still(flavour, args, name='still.png'):
    root = scene_for(flavour, args)
    root.rotation_euler[2] = math.radians(args.angle)
    if args.tilt:
        pivot(root).rotation_euler[0] = -math.radians(args.tilt)  # base swings toward the camera
    s = bpy.context.scene
    s.render.filepath = os.path.join(out_dir(flavour, args), name)
    bpy.ops.render.render(write_still=True)
    print('[render] wrote', s.render.filepath)


def render_turn(flavour, args):
    root = scene_for(flavour, args)
    s = bpy.context.scene
    # Linear 0 → 360° across frames 1..97; frame 97 (= frame 1) is not rendered.
    s.frame_start, s.frame_end = 1, TURN_FRAMES
    root.rotation_euler[2] = 0
    root.keyframe_insert('rotation_euler', index=2, frame=1)
    root.rotation_euler[2] = math.tau
    root.keyframe_insert('rotation_euler', index=2, frame=TURN_FRAMES + 1)
    for fc in _fcurves(root):
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'
    if args.frames:
        a, b = (int(v) for v in args.frames.split('-'))
        s.frame_start, s.frame_end = a, b
    s.render.filepath = os.path.join(out_dir(flavour, args), 'turn_###')
    bpy.ops.render.render(animation=True)
    print('[render] turn done', flavour)


# The toss (features scene, the flight): the bottle tumbles about its centre while the page
# moves and scales the frames along the arc. Every rotation is rendered, none faked in CSS,
# so highlights stay put relative to the studio lights. Frame 1 = the hero pose (tilted 15°
# clockwise), the last frame = upright facing front, i.e. turn frame 1, where the turn takes over.
TOSS = {
    'frames': 49,         # 1..49, u = 0..1 (linear: the page eases the scroll mapping)
    'size': 1800,         # square, same mm per pixel as the turn (frame height 250 mm)
    'roll': (15, 360),    # deg, end over end in the screen plane (clockwise)
    'tip': 50,            # deg, peak tip toward the camera mid-air (shows the base and the lid)
    'spin': 360,          # deg about its own axis, ends facing front
}


def render_toss(flavour, args):
    import studio as st
    root = scene_for(flavour, args)
    s = bpy.context.scene
    s.render.resolution_x = s.render.resolution_y = TOSS['size']
    # roll (screen plane, outermost) → tip (screen X) → spin (own axis, on the root).
    roll = pivot(root)
    tip = bpy.data.objects.new('tip', None)
    s.collection.objects.link(tip)
    tip.parent = roll
    root.parent = tip
    n = TOSS['frames']
    for f in range(1, n + 1):
        u = (f - 1) / (n - 1)
        a, b = TOSS['roll']
        roll.rotation_euler = (0, math.radians(a + (b - a) * u), 0)
        tip.rotation_euler = (math.radians(TOSS['tip'] * math.sin(math.pi * u)), 0, 0)
        root.rotation_euler = (0, 0, math.radians(TOSS['spin'] * u))
        for ob in (roll, tip, root):
            ob.keyframe_insert('rotation_euler', frame=f)
    for ob in (roll, tip, root):
        for fc in _fcurves(ob):
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'
    s.frame_start, s.frame_end = 1, n
    if args.frames:
        lo, hi = (int(v) for v in args.frames.split('-'))
        s.frame_start, s.frame_end = lo, hi
        s.frame_step = int(getattr(args, 'step', 1) or 1)
    s.render.filepath = os.path.join(out_dir(flavour, args), 'toss_###')
    bpy.ops.render.render(animation=True)
    print('[render] toss done', flavour)


def _fcurves(ob):
    """F-curves of an object's action (layered actions in Blender 4.4+, flat before)."""
    act = ob.animation_data.action
    if hasattr(act, 'fcurves') and len(act.fcurves):
        return list(act.fcurves)
    out = []
    for layer in act.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out


FRUIT_SIZE = 900  # px, square


def render_fruit(fruit_id, args):
    import fruit
    clear_scene()
    fruit.build(fruit_id)
    studio.setup(args.samples, args.scale)
    fruit.soften_lights()
    fruit.render_settings()
    s = bpy.context.scene
    s.render.resolution_x = s.render.resolution_y = FRUIT_SIZE
    fruit.frame()
    d = args.out or os.path.join(RENDER, 'fruit')
    os.makedirs(d, exist_ok=True)
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=args.blend)
    s.render.filepath = os.path.join(d, f'{fruit_id}.png')
    bpy.ops.render.render(write_still=True)
    print('[render] fruit done', fruit_id)


def main():
    args = parse()
    if args.still:
        render_still(args.still, args)
    elif args.toss:
        render_toss(args.toss, args)
    elif args.turn:
        render_turn(args.turn, args)
    elif args.lineup:
        for f in FLAVOURS[1:]:
            render_still(f, args)
    elif args.fruit:
        import fruit
        for f in fruit.FRUIT if args.fruit == 'all' else [args.fruit]:
            render_fruit(f, args)
    else:
        render_turn('orange', args)
        for f in FLAVOURS[1:]:
            render_still(f, args)


main()
