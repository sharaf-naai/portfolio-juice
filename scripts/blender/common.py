"""Shared helpers for the jouci Blender scripts: paths, colours, geometry.

Units: Blender metres. All dimensions in these scripts are written in millimetres and
converted with mm().
"""
import math
import os
import re

import bpy
import bmesh

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ASSETS = os.path.join(ROOT, 'assets-src')
RENDER = os.path.join(ASSETS, 'render')
HDRI = os.path.join(ASSETS, 'hdri', 'studio_small_09_2k.hdr')

FLAVOURS = ['orange', 'mojito', 'grape']


def mm(v):
    return v * 0.001


def tokens():
    """Colours from src/styles/tokens.css, so renders and site share one palette."""
    with open(os.path.join(ROOT, 'src', 'styles', 'tokens.css')) as f:
        return dict(re.findall(r'--([\w-]+):\s*(#[0-9a-fA-F]{6})', f.read()))


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h, alpha=1.0):
    h = h.lstrip('#')
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (alpha,)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# --- Profile curves ---------------------------------------------------------

def catmull_rom(points, samples=8):
    """Smooth 2D polyline through `points` (centripetal-ish uniform CR, endpoints kept)."""
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(samples):
            t = s / samples
            t2, t3 = t * t, t * t * t
            out.append(tuple(
                0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                       + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)
                for k in (0, 1)))
    out.append(points[-1])
    return out


def offset_polyline(pts, d):
    """Offset a 2D polyline by d along its left-hand normal."""
    out = []
    n = len(pts)
    for i, (x, z) in enumerate(pts):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, n - 1)]
        tx, tz = b[0] - a[0], b[1] - a[1]
        l = math.hypot(tx, tz) or 1
        out.append((x - tz / l * d, z + tx / l * d))
    return out


def lathe(name, profile, steps=192, closed=False, subdivide=0):
    """Revolve a (radius, z) profile in mm around Z with a Screw modifier, then apply it.

    Profile points on the axis (radius 0) are welded. Normals are recalculated so they
    face outward, which matters for glass and liquid refraction.
    """
    me = bpy.data.meshes.new(name + '_profile')
    verts = [(mm(max(r, 0.0)), 0.0, mm(z)) for r, z in profile]
    edges = [(i, i + 1) for i in range(len(verts) - 1)]
    if closed:
        edges.append((len(verts) - 1, 0))
    me.from_pydata(verts, edges, [])
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)

    sc = ob.modifiers.new('lathe', 'SCREW')
    sc.axis = 'Z'
    sc.angle = math.tau
    sc.steps = steps
    sc.render_steps = steps
    sc.screw_offset = 0
    sc.use_merge_vertices = True
    sc.merge_threshold = mm(0.01)
    sc.use_normal_calculate = True

    deps = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(deps))
    ob.modifiers.clear()
    old = ob.data
    ob.data = mesh
    bpy.data.meshes.remove(old)
    mesh.name = name

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=mm(0.01))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    if subdivide:
        sd = ob.modifiers.new('smooth', 'SUBSURF')
        sd.levels = 0
        sd.render_levels = subdivide
    return ob


def circle_profile(radius, z, r, n=24):
    """A small circle in the (radius, z) plane, for lathing into a torus."""
    return [(radius + r * math.cos(a), z + r * math.sin(a)) for a in (i / n * math.tau for i in range(n))]
