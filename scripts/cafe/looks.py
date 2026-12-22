"""Simplified surfaces for Cycles: enough colour for light to bounce correctly.
The finished materials live in src/components/cafe/materials.ts."""
import bpy

# name: (linear-ish sRGB hex, roughness, metal)
SURFACES = {
    'floor': ('#8f6a44', .4, 0), 'ceiling': ('#f3e8d4', .9, 0), 'plaster': ('#f2e3c9', .9, 0), 'brick': ('#a9654a', .9, 0),
    'brick-white': ('#e9ddc9', .9, 0), 'runner': ('#a5593c', .9, 0),
    'beam': ('#8a5c36', .7, 0), 'cream': ('#efe3cb', .6, 0), 'oak': ('#b9824d', .5, 0), 'counter': ('#b5793f', .35, 0),
    'tile': ('#2f5a47', .2, 0), 'dark': ('#1d1a18', .5, 0), 'marble': ('#ece7de', .3, 0), 'iron': ('#26231f', .5, 0),
    'bentwood': ('#3b2417', .4, 0), 'walnut': ('#5a3420', .4, 0), 'walnut-dull': ('#5a3420', .5, 0), 'leather': ('#a5603a', .5, 0),
    'leather-green': ('#24483a', .5, 0), 'band': ('#1f6b66', .6, 0), 'paper': ('#f4ead4', .9, 0), 'notes': ('#f4ead4', .9, 0),
    'linen': ('#e9e0cd', .9, 0), 'terracotta': ('#b9623c', .8, 0), 'soil': ('#2b1c13', 1, 0), 'beans': ('#38200f', .4, 0), 'bean': ('#38200f', .4, 0),
    'ceramic-cream': ('#f0e3c8', .2, 0), 'ceramic-green': ('#3f7a67', .2, 0), 'ceramic-red': ('#c22a16', .2, 0), 'ceramic-mustard': ('#d79a34', .2, 0),
    'enamel-green': ('#1f4a3a', .25, 0), 'enamel-white': ('#fbf4e4', .5, 0), 'bag-kraft': ('#c79f6b', .9, 0), 'bag-green': ('#345a48', .8, 0), 'bag-rust': ('#b5502a', .8, 0),
    'bag-art': ('#d8a066', .8, 0), 'book-rust': ('#a8401f', .7, 0), 'book-green': ('#30584a', .7, 0), 'book-cream': ('#e6d8b8', .7, 0), 'book-navy': ('#26364d', .7, 0), 'book-mustard': ('#c98f2f', .7, 0),
    'bike-paint': ('#c5471d', .25, 0), 'tape': ('#7a4a2b', .7, 0), 'saddle': ('#5b331d', .5, 0), 'tire': ('#1b1a19', .8, 0), 'tanwall': ('#b98a57', .8, 0),
    'dough': ('#c98a49', .7, 0), 'glaze-pink': ('#e39a94', .3, 0), 'glaze-coffee': ('#5a3017', .3, 0), 'glaze-cream': ('#f3e2c2', .3, 0), 'coffee': ('#241007', .1, 0),
    'chalkboard': ('#262b28', .9, 0), 'clock': ('#f3e8d2', .6, 0), 'print-painting': ('#c78a4c', .6, 0), 'print-ride': ('#77756e', .6, 0), 'print-poster': ('#d9a56a', .6, 0), 'print-small': ('#c9c2b2', .6, 0),
    'shopfront': ('#1f4036', .35, 0), 'stone': ('#b9ad9a', .8, 0), 'pavement': ('#8d857a', .9, 0), 'planter': ('#5b4632', .7, 0), 'a-board': ('#262b28', .9, 0), 'door-oak': ('#a8713e', .45, 0),
    'leaf': ('#5f8a2c', .5, 0), 'leaf-dark': ('#2f5a28', .4, 0), 'petal': ('#e8b0a0', .6, 0), 'stem': ('#6d8a3a', .6, 0),
    'spruce': ('#2c4a34', .7, 0), 'dogwood': ('#9c2f22', .5, 0), 'berry': ('#b8201a', .3, 0), 'pumpkin': ('#d2661a', .5, 0), 'pumpkin-stem': ('#7a6a3c', .8, 0), 'rug': ('#e6dcc8', 1, 0),
    'chrome': ('#c8c8c8', .12, 1), 'steel': ('#b8b8b8', .3, 1), 'brass': ('#c99a4a', .25, 1), 'mirror': ('#c8c8c8', .05, 1),
    'nameplate': ('#ccc6ba', .4, 0), 'dial-steam': ('#f6ead0', .6, 0), 'dial-pump': ('#f6ead0', .6, 0), 'needle': ('#15110e', .5, 0), 'crema': ('#8a4a1c', .4, 0),
    'lamp-power': ('#ff3a1c', .3, 0), 'lamp-heat': ('#ffa52a', .3, 0), 'sign': ('#d9ad58', .5, 0),
    'city': ('#8899aa', .5, 0), 'city-halo': ('#dddddd', .5, 0), 'city-dark': ('#333333', .5, 0), 'canopy': ('#5c7d2c', .9, 0), 'house': ('#b0a090', .9, 0), 'ground': ('#5d7038', 1, 0),
    'upper-pane': ('#5a6b78', .1, 0),
    # The block. Painted things carry their own colours; a middling one is close enough for the bounce.
    'brick-red': ('#93503c', .9, 0), 'brick-buff': ('#c2a67e', .9, 0), 'brick-brown': ('#7d5442', .9, 0), 'brick-ox': ('#84402f', .9, 0), 'brick-dull': ('#8a6250', .9, 0),
    'asphalt': ('#4a4a4c', .9, 0), 'kerbstone': ('#a89f90', .9, 0), 'paint': ('#8a8274', .7, 0), 'iron-paint': ('#3a3835', .6, 0), 'canvas': ('#a59a80', .9, 0),
    'car-paint': ('#8c8a84', .4, 0), 'car-glass': ('#22282c', .1, 0), 'pane': ('#3a444c', .3, 0), 'shop-pane': ('#4a4a46', .3, 0), 'street-sign': ('#8a7a5a', .7, 0), 'spire': ('#5c7d72', .7, 0),
}
CLEAR = {'glass', 'window', 'gauge-glass', 'door-letters', 'window-letters'}
# Only out for part of the year, so they mustn't leave a shadow on the rest of it.
SEASONAL = {'spruce', 'dogwood', 'berry', 'pumpkin', 'pumpkin-stem', 'fairy'}
GLOW = {'neon': (.42, .12, .045), 'bulb': (1, .72, .42), 'opal': (1, .80, .56), 'fairy': (1, .70, .38), 'lantern-glass': (1, .76, .48),
        **{f'signal-{light}-{way}': (.2, .2, .2) for light in ('red', 'amber', 'green') for way in (0, 90)}}


def rgb(hexed):
    out = []
    for i in (1, 3, 5):
        c = int(hexed[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*out, 1)


def dress(glow=0.0, clear='hide'):
    """Give every material in the file a Cycles look."""
    for mat in bpy.data.materials:
        mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        nodes.clear()
        out = nodes.new('ShaderNodeOutputMaterial')
        if mat.name in CLEAR:
            if clear == 'glass' and mat.name == 'glass':
                mix, a, b = nodes.new('ShaderNodeMixShader'), nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeBsdfGlossy')
                b.inputs['Roughness'].default_value = .02
                fres = nodes.new('ShaderNodeFresnel')
                links.new(fres.outputs[0], mix.inputs[0]); links.new(a.outputs[0], mix.inputs[1]); links.new(b.outputs[0], mix.inputs[2])
                links.new(mix.outputs[0], out.inputs['Surface'])
            else:
                clearer = nodes.new('ShaderNodeBsdfTransparent')
                links.new(clearer.outputs[0], out.inputs['Surface'])
            continue
        if mat.name in GLOW:
            shine = nodes.new('ShaderNodeEmission')
            shine.inputs['Color'].default_value = (*GLOW[mat.name], 1)
            shine.inputs['Strength'].default_value = glow
            links.new(shine.outputs[0], out.inputs['Surface'])
            continue
        color, rough, metal = SURFACES.get(mat.name, ('#ff00ff', .5, 0))
        if mat.name not in SURFACES:
            print('no look for', mat.name)
        bsdf = nodes.new('ShaderNodeBsdfPrincipled')
        bsdf.inputs['Base Color'].default_value = rgb(color)
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = metal
        links.new(bsdf.outputs[0], out.inputs['Surface'])
