"""Procedural fruit for the lineup: orange, half orange slice, grape cluster, lime with a mint leaf.

Each fruit is built around the studio's target point (so the bottle's lights apply unchanged),
framed by its own camera and rendered as a square cutout with alpha.
Sizes in mm (see common.mm). Everything is procedural: no textures or downloads.
"""
import math
import random

import bpy
import bmesh
from mathutils import Vector

from common import mm, hex_rgba, catmull_rom, lathe

CENTRE_Z = 104.4  # studio.CAMERA['target_z']: the lights aim here

FRUIT = {
    'orange': {'radius': 38, 'squash': 0.94, 'peel': '#FF8A00', 'pores': 900, 'pore_depth': 0.25},
    'slice': {'radius': 36, 'thick': 9, 'rind': 0.07, 'pith': 0.045, 'segments': 11,
              'peel': '#FF8A00', 'flesh': '#F27A0C', 'pith_col': '#FFF1D6'},
    'grape': {'count': 26, 'r': 9.5, 'height': 95, 'top_radius': 30, 'skin': '#4A1840', 'bloom': '#B9A6C8'},
    'lime': {'radius': 29, 'length': 1.12, 'peel': '#5E9A2C', 'pores': 1100, 'pore_depth': 0.25,
             'leaf': '#2F6B26', 'leaf_len': 46},
}

# The bottle's studio, softened: its strong back rims are for glass edges and put a white halo on fruit.
LIGHT = {'rim': 0.15, 'key': 1.1}


def soften_lights():
    for ob in bpy.context.scene.objects:
        if ob.type == 'LIGHT':
            ob.data.energy *= LIGHT['rim'] if ob.name.startswith('rim') else LIGHT['key']


# --- Shader helpers ------------------------------------------------------------

def _mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes['Principled BSDF']


def _node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        n.inputs[k].default_value = v
    return n


def _math(nt, op, a=None, b=None, value=None):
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


def _mix_rgb(nt, fac, a, b):
    """Colour mix; sockets looked up by type, since the Mix node's socket order varies by version."""
    n = nt.nodes.new('ShaderNodeMix')
    n.data_type = 'RGBA'
    ins = [i for i in n.inputs if i.type == 'RGBA']
    for sock, val in zip(ins, (a, b)):
        if isinstance(val, tuple):
            sock.default_value = val
        else:
            nt.links.new(val, sock)
    nt.links.new(fac, n.inputs['Factor'])
    return next(o for o in n.outputs if o.type == 'RGBA')


def _bump(nt, p, height, strength, distance):
    b = _node(nt, 'ShaderNodeBump', Strength=strength, Distance=distance)
    nt.links.new(height, b.inputs['Height'])
    nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return b


def citrus_peel(name, colour, pores, depth):
    """Waxy citrus peel: oil-gland pores (Voronoi dimples), mottled colour, a little subsurface."""
    m, nt, p = _mat(name)
    coord = nt.nodes.new('ShaderNodeTexCoord')
    vor = _node(nt, 'ShaderNodeTexVoronoi', Scale=pores, Randomness=0.9)
    nt.links.new(coord.outputs['Object'], vor.inputs['Vector'])
    noise = _node(nt, 'ShaderNodeTexNoise', Scale=60.0, Detail=6.0, Roughness=0.6)
    nt.links.new(coord.outputs['Object'], noise.inputs['Vector'])

    # Pores: the cell centres sink. Height = distance to the nearest gland, eased.
    pore = _math(nt, 'POWER', vor.outputs['Distance'], 0.6)
    height = _math(nt, 'ADD', pore, _math(nt, 'MULTIPLY', noise.outputs['Fac'], 0.35))
    _bump(nt, p, height, 0.4, mm(depth))

    # Mottled colour: slightly darker in the pores and in low-frequency blotches.
    base = hex_rgba(colour)
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = tuple(c * 0.8 for c in base[:3]) + (1,)
    ramp.color_ramp.elements[1].color = base
    ramp.color_ramp.elements[0].position = 0.25
    blotch = _node(nt, 'ShaderNodeTexNoise', Scale=9.0, Detail=3.0)
    nt.links.new(coord.outputs['Object'], blotch.inputs['Vector'])
    mix = _math(nt, 'MULTIPLY', _math(nt, 'ADD', pore, 0.4), _math(nt, 'ADD', blotch.outputs['Fac'], 0.5))
    nt.links.new(mix, ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], p.inputs['Base Color'])

    p.inputs['Roughness'].default_value = 0.48
    p.inputs['Subsurface Weight'].default_value = 0.15
    p.inputs['Subsurface Radius'].default_value = (1.0, 0.4, 0.1)
    p.inputs['Subsurface Scale'].default_value = mm(1.0)
    p.inputs['Coat Weight'].default_value = 0.1  # citrus wax
    p.inputs['Coat Roughness'].default_value = 0.4
    return m


def simple(name, colour, roughness=0.6, subsurface=0.0, sheen=0.0):
    m, nt, p = _mat(name)
    p.inputs['Base Color'].default_value = hex_rgba(colour)
    p.inputs['Roughness'].default_value = roughness
    p.inputs['Subsurface Weight'].default_value = subsurface
    p.inputs['Sheen Weight'].default_value = sheen
    return m


def slice_flesh(c):
    """The cut face, in the disc's local XY: rind, pith ring, segments with membranes, juice vesicles."""
    m, nt, p = _mat('flesh')
    coord = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(coord.outputs['Object'], sep.inputs['Vector'])
    x, y = sep.outputs['X'], sep.outputs['Y']
    R = mm(c['radius'])
    d = _math(nt, 'DIVIDE', _math(nt, 'SQRT', _math(nt, 'ADD', _math(nt, 'MULTIPLY', x, x), _math(nt, 'MULTIPLY', y, y))), R)
    ang = _math(nt, 'DIVIDE', _math(nt, 'ARCTAN2', y, x), math.tau)
    f = _math(nt, 'FRACT', _math(nt, 'MULTIPLY', ang, c['segments']))
    edge = _math(nt, 'MINIMUM', f, _math(nt, 'SUBTRACT', 1.0, f))  # 0 on a membrane
    # Membrane width in mm, constant along the radius.
    memb = _math(nt, 'LESS_THAN', _math(nt, 'MULTIPLY', _math(nt, 'MULTIPLY', edge, d), R * math.tau / c['segments'] * 1000), 0.3)

    rind_r = 1 - c['rind']
    pith_r = rind_r - c['pith']
    is_rind = _math(nt, 'GREATER_THAN', d, rind_r)
    is_pith = _math(nt, 'MAXIMUM', _math(nt, 'GREATER_THAN', d, pith_r), _math(nt, 'LESS_THAN', d, 0.1))
    white = _math(nt, 'MAXIMUM', is_pith, memb)

    vor = _node(nt, 'ShaderNodeTexVoronoi', Scale=420.0, Randomness=1.0)  # juice vesicles
    nt.links.new(coord.outputs['Object'], vor.inputs['Vector'])

    flesh_col = hex_rgba(c['flesh'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')  # vesicle shading: darker cell edges
    ramp.color_ramp.elements[0].color = tuple(v * 0.55 for v in flesh_col[:3]) + (1,)
    ramp.color_ramp.elements[1].color = flesh_col
    ramp.color_ramp.elements[1].position = 0.6
    nt.links.new(vor.outputs['Distance'], ramp.inputs['Fac'])

    col = _mix_rgb(nt, white, ramp.outputs['Color'], hex_rgba(c['pith_col']))
    col = _mix_rgb(nt, is_rind, col, hex_rgba(c['peel']))
    nt.links.new(col, p.inputs['Base Color'])

    # Membranes and pith stand slightly proud; vesicles bulge.
    h = _math(nt, 'ADD', _math(nt, 'MULTIPLY', white, 0.6), _math(nt, 'MULTIPLY', vor.outputs['Distance'], 0.5))
    _bump(nt, p, h, 0.6, mm(0.25))

    p.inputs['Roughness'].default_value = 0.2  # wet
    p.inputs['Subsurface Weight'].default_value = 0.3
    p.inputs['Subsurface Radius'].default_value = (1.0, 0.4, 0.1)
    p.inputs['Subsurface Scale'].default_value = mm(2)
    p.inputs['Coat Weight'].default_value = 0.25
    p.inputs['Coat Roughness'].default_value = 0.08
    return m


def grape_skin(c):
    m, nt, p = _mat('grape')
    p.inputs['Base Color'].default_value = hex_rgba(c['skin'])
    p.inputs['Roughness'].default_value = 0.32
    p.inputs['Subsurface Weight'].default_value = 0.35
    p.inputs['Subsurface Radius'].default_value = (0.9, 0.2, 0.5)
    p.inputs['Subsurface Scale'].default_value = mm(2)
    p.inputs['Sheen Weight'].default_value = 0.55  # the dusty bloom
    p.inputs['Sheen Tint'].default_value = hex_rgba(c['bloom'])
    p.inputs['Sheen Roughness'].default_value = 0.45
    coord = nt.nodes.new('ShaderNodeTexCoord')
    noise = _node(nt, 'ShaderNodeTexNoise', Scale=140.0, Detail=4.0)
    nt.links.new(coord.outputs['Object'], noise.inputs['Vector'])
    _bump(nt, p, noise.outputs['Fac'], 0.15, mm(0.1))
    return m


def leaf_mat(c):
    """Mint: puckered between sunken veins, a little translucent."""
    m, nt, p = _mat('leaf')
    uv = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(uv.outputs['UV'], sep.inputs['Vector'])
    u, v = sep.outputs['X'], sep.outputs['Y']
    av = _math(nt, 'ABSOLUTE', _math(nt, 'SUBTRACT', v, 0.5))
    mid = _math(nt, 'LESS_THAN', av, 0.012)
    side = _math(nt, 'FRACT', _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', u, _math(nt, 'MULTIPLY', av, 0.9)), 8.0))
    side_v = _math(nt, 'LESS_THAN', _math(nt, 'MINIMUM', side, _math(nt, 'SUBTRACT', 1.0, side)), 0.035)
    veins = _math(nt, 'MAXIMUM', mid, side_v)
    noise = _node(nt, 'ShaderNodeTexNoise', Scale=26.0, Detail=5.0)
    nt.links.new(uv.outputs['UV'], noise.inputs['Vector'])
    h = _math(nt, 'SUBTRACT', _math(nt, 'MULTIPLY', noise.outputs['Fac'], 0.8), veins)
    _bump(nt, p, h, 0.7, mm(0.6))

    base = hex_rgba(c['leaf'])
    col = _mix_rgb(nt, veins, base, tuple(min(1, v * 1.6) for v in base[:3]) + (1,))
    nt.links.new(col, p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = 0.55
    p.inputs['Subsurface Weight'].default_value = 0.15
    p.inputs['Subsurface Radius'].default_value = (0.3, 1.0, 0.2)
    p.inputs['Subsurface Scale'].default_value = mm(0.6)
    return m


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


def _lumpy(ob, strength, scale):
    """Organic unevenness: a low-frequency noise displacement along the normals."""
    tex = bpy.data.textures.new(ob.name + '_lumps', 'CLOUDS')
    tex.noise_scale = scale
    d = ob.modifiers.new('lumps', 'DISPLACE')
    d.texture = tex
    d.texture_coords = 'OBJECT'
    d.strength = mm(strength)
    d.mid_level = 0.5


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
    peel = citrus_peel('peel', c['peel'], c['pores'], c['pore_depth'])
    ob = _sphere('orange', c['radius'])
    ob.scale.z = c['squash']
    ob.data.materials.append(peel)
    _lumpy(ob, 0.8, 0.03)
    _smooth(ob, 1)
    cap = _calyx('calyx', 5, simple('stem', '#5C6B2A', 0.55), c['radius'] * c['squash'] - 0.6)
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
    flesh = slice_flesh(c)
    peel = citrus_peel('peel', c['peel'], 900, 0.3)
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
    skin = grape_skin(c)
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
    stem.data.materials.append(simple('wood', '#6B5A2E', 0.7))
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
    ob.data.materials.append(citrus_peel('peel', c['peel'], c['pores'], c['pore_depth']))
    _lumpy(ob, 0.6, 0.03)
    _smooth(ob, 1)
    ob.parent = root
    ob.rotation_euler = (0, math.radians(90), 0)  # lying on its side
    leaf = _leaf(c, c['leaf_len'])
    leaf.data.materials.append(leaf_mat(c))
    leaf.parent = root
    leaf.location = (mm(-6), mm(-4), mm(R - 3))
    leaf.rotation_euler = (math.radians(-18), math.radians(-22), math.radians(28))
    leaf2 = leaf.copy()
    _link(leaf2)
    leaf2.scale = (0.75, 0.75, 0.75)
    leaf2.location = (mm(-4), mm(2), mm(R - 2))
    leaf2.rotation_euler = (math.radians(30), math.radians(-10), math.radians(140))
    root.rotation_euler = (math.radians(-14), 0, math.radians(-16))


BUILDERS = {'orange': build_orange, 'slice': build_slice, 'grape': build_grape, 'lime': build_lime}


def build(fruit_id):
    root = bpy.data.objects.new('fruit', None)
    _link(root)
    root.location = (0, 0, mm(CENTRE_Z))
    BUILDERS[fruit_id](FRUIT[fruit_id], root)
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
