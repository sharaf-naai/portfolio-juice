"""Procedural cartoon fruit for the lineup: orange, half orange slice, grape cluster, lime with a mint leaf.

Each fruit is built around the studio's target point (so the bottle's lights apply unchanged),
framed by its own camera and rendered as a square cutout with alpha.
Sizes in mm (see common.mm). Everything is procedural: no textures or downloads.
"""
import math
import random

import bpy
import bmesh
from mathutils import Vector

from common import mm, hex_rgba, catmull_rom, lathe, tokens

CENTRE_Z = 104.4  # studio.CAMERA['target_z']: the lights aim here

FRUIT = {
    'orange': {'radius': 38, 'squash': 0.94, 'peel': '#FF9420', 'stem': '#6E8B2A'},
    'slice': {'radius': 36, 'thick': 9, 'rind': 0.08, 'pith': 0.05, 'segments': 10,
              'peel': '#FF9420', 'flesh': '#FFA62E', 'pith_col': '#FFF3DC'},
    'grape': {'count': 30, 'r': 9.5, 'height': 95, 'top_radius': 30, 'skin': '#7A2E6A', 'stem': '#7A5A2E'},
    'lime': {'radius': 29, 'length': 1.12, 'peel': '#7CC242', 'leaf': '#3E9A3A', 'vein': '#7CCB5E', 'leaf_len': 46},
}

# The bottle's studio, softened: its strong back rims are for glass edges, not fruit.
LIGHT = {'rim': 0.15, 'key': 1.1}


def soften_lights():
    for ob in bpy.context.scene.objects:
        if ob.type == 'LIGHT':
            ob.data.energy *= LIGHT['rim'] if ob.name.startswith('rim') else LIGHT['key']


# --- Toon shading ---------------------------------------------------------------
# Cartoon look (Sharaf's call): flat colour bands from the real lighting (Shader to RGB, EEVEE),
# a hard highlight, and an ink outline (inverted hull). Colours in Standard view, so they match
# the site's palette exactly.

TOON = {
    'bands': [(0.0, 0.66), (0.22, 0.84), (0.55, 1.0)],  # (light level, brightness) steps
    # A cartoon highlight: one hard spot where the surface faces halfway between key light and camera.
    'shine': {'size': 0.982, 'amount': 0.75, 'key': (-480, -420, 226)},  # cos of the spot's radius; key dir
    'outline': {'thickness': 1.3, 'colour': 'ink'},  # mm, tokens.css colour
}


def _mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    return m, nt


def _node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        n.inputs[k].default_value = v
    return n


def _math(nt, op, a=None, b=None):
    n = nt.nodes.new('ShaderNodeMath')
    n.operation = op
    for i, src in enumerate((a, b)):
        if src is None:
            continue
        if isinstance(src, (int, float)):
            n.inputs[i].default_value = src
        else:
            nt.links.new(src, n.inputs[i])
    return n.outputs[0]


def _mix_rgb(nt, fac, a, b, blend='MIX'):
    """Colour mix; sockets looked up by type, since the Mix node's socket order varies by version."""
    n = nt.nodes.new('ShaderNodeMix')
    n.data_type = 'RGBA'
    n.blend_type = blend
    ins = [i for i in n.inputs if i.type == 'RGBA']
    for sock, val in zip(ins, (a, b)):
        if isinstance(val, tuple):
            sock.default_value = val
        else:
            nt.links.new(val, sock)
    if isinstance(fac, (int, float)):
        n.inputs['Factor'].default_value = fac
    else:
        nt.links.new(fac, n.inputs['Factor'])
    return next(o for o in n.outputs if o.type == 'RGBA')


def _lightness(nt, shader_node):
    s2r = nt.nodes.new('ShaderNodeShaderToRGB')
    nt.links.new(shader_node.outputs[0], s2r.inputs[0])
    bw = nt.nodes.new('ShaderNodeRGBToBW')
    nt.links.new(s2r.outputs['Color'], bw.inputs[0])
    return bw.outputs[0]


def toon(name, colour):
    """A toon material. `colour` is a hex string or a function (node tree -> colour socket)."""
    m, nt = _mat(name)
    base = (lambda t: hex_rgba(colour)) if isinstance(colour, str) else colour
    col = base(nt)

    diffuse = nt.nodes.new('ShaderNodeBsdfDiffuse')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    els = ramp.color_ramp.elements
    while len(els) < len(TOON['bands']):
        els.new(0.5)
    for el, (pos, v) in zip(els, TOON['bands']):
        el.position = pos
        el.color = (v, v, v, 1)
    nt.links.new(_lightness(nt, diffuse), ramp.inputs['Fac'])
    shaded = _mix_rgb(nt, 1.0, col, ramp.outputs['Color'], 'MULTIPLY')

    sh = TOON['shine']
    key = Vector(sh['key']).normalized()
    half = (key + Vector((0, -1, 0))).normalized()  # the camera looks along +Y
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    nt.links.new(geo.outputs['Normal'], dot.inputs[0])
    dot.inputs[1].default_value = half
    spot = _math(nt, 'MULTIPLY', _math(nt, 'GREATER_THAN', dot.outputs['Value'], sh['size']), sh['amount'])
    final = _mix_rgb(nt, spot, shaded, (1, 1, 1, 1))

    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(final, em.inputs['Color'])
    nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def ink_material():
    m, nt = _mat('ink')
    em = _node(nt, 'ShaderNodeEmission', Color=hex_rgba(tokens()[TOON['outline']['colour']]))
    nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    m.use_backface_culling = True
    return m


def outline_all():
    """Inverted-hull outline on every mesh: a slightly larger, inside-out shell in ink."""
    ink = ink_material()
    seen = set()
    for ob in list(bpy.context.scene.objects):
        if ob.type not in {'MESH', 'CURVE'}:
            continue
        n = len(ob.data.materials)
        if ob.data.name not in seen:
            seen.add(ob.data.name)
            for _ in range(max(n, 1)):
                ob.data.materials.append(ink)
        sol = ob.modifiers.new('outline', 'SOLIDIFY')
        sol.thickness = mm(TOON['outline']['thickness']) / max(ob.matrix_world.to_scale())
        sol.offset = 1
        sol.use_flip_normals = True
        sol.use_rim = False
        sol.use_even_offset = False  # even offset spikes at sharp corners
        sol.material_offset = max(n, 1)


def render_settings():
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.eevee.taa_render_samples = 128
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    # No cast shadows: the toon bands come from the light's angle alone (shadow maps band and stripe).
    for ob in s.objects:
        if ob.type == 'LIGHT':
            ob.data.use_shadow = False


def peel_colour(c):
    return c['peel']


def slice_colour(c):
    """The cut face, in the disc's local XY: rind, pith ring, segments split by white membranes."""
    def build(nt):
        coord = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(coord.outputs['Object'], sep.inputs['Vector'])
        x, y = sep.outputs['X'], sep.outputs['Y']
        R = mm(c['radius'])
        d = _math(nt, 'DIVIDE', _math(nt, 'SQRT', _math(nt, 'ADD', _math(nt, 'MULTIPLY', x, x), _math(nt, 'MULTIPLY', y, y))), R)
        ang = _math(nt, 'DIVIDE', _math(nt, 'ARCTAN2', y, x), math.tau)
        f = _math(nt, 'FRACT', _math(nt, 'MULTIPLY', ang, c['segments']))
        edge = _math(nt, 'MINIMUM', f, _math(nt, 'SUBTRACT', 1.0, f))
        memb = _math(nt, 'LESS_THAN', _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', edge, d), R * math.tau / c['segments'] * 1000), 0.7)
        rind_r = 1 - c['rind']
        is_rind = _math(nt, 'GREATER_THAN', d, rind_r)
        is_pith = _math(nt, 'MAXIMUM', _math(nt, 'GREATER_THAN', d, rind_r - c['pith']), _math(nt, 'LESS_THAN', d, 0.12))
        # Cartoon juice: a few lighter droplets in each segment.
        vor = _node(nt, 'ShaderNodeTexVoronoi', Scale=160.0, Randomness=0.8)
        nt.links.new(coord.outputs['Object'], vor.inputs['Vector'])
        dots = _math(nt, 'LESS_THAN', vor.outputs['Distance'], 0.16)
        flesh = _mix_rgb(nt, _math(nt, 'MULTIPLY', dots, 0.35), hex_rgba(c['flesh']), (1, 0.85, 0.55, 1))
        col = _mix_rgb(nt, _math(nt, 'MAXIMUM', is_pith, memb), flesh, hex_rgba(c['pith_col']))
        return _mix_rgb(nt, is_rind, col, hex_rgba(c['peel']))
    return build


def leaf_colour(c):
    """Mint: green with lighter vein lines."""
    def build(nt):
        uv = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(uv.outputs['UV'], sep.inputs['Vector'])
        u, v = sep.outputs['X'], sep.outputs['Y']
        av = _math(nt, 'ABSOLUTE', _math(nt, 'SUBTRACT', v, 0.5))
        mid = _math(nt, 'LESS_THAN', av, 0.02)
        side = _math(nt, 'FRACT', _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', u, _math(nt, 'MULTIPLY', av, 0.9)), 7.0))
        side_v = _math(nt, 'MULTIPLY', _math(nt, 'LESS_THAN', _math(nt, 'MINIMUM', side, _math(nt, 'SUBTRACT', 1.0, side)), 0.05),
                       _math(nt, 'LESS_THAN', av, 0.38))
        veins = _math(nt, 'MAXIMUM', mid, side_v)
        return _mix_rgb(nt, veins, hex_rgba(c['leaf']), hex_rgba(c['vein']))
    return build


# --- Geometry -------------------------------------------------------------------

def _link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _smooth(ob, levels=2):
    for poly in ob.data.polygons:
        poly.use_smooth = True
    sd = ob.modifiers.new('smooth', 'SUBSURF')
    sd.levels = 0
    sd.render_levels = levels
    return ob


def _sphere(name, r, segments=96, rings=48):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=mm(r))
    bm.to_mesh(me)
    bm.free()
    return _link(bpy.data.objects.new(name, me))


def _calyx(name, r, mat, z, points=5):
    """A small star-shaped stem cap."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    ring = []
    for i in range(points * 2):
        a = i / (points * 2) * math.tau
        rr = mm(r if i % 2 == 0 else r * 0.45)
        ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), 0)))
    f = bm.faces.new(ring)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]:
        v.co.z += mm(1.2)
        v.co.xy *= 0.85
    stem = bmesh.ops.create_cone(bm, segments=12, radius1=mm(1.6), radius2=mm(1.2), depth=mm(5))
    for v in stem['verts']:
        v.co.z += mm(3)
    bm.to_mesh(me)
    bm.free()
    ob = _link(bpy.data.objects.new(name, me))
    ob.data.materials.append(mat)
    ob.location.z = mm(z)
    return _smooth(ob, 1)


def build_orange(c, root):
    peel = toon('peel', c['peel'])
    ob = _sphere('orange', c['radius'])
    ob.scale.z = c['squash']
    ob.data.materials.append(peel)
    _smooth(ob, 1)
    cap = _calyx('calyx', 5, toon('stem', c['stem']), c['radius'] * c['squash'] - 0.6)
    for o in (ob, cap):
        o.parent = root
    root.rotation_euler = (math.radians(28), math.radians(12), 0)  # show the stem end, like a cutout photo


def build_slice(c, root):
    """A half wheel: a disc cut through the centre, peel on the rim, flesh on both faces and the cut."""
    R, T = mm(c['radius']), mm(c['thick'])
    me = bpy.data.meshes.new('slice')
    bm = bmesh.new()
    n = 96
    rim_top, rim_bot = [], []
    for i in range(n + 1):  # half circle, 0..π
        a = i / n * math.pi
        rim_top.append(bm.verts.new((R * math.cos(a), R * math.sin(a), T / 2)))
        rim_bot.append(bm.verts.new((R * math.cos(a), R * math.sin(a), -T / 2)))
    bm.faces.new(rim_top)  # top face (flesh)
    bm.faces.new(list(reversed(rim_bot)))  # bottom face
    for i in range(n):
        bm.faces.new((rim_top[i], rim_top[i + 1], rim_bot[i + 1], rim_bot[i]))  # rind
    bm.faces.new((rim_top[0], rim_bot[0], rim_bot[n], rim_top[n]))  # the straight cut
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Bevel the rim edges so light catches them, like a real cut.
    rim_edges = [e for e in bm.edges if all(abs(abs(v.co.z) - T / 2) < 1e-6 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=rim_edges, offset=mm(0.8), segments=3, affect='EDGES', profile=0.5)
    bm.to_mesh(me)
    bm.free()
    ob = _link(bpy.data.objects.new('slice', me))
    flesh = toon('flesh', slice_colour(c))
    peel = toon('peel', c['peel'])
    ob.data.materials.append(flesh)
    ob.data.materials.append(peel)
    for poly in ob.data.polygons:  # rind faces point outward radially; the rest is flesh
        nrm = poly.normal
        radial = Vector((poly.center.x, poly.center.y, 0)).normalized()
        poly.material_index = 1 if abs(nrm.z) < 0.5 and nrm.dot(radial) > 0.6 else 0
        poly.use_smooth = abs(nrm.z) < 0.9 and poly.material_index == 1
    ob.parent = root
    # Stand it up facing the camera (camera looks along +Y), tipped back and turned a little.
    root.rotation_euler = (math.radians(68), math.radians(-18), math.radians(8))


def build_grape(c, root):
    rnd = random.Random(7)
    skin = toon('grape', c['skin'])
    H, top = c['height'], c['top_radius']
    placed = []
    tries = 0
    while len(placed) < c['count'] and tries < 20000:
        tries += 1
        z = rnd.uniform(0, 1)  # 0 = top of the cluster, 1 = bottom tip
        rad = top * (1 - z) ** 0.8 + 4
        a = rnd.uniform(0, math.tau)
        rr = rad * math.sqrt(rnd.uniform(0.55, 1))  # mostly the outer shell: that's what shows
        p = Vector((rr * math.cos(a), rr * math.sin(a), H / 2 - z * H))
        r = c['r'] * rnd.uniform(0.88, 1.08)
        if all((p - q).length > (r + s) * 0.92 for q, s in placed):
            placed.append((p, r))
    src = _sphere('grape_src', 1, 48, 24)
    src.data.materials.append(skin)
    _smooth(src, 1)
    for i, (p, r) in enumerate(placed):
        g = src.copy()  # linked duplicate: one mesh, many grapes
        _link(g)
        g.location = tuple(mm(v) for v in p)
        g.scale = (mm(r) * 1000, mm(r) * 1000, mm(r) * 1000 * rnd.uniform(1.04, 1.12))
        g.rotation_euler = (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0)
        g.parent = root
    bpy.data.objects.remove(src)
    # Stem: a short woody curve out of the top.
    cu = bpy.data.curves.new('stem', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = mm(1.6)
    cu.bevel_resolution = 4
    sp = cu.splines.new('POLY')
    pts = catmull_rom([(0, H / 2 - 6), (2, H / 2 + 6), (7, H / 2 + 14), (14, H / 2 + 18)], 6)
    sp.points.add(len(pts) - 1)
    for i, (x, z) in enumerate(pts):
        sp.points[i].co = (mm(x), 0, mm(z), 1)
    stem = _link(bpy.data.objects.new('stem', cu))
    stem.data.materials.append(toon('wood', c['stem']))
    stem.parent = root
    root.rotation_euler = (math.radians(-8), 0, math.radians(-14))


def _leaf(c, length):
    """A mint leaf: ovate with a pointed tip and serrated edge, cupped along the midrib, UV u=along."""
    me = bpy.data.meshes.new('leaf')
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new()
    nu, nv = 40, 12
    L, W = mm(length), mm(length * 0.42)
    grid = []
    for i in range(nu + 1):
        u = i / nu
        w = W * math.sin(math.pi * u) ** 0.75 * (1 - 0.35 * u)
        w *= 1 + 0.05 * (1 - 2 * ((u * 16) % 1))  # serration
        row = []
        for j in range(nv + 1):
            v = j / nv * 2 - 1
            y = v * w
            z = 0.9 * (y / mm(10)) ** 2 * mm(1) + math.sin(u * math.pi) * mm(2)  # cupped, arched
            row.append(bm.verts.new((u * L, y, z)))
        grid.append(row)
    for i in range(nu):
        for j in range(nv):
            f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
            for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                loop[uv_layer].uv = (a / nu, b / nv)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=mm(0.01))
    bm.to_mesh(me)
    bm.free()
    ob = _link(bpy.data.objects.new('leaf', me))
    sol = ob.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness = mm(0.35)
    return _smooth(ob, 1)


def build_lime(c, root):
    R, k = c['radius'], c['length']
    # Lathe profile: a slightly elongated sphere with a small nub at each end.
    prof = []
    for i in range(33):
        t = i / 32 * math.pi
        r = R * math.sin(t)
        z = -R * k * math.cos(t)
        prof.append((r, z))
    prof = [(0, -R * k - 2.5), (2.2, -R * k - 1.2)] + prof[2:-2] + [(2.2, R * k + 1.2), (0, R * k + 2.5)]
    ob = lathe('lime', catmull_rom(prof, 4), steps=96)
    ob.data.materials.append(toon('peel', c['peel']))
    _smooth(ob, 1)
    ob.parent = root
    ob.rotation_euler = (0, math.radians(90), 0)  # lying on its side
    leaf = _leaf(c, c['leaf_len'])
    leaf.data.materials.append(toon('leaf', leaf_colour(c)))
    leaf.parent = root
    leaf.location = (mm(-6), mm(-4), mm(R - 3))
    leaf.rotation_euler = (math.radians(-18), math.radians(-22), math.radians(28))
    root.rotation_euler = (math.radians(-14), 0, math.radians(-16))


BUILDERS = {'orange': build_orange, 'slice': build_slice, 'grape': build_grape, 'lime': build_lime}


def build(fruit_id):
    root = bpy.data.objects.new('fruit', None)
    _link(root)
    root.location = (0, 0, mm(CENTRE_Z))
    BUILDERS[fruit_id](FRUIT[fruit_id], root)
    bpy.context.view_layer.update()
    outline_all()
    return root


def frame(margin=1.12):
    """Point the scene camera at the fruit's bounds, filling a square frame."""
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    lo = Vector((1e9, 1e9, 1e9))
    hi = -lo
    for ob in bpy.context.scene.objects:
        if ob.type not in {'MESH', 'CURVE'}:
            continue
        ev = ob.evaluated_get(deps)
        me = ev.to_mesh()  # real vertices: curve bounding boxes aren't reliable
        for v in me.vertices:
            w = ev.matrix_world @ v.co
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
        ev.to_mesh_clear()
    centre = (lo + hi) / 2
    size = max(hi.x - lo.x, hi.z - lo.z) * margin
    cam = bpy.context.scene.camera
    lens = cam.data.lens
    cam.data.sensor_fit = 'VERTICAL'
    dist = (size / 2) / (cam.data.sensor_height / 2 / lens) + (hi.y - lo.y) / 2
    cam.location = (centre.x, centre.y - dist, centre.z)
    cam.rotation_euler = (math.radians(90), 0, 0)
