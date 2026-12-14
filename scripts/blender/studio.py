"""Lighting, camera and Cycles settings.

Studio HDRI for reflections plus a large soft key and two strip rims for the glass edges.
Film is transparent (alpha background, no baked shadow: the site draws a CSS contact shadow).
"""
import math

import bpy
from mathutils import Vector

from common import mm, HDRI

RENDER = {
    'resolution': (1000, 1800),
    'samples': 128,
    'adaptive_threshold': 0.01,
    'look': 'AgX - Punchy',  # AgX desaturates strong oranges; Punchy keeps label ink and juice on-brand
    'exposure': 0.0,
}
CAMERA = {
    'lens': 100,          # mm; long lens = little perspective distortion, easy to composite
    'frame_height': 250,  # mm of bottle-space visible vertically
    'target_z': 104.4,    # bottle centre
}
LIGHTS = {
    'world_strength': 0.2,
    'world_rotation': 200,  # deg around Z: puts the HDRI's main octabox to camera-left
    'key': {'loc': (-480, -420, 330), 'size': 600, 'power': 16},
    'rim': {'x': 260, 'y': 300, 'z': 120, 'size': (40, 520), 'power': 45},
}


def _aim(ob, target):
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def world():
    w = bpy.data.worlds.new('studio')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(HDRI)
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Rotation'].default_value[2] = math.radians(LIGHTS['world_rotation'])
    coord = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(coord.outputs['Generated'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], env.inputs['Vector'])
    bg = nt.nodes['Background']
    bg.inputs['Strength'].default_value = LIGHTS['world_strength']
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])


def area(name, loc_mm, size_mm, power, target_mm):
    li = bpy.data.lights.new(name, 'AREA')
    if isinstance(size_mm, tuple):
        li.shape = 'RECTANGLE'
        li.size, li.size_y = mm(size_mm[0]), mm(size_mm[1])
    else:
        li.shape = 'DISK'
        li.size = mm(size_mm)
    li.energy = power
    ob = bpy.data.objects.new(name, li)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = tuple(mm(v) for v in loc_mm)
    _aim(ob, tuple(mm(v) for v in target_mm))
    return ob


def lights():
    t = (0, 0, CAMERA['target_z'])
    k = LIGHTS['key']
    area('key', k['loc'], k['size'], k['power'], t)
    r = LIGHTS['rim']
    for side in (-1, 1):
        area(f'rim_{"l" if side < 0 else "r"}', (side * r['x'], r['y'], r['z']), r['size'], r['power'], t)


def camera():
    c = CAMERA
    cam = bpy.data.cameras.new('cam')
    cam.lens = c['lens']
    cam.sensor_fit = 'VERTICAL'
    cam.sensor_height = 36
    ob = bpy.data.objects.new('cam', cam)
    bpy.context.scene.collection.objects.link(ob)
    dist = (c['frame_height'] / 2) / (18 / c['lens'])
    ob.location = (0, -mm(dist), mm(c['target_z']))
    _aim(ob, (0, 0, mm(c['target_z'])))
    bpy.context.scene.camera = ob


def render_settings(samples=None, scale=100):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    s.cycles.device = 'GPU'

    s.cycles.samples = samples or RENDER['samples']
    s.cycles.adaptive_threshold = RENDER['adaptive_threshold']
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'

    # Glass + liquid need deep transmission paths; caustics off (noise, and not needed for the look).
    s.cycles.max_bounces = 1024  # global cap: must exceed volume_bounces, the per-type caps below do the limiting
    s.cycles.transmission_bounces = 24
    s.cycles.transparent_max_bounces = 24
    s.cycles.glossy_bounces = 8
    s.cycles.diffuse_bounces = 4
    s.cycles.volume_bounces = 1024  # dense juice needs long scattering paths, or it goes dark and brown
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.cycles.blur_glossy = 1.0

    s.render.film_transparent = True
    s.cycles.film_transparent_glass = True
    s.render.use_persistent_data = True

    s.render.resolution_x, s.render.resolution_y = RENDER['resolution']
    s.render.resolution_percentage = scale
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.color_depth = '8'
    s.render.image_settings.compression = 15

    try:
        s.view_settings.view_transform = 'AgX'
        s.view_settings.look = RENDER['look']
        s.view_settings.exposure = RENDER['exposure']
    except TypeError:
        print('[studio] AgX not available, using', s.view_settings.view_transform)


def setup(samples=None, scale=100):
    world()
    lights()
    camera()
    render_settings(samples, scale)
