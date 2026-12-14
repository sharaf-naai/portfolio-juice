"""Materials: glass, cloudy juice, paper label, glazed ceramic, rubber, steel wire.

Colours come from tokens.css (liquid-<flavour>), so the renders match the site.
"""
import math
import os

import bpy

from common import hex_rgba, tokens, RENDER

# Look settings in one place, so iterations on the test still only touch this.
LOOK = {
    'glass': {'roughness': 0.03, 'ior': 1.5, 'tint': (0.965, 0.985, 0.975, 1)},
    'liquid': {'ior': 1.34, 'roughness': 0.05, 'density': 700.0, 'anisotropy': 0.2},  # density in 1/m: mean free path ~1.4 mm, opaque across the bottle
    # Per-flavour, per-channel trim on the juice's target reflectance, calibrated by measuring
    # the rendered juice against its token colour (AgX and the glass shift it a little).
    'juice_trim': {'orange': (0.7, 0.5, 0.15), 'mojito': (0.75, 0.75, 0.3), 'grape': (0.5, 0.45, 0.5)},
    'label': {'roughness': 0.75, 'specular': 0.2, 'bump': 0.05, 'bump_scale': 900.0},
    'ceramic': {'color': (0.93, 0.92, 0.89, 1), 'roughness': 0.2, 'coat': 0.6},
    'rubber': {'color': (0.55, 0.1, 0.05, 1), 'roughness': 0.55},
    'wire': {'color': (0.62, 0.62, 0.64, 1), 'roughness': 0.3},
}


def _principled(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes['Principled BSDF']


def _shadow_clear(nt, p, tint=(1, 1, 1, 1)):
    """Let shadow rays pass straight through a refractive surface.

    Without this, Cycles can't connect anything *inside* the glass to the lights (those
    paths are refractive caustics), so the juice is lit only by stray bounces and renders
    dark brown. Camera rays still see the full Principled surface.
    """
    out = nt.nodes['Material Output']
    lp = nt.nodes.new('ShaderNodeLightPath')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = tint
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'], mix.inputs['Fac'])
    nt.links.new(p.outputs['BSDF'], mix.inputs[1])
    nt.links.new(tr.outputs['BSDF'], mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])


def glass():
    c = LOOK['glass']
    m, nt, p = _principled('glass')
    p.inputs['Base Color'].default_value = c['tint']
    p.inputs['Transmission Weight'].default_value = 1.0
    p.inputs['IOR'].default_value = c['ior']
    p.inputs['Roughness'].default_value = c['roughness']
    _shadow_clear(nt, p, (0.92, 0.94, 0.93, 1))  # ~ two glass interfaces' worth of loss
    return m


def _albedo_for(reflectance, g):
    """Single-scatter albedo that makes a thick scattering medium *look* like `reflectance`.

    Inverts the diffusion approximation R = (1 - s)(1 - 0.139 s) / (1 + 1.17 s),
    s = sqrt((1 - a) / (1 - a g)). Without this, the juice comes out far darker and
    redder than its token colour, because multiple scattering eats the weaker channels.
    """
    def R(a):
        s = math.sqrt(max(1 - a, 0) / (1 - a * g))
        return (1 - s) * (1 - 0.139 * s) / (1 + 1.17 * s)
    lo, hi = 0.0, 1.0
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if R(mid) < reflectance else (lo, mid)
    return (lo + hi) / 2


def liquid(flavour):
    """Cloudy juice: a clear surface (refraction) over a scattering volume tinted to the flavour."""
    c = LOOK['liquid']
    col = hex_rgba(tokens()[f'liquid-{flavour}'])
    m, nt, p = _principled(f'liquid_{flavour}')
    p.inputs['Base Color'].default_value = (1, 1, 1, 1)
    p.inputs['Transmission Weight'].default_value = 1.0
    p.inputs['IOR'].default_value = c['ior']
    p.inputs['Roughness'].default_value = c['roughness']

    vol = nt.nodes.new('ShaderNodeVolumePrincipled')
    # With Absorption Color black, Principled Volume's single-scatter albedo equals Color.
    trim = LOOK['juice_trim'].get(flavour, (1.0, 1.0, 1.0))
    target = [min(v * t, 0.97) for v, t in zip(col[:3], trim)]
    vol.inputs['Color'].default_value = tuple(_albedo_for(v, c['anisotropy']) for v in target) + (1,)
    vol.inputs['Absorption Color'].default_value = (0, 0, 0, 1)
    vol.inputs['Density'].default_value = c['density']
    vol.inputs['Anisotropy'].default_value = c['anisotropy']
    nt.links.new(vol.outputs['Volume'], nt.nodes['Material Output'].inputs['Volume'])
    _shadow_clear(nt, p)
    return m


def label(flavour):
    c = LOOK['label']
    m, nt, p = _principled(f'label_{flavour}')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(os.path.join(RENDER, 'labels', f'label-{flavour}.png'))
    tex.interpolation = 'Cubic'
    tex.extension = 'REPEAT'
    nt.links.new(tex.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = c['roughness']
    p.inputs['Specular IOR Level'].default_value = c['specular']  # uncoated paper: little sheen

    # Subtle paper tooth.
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = c['bump_scale']
    noise.inputs['Detail'].default_value = 4
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = c['bump']
    bump.inputs['Distance'].default_value = 0.0002
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


def ceramic():
    c = LOOK['ceramic']
    m, nt, p = _principled('ceramic')
    p.inputs['Base Color'].default_value = c['color']
    p.inputs['Roughness'].default_value = c['roughness']
    p.inputs['Coat Weight'].default_value = c['coat']
    p.inputs['Coat Roughness'].default_value = 0.04
    p.inputs['Subsurface Weight'].default_value = 0.05
    return m


def rubber():
    c = LOOK['rubber']
    m, nt, p = _principled('rubber')
    p.inputs['Base Color'].default_value = c['color']
    p.inputs['Roughness'].default_value = c['roughness']
    return m


def wire():
    c = LOOK['wire']
    m, nt, p = _principled('wire')
    p.inputs['Base Color'].default_value = c['color']
    p.inputs['Metallic'].default_value = 1.0
    p.inputs['Roughness'].default_value = c['roughness']
    return m


def all_for(flavour):
    return {
        'glass': glass(),
        'liquid': liquid(flavour),
        'label': label(flavour),
        'ceramic': ceramic(),
        'rubber': rubber(),
        'wire': wire(),
    }
