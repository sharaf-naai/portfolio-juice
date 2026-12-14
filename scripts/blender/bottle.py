"""The 330 ml swing-top bottle: glass, juice, label, ceramic stopper, gasket and wire bail.

Every part is parented to one empty ('bottle') so the turn rotates them together.
Dimensions in mm. The bottle stands on z = 0 and is about 209 mm tall, 64 mm wide.
"""
import math

import bpy
import bmesh

from common import mm, lathe, catmull_rom, offset_polyline, circle_profile

# Outer glass wall, bottom centre (a domed punt, seen when the bottle is tossed) to the mouth.
OUTER = [
    (0, 9.0), (8, 8.3), (15, 6.4), (21, 3.6), (25.5, 0.9), (28.6, 0.0), (31.2, 1.3), (32, 5), (32, 9),
    (32, 108), (31.8, 115), (31.0, 122.5), (28.8, 132), (23.5, 144), (18.2, 154), (15.2, 162),
    (14.2, 170), (14.0, 178), (15.4, 181), (15.6, 186), (14.9, 189.2), (13.4, 190.1),
]
# Inner wall (about 3 mm glass; a thick 6–7 mm base, like real swing-tops), mouth down to the bottom centre.
INNER = [
    (11.2, 190.1), (11.0, 186), (11.0, 178), (11.2, 170), (12.2, 161), (15.2, 153),
    (20.5, 143), (25.8, 131), (28.0, 122.5), (28.8, 115), (29, 108), (29, 17), (27.8, 12.6),
    (22, 10.4), (12, 12.4), (0, 15.6),
]

FILL_Z = 138      # juice level, about 90% of the brim-full volume
LIQUID_GAP = 0.25  # mm between the juice and the inner glass wall
LABEL = {'z0': 30, 'z1': 90, 'r': 32.18}  # 60 mm paper label, full wrap

# Ceramic stopper: dome, a body that sits on the gasket, and a plug into the mouth.
STOPPER = [
    (0, 207.5), (5, 207.3), (9, 206.4), (11.6, 204.6), (12.9, 201.6), (13.2, 198.6),
    (13.0, 195.0), (12.5, 192.4), (11.4, 191.7), (10.6, 191.2), (10.6, 184.5), (9.8, 183.6), (0, 183.6),
]
GASKET = {'r': 12.2, 'z': 190.95, 'thick': 1.05}
NECK_RING = {'r': 15.1, 'z': 175.0, 'wire': 1.0}

# Wire bail (in the x/z plane, so it reads on both sides of the neck from the front):
# from the neck ring, out around the lip, up the stopper's side and over its dome.
BAIL_HALF = [
    (14.95, 175.0), (16.2, 179.5), (16.8, 184.5), (16.2, 189.0), (15.0, 193.0),
    (14.3, 197.0), (14.2, 200.5), (12.9, 204.4), (8.6, 207.7), (0.0, 208.8),
]


def glass_mesh():
    outer = catmull_rom(OUTER, 10)
    inner = catmull_rom(INNER, 10)
    lip = [(12.3, 190.45)]  # rounded rim between the two walls
    return lathe('glass', outer + lip + inner, subdivide=1)


def liquid_mesh():
    # Follow the inner wall from the bottom up, pulled in by LIQUID_GAP, then cut at FILL_Z.
    inner_up = list(reversed(catmull_rom(INNER, 10)))
    wall = offset_polyline(inner_up, LIQUID_GAP)  # left normal: toward the axis on the wall, up on the base
    wall = [(max(r, 0.0), z) for r, z in wall]
    pts = [(0.0, wall[0][1] + 0.0)] + [p for p in wall[1:] if p[1] < FILL_Z - 1.2]
    r_top = pts[-1][0]
    # Meniscus: the surface climbs about 1 mm where it meets the glass.
    meniscus = [(r_top - 0.1, FILL_Z + 0.9), (r_top - 1.2, FILL_Z + 0.25), (r_top - 4, FILL_Z), (0, FILL_Z)]
    return lathe('liquid', pts + meniscus, subdivide=1)


def label_mesh(segments=256, rows=8):
    """Paper sleeve with cylindrical UVs. u = 0.5 faces the camera (-Y)."""
    me = bpy.data.meshes.new('label')
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    grid = []
    for j in range(rows + 1):
        v = j / rows
        z = mm(LABEL['z0'] + (LABEL['z1'] - LABEL['z0']) * v)
        row = []
        for i in range(segments + 1):
            u = i / segments
            a = math.tau * (u - 0.5)
            row.append((bm.verts.new((mm(LABEL['r']) * math.sin(a), -mm(LABEL['r']) * math.cos(a), z)), u, v))
        grid.append(row)
    for j in range(rows):
        for i in range(segments):
            quad = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
            f = bm.faces.new([q[0] for q in quad])
            for loop, q in zip(f.loops, quad):
                loop[uv].uv = (q[1], q[2])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0)  # welds the seam; UVs live on loops, so the seam survives
    bm.normal_update()
    # Make sure normals face outward.
    for f in bm.faces:
        c = f.calc_center_median()
        if f.normal.x * c.x + f.normal.y * c.y < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new('label', me)
    bpy.context.scene.collection.objects.link(ob)
    # A sliver of thickness so the paper edge catches light.
    so = ob.modifiers.new('paper', 'SOLIDIFY')
    so.thickness = mm(0.12)
    so.offset = 1
    return ob


def wire_curve(name, points_xz, radius):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = mm(radius)
    cu.bevel_resolution = 6
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points_xz) - 1)
    for bp, (x, z) in zip(sp.bezier_points, points_xz):
        bp.co = (mm(x), 0.0, mm(z))
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def build(mats):
    """Builds the bottle with the given materials dict. Returns the root empty."""
    root = bpy.data.objects.new('bottle', None)
    bpy.context.scene.collection.objects.link(root)

    parts = {
        'glass': glass_mesh(),
        'liquid': liquid_mesh(),
        'label': label_mesh(),
        'stopper': lathe('stopper', catmull_rom(STOPPER, 8), subdivide=1),
        'gasket': lathe('gasket', circle_profile(GASKET['r'], GASKET['z'], GASKET['thick']), steps=96, closed=True),
        'ring': lathe('neck_ring', circle_profile(NECK_RING['r'], NECK_RING['z'], NECK_RING['wire'], 12), steps=96, closed=True),
    }
    up_left = [(-x, z) for x, z in BAIL_HALF[:-1]]
    top = [BAIL_HALF[-1]]
    down_right = list(reversed(BAIL_HALF[:-1]))
    parts['bail'] = wire_curve('bail', up_left + top + down_right, NECK_RING['wire'])

    material_for = {'glass': 'glass', 'liquid': 'liquid', 'label': 'label', 'stopper': 'ceramic',
                    'gasket': 'rubber', 'ring': 'wire', 'bail': 'wire'}
    for key, ob in parts.items():
        ob.data.materials.append(mats[material_for[key]])
        ob.parent = root
    return root
