"""The espresso machine: an E61 heat-exchanger in polished steel and walnut.

Local frame: x across, y=0 at the front panel (negative towards you), z=0 on
the bar. Moving parts are separate nodes whose origin is their pivot."""
import math

import bmesh
from mathutils import Matrix, Vector

from kit import anchor, box, card, finish, group, lathe, prism, tube
from room import cup

AT = (0, 7.02, .92)
AO = dict(atlas='', weight=1)


def rounded(w, d, r, z, n=6):
    pts = []
    for cx, cy, a0 in ((w - r, d - r, 0), (-w + r, d - r, 90), (-w + r, -d + r, 180), (w - r, -d + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return pts


def scallop(radius=.0375, lobes=10, depth=.0032, n=120):
    return [((radius - depth * (.5 - .5 * math.cos(lobes * a)) ** 1.6) * math.cos(a),
             (radius - depth * (.5 - .5 * math.cos(lobes * a)) ** 1.6) * math.sin(a))
            for a in [2 * math.pi * i / n for i in range(n)]]


def build():
    with group() as g:
        body()
        group_head()
        for side in (-1, 1):
            valve(side)
            gauge(side)
        controls()
        tray()
        rail()
    g.place(AT)
    x, y, z = AT
    for name, p in {
        'a_leftKnob': (-.12, -.095, .349), 'a_rightKnob': (.12, -.095, .349), 'a_handle': (.135, -.16, .188),
        'a_wand': (-.222, -.082, .125), 'a_cup': (0, -.085, .150), 'a_toggle': (-.112, -.02, .140),
        'a_spoutL': (-.0185, -.0905, .1665), 'a_spoutR': (.0185, -.0905, .1665), 'a_machine': (0, -.05, .22),
        'a_probe': (0, -.30, .30), 'a_brew': (.02, -.085, .125),
    }.items():
        anchor(name, (x + p[0], y + p[1], z + p[2]))


def body():
    for sx in (-1, 1):
        for y in (-.125, .255):
            lathe('foot', [(0, 0), (.0225, 0), (.0235, .002), (.0235, .006)], 'dark', at=(sx * .138, y, 0), segments=36)
            lathe('foot-chrome', [(.0235, .006), (.0255, .007), (.0255, .026), (.0235, .029), (0, .029)], 'chrome', at=(sx * .138, y, 0), segments=36)
    box('case', (-.180, 0, .029), (.180, .300, .397), 'chrome', '', bevel=.007, segments=4)
    # The polished face: its own node so it can carry a true mirror of the room.
    card('panel', [(-.166, -.0012, .104), (.166, -.0012, .104), (.166, -.0012, .388), (-.166, -.0012, .388)], 'mirror', '', cuts=10, node=True)
    for sx in (-1, 1):
        tube('panel-edge', [(sx * .1725, -.004, .098), (sx * .1725, -.004, .392)], .0052, 'chrome', steps=1, segments=14)
    tube('panel-top', [(-.1725, -.004, .392), (.1725, -.004, .392)], .0052, 'chrome', steps=1, segments=14)
    box('nameplate', (-.0445, -.0052, .3615), (.0445, -.0008, .3845), 'steel', '', bevel=.0012)
    card('nameplate-face', [(-.043, -.0054, .363), (.043, -.0054, .363), (.043, -.0054, .383), (-.043, -.0054, .383)], 'nameplate', '')
    for sx in (-1, 1):
        lathe('rivet', [(0, .0016), (.0016, .0012), (.0021, 0)], 'chrome', at=(sx * .0402, -.0052, .373), axis='y', segments=12)


def tray():
    # Drip tray housing, open at the top, with a slotted grate.
    x, y0, y1, z0, z1 = .1885, -.182, -.0005, .029, .098
    box('tray-front', (-x, y0, z0), (x, y0 + .016, z1), 'steel', '', bevel=.006, segments=4)
    for sx in (-1, 1):
        lo, hi = sorted((sx * x, sx * (x - .014)))
        box('tray-side', (lo, y0 + .006, z0), (hi, y1, z1), 'chrome', '', bevel=.005, segments=3)
    box('tray-basin', (-x + .01, y0 + .010, z0 + .003), (x - .01, y1, z0 + .012), 'dark', '', bevel=0)
    box('tray-well', (-x + .013, y0 + .015, .070), (x - .013, y1, .073), 'steel', '', bevel=0)
    inner, front, back, z = x - .0145, y0 + .0165, y1 - .004, .0955
    bars, pitch = 34, 2 * inner / 34
    for lo, hi in (((-inner, front, z), (inner, front + .009, z + .0035)), ((-inner, back - .009, z), (inner, back, z + .0035)),
                   ((-inner, (front + back) / 2 - .0055, z), (inner, (front + back) / 2 + .0055, z + .0035))):
        box('grate-rail', lo, hi, 'steel', '', bevel=.0012, segments=2)
    for i in range(bars + 1):
        cx = -inner + pitch * i
        half = .0021
        box('grate-bar', (cx - half, front + .004, z + .0003), (cx + half, back - .004, z + .0033), 'steel', '', bevel=.0009, segments=1)


def rail():
    loop = rounded(.170, .142, .022, .424)
    tube('rail', [(px, py + .150, pz) for px, py, pz in loop], .0048, 'chrome', steps=1, segments=12, closed=True)
    for sx in (-1, 1):
        for y in (.030, .150, .270):
            tube('post', [(sx * .170, y, .396), (sx * .170, y, .424)], .0042, 'chrome', steps=1, segments=10)
            lathe('post-foot', [(0, .0035), (.0065, .0035), (.0085, 0), (0, 0)], 'chrome', at=(sx * .170, y, .397), segments=18)
    for x in (-.06, .06):
        for y in (.008, .292):
            tube('post', [(x, y, .396), (x, y, .424)], .0042, 'chrome', steps=1, segments=10)
    top = .3985
    for x, color, turn in ((-.055, 'cream', -12), (.062, 'green', -20)):
        cup('warm-cup', color, (x, .085, top), turn=turn, weight=2.2)
        cup('warm-cup', color, (x - .002, .083, top + .0475), turn=turn - 9, tilt=-5, weight=2.2)
    cup('warm-cup', 'cream', (-.115, .19, top), turn=40, weight=1.2)
    cup('warm-cup', 'green', (.0, .20, top), turn=100, weight=1.2)
    cup('warm-cup', 'mustard', (.115, .20, top), turn=10, weight=1.2)


def group_head():
    y = -.085
    lathe('group', [(0, .3555), (.0065, .3548), (.0105, .3515), (.0115, .347), (.0165, .3455), (.0185, .342), (.0185, .3365), (.0165, .3345), (.0165, .3325),
                    (.0235, .3305), (.0275, .3265), (.0282, .3205), (.0275, .316), (.0262, .3145), (.0262, .3125), (.030, .311), (.0325, .306),
                    (.0365, .287), (.0405, .272), (.0425, .2675), (.0425, .2650), (.0515, .2635), (.0545, .2605), (.0555, .2560), (.0555, .2425), (.0545, .2385), (.0515, .2360),
                    (.0465, .2350), (.0465, .2215), (.0455, .2190), (.0440, .2180), (0, .2180)], 'chrome', at=(0, y, 0), segments=96, smooth=30)
    lathe('group-neck', [(.034, .0), (.034, .055), (.030, .085)], 'chrome', at=(0, 0, .279), axis='y', segments=48)
    lathe('group-plate', [(0, .009), (.044, .009), (.0475, .0065), (.0485, 0)], 'chrome', at=(0, 0, .279), axis='y', segments=56)
    for sx in (-1, 1):
        for dz in (.033, -.033):
            lathe('group-bolt', [(0, .013), (.0036, .013), (.0042, .0118), (.0042, .008)], 'steel', at=(sx * .029, 0, .279 + dz * .85), axis='y', segments=6, smooth=20)
        # Shoulder brackets either side of the bell.
        prism('ear', [(sx * a, b) for a, b in ((.026, .322), (.034, .322), (.056, .262), (.056, .246), (.044, .246), (.040, .268))][::sx], .007, 'chrome', at=(0, y + .0035, 0), bevel=.0018)
    lathe('lever-boss', [(0, 0), (.0125, 0), (.0125, .013), (.0105, .017), (.0065, .018), (0, .018)], 'chrome', at=Matrix.Translation((.034, y, .292)) @ Matrix.Rotation(math.radians(0), 4, 'Z'), axis='x', segments=36)
    lathe('group-screw', [(0, .0385), (.0035, .038), (.0045, .036), (.0045, .030)], 'steel', at=(0, y, .299), axis='y', segments=6, smooth=20)

    # The brew lever pivots on the right of the group: down at rest, up to pour.
    pivot = Matrix.Translation((.0545, y, .292))
    with group() as arm:
        tube('lever-arm', [(0, 0, 0), (.0035, -.018, -.010), (.0045, -.046, -.030), (.0045, -.064, -.043)], lambda t: .0046 - .0008 * t, 'chrome', steps=5, segments=14)
        lathe('lever-hub', [(0, -.004), (.0085, -.004), (.0085, .006), (0, .006)], 'chrome', axis='x', segments=28)
        grip = Vector((0, -.064 + .046, -.043 + .030)).normalized()
        turn = Vector((0, 0, 1)).rotation_difference(grip).to_matrix().to_4x4()
        lathe('lever-grip', [(0, 0), (.0045, 0), (.0062, .004), (.0076, .016), (.0070, .026), (.0042, .031), (0, .032)], 'walnut', at=Matrix.Translation((.0045, -.062, -.0415)) @ turn, segments=28, scale=.12)
    join(arm.parts, 'brew-lever', pivot)

    # Portafilter, locked in just past straight.
    with group() as pf:
        lathe('pf-ring', [(0, .2175), (.0415, .2175), (.0435, .2150), (.0440, .2110), (.0440, .1935), (.0425, .1905), (.0385, .1890), (.0355, .1840), (.0300, .1815), (.0110, .1800), (.0095, .1775), (.0095, .1730), (0, .1730)],
              'chrome', segments=80, smooth=30)
        for sx in (-1, 1):
            tube('spout', [(0, 0, .1775), (sx * .007, -.001, .1745), (sx * .0150, -.003, .1755), (sx * .0182, -.0045, .1715), (sx * .0185, -.0055, .1665)],
                 lambda t: .0068 - .0018 * t, 'chrome', steps=6, segments=18, caps=True)
        out = Vector((.80, -.60, -.075)).normalized()
        start = Vector((0, 0, .2025))
        turn = Vector((0, 0, 1)).rotation_difference(out).to_matrix().to_4x4()
        m = Matrix.Translation(start) @ turn
        lathe('pf-neck', [(.0062, .040), (.0068, .048), (.0082, .054), (.0100, .060), (.0112, .064), (.0112, .074), (.0100, .076)], 'chrome', at=m, segments=36)
        lathe('pf-handle', [(.0096, .0755), (.0114, .077), (.0118, .082), (.0112, .092), (.0116, .108), (.0140, .134), (.0160, .156), (.0163, .170), (.0150, .181), (.0112, .1885), (.0050, .1915), (0, .192)],
              'walnut', at=m, segments=44, scale=.16)
        lathe('pf-button', [(0, .1935), (.0042, .1928), (.0052, .1905)], 'brass', at=m, segments=20)
    join(pf.parts, 'portafilter', Matrix.Translation((0, y, 0)))

    # The red cup, its coffee, and a drip-tray's worth of clearance.
    hero = cup('hero-cup', 'red', (0, 0, 0), turn=-14, r=.0405, h=.0475, atlas='', node=True, segments=72)
    join(hero, 'cup-red', Matrix.Translation((0, y - .004, .0992)))
    coffee = lathe('crema', [(0, 0), (.0372, 0)], 'crema', at=(0, y - .004, .0992 + .0385), segments=48, node=True, scale=99)
    coffee.name = 'crema'


def join(parts, name, pivot):
    """Fuse parts into one moving node with its origin on the pivot."""
    import bpy
    from kit import PARTS
    by_material = {}
    for p in parts:
        by_material.setdefault(p.data.materials[0].name, []).append(p)
    for mat, some in by_material.items():
        bm = bmesh.new()
        for p in some:
            part = p.data.copy()
            part.transform(p.matrix_world)
            bm.from_mesh(part)
        mesh = bpy.data.meshes.new(f'{name}.{mat}')
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(some[0].data.materials[0])
        obj = bpy.data.objects.new(f'{name}.{mat}' if len(by_material) > 1 else name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.matrix_world = pivot
        obj['atlas'], obj['weight'], obj['node'] = '', 1.0, True
        for p in some:
            PARTS.remove(p)
            bpy.data.objects.remove(p)
        PARTS.append(obj)


def valve(sx):
    x, z = sx * .12, .349
    lathe('valve-plate', [(0, .006), (.0185, .006), (.0205, .004), (.021, 0)], 'chrome', at=(x, 0, z), axis='y', segments=40)
    lathe('valve-stem', [(.0125, .004), (.0125, .040), (.0145, .042), (.0145, .050), (.0100, .054), (.0100, .062)], 'chrome', at=(x, 0, z), axis='y', segments=36)
    lathe('valve-drop', [(.0088, .002), (.0100, 0), (.0118, -.006), (.0118, -.018), (.0098, -.022), (.0085, -.030), (.0062, -.034)], 'chrome', at=(x, -.030, z - .010), segments=32)
    pivot = Matrix.Translation((x, -.061, z))
    with group() as knob:
        prism('knob-wood', scallop(), .0245, 'walnut', bevel=.0045, segments=4, scale=.16, grain='x', at=Matrix.Rotation(math.radians(sx * 9), 4, 'Y'))
        lathe('knob-ring', [(.0128, .0240), (.0128, .0262), (.0115, .0272)], 'chrome', axis='y', segments=36)
        lathe('knob-cap', [(.0116, .0264), (.0110, .0272), (0, .0276)], 'steel', axis='y', segments=36)
    join(knob.parts, 'knob-l' if sx < 0 else 'knob-r', pivot)

    y = -.030
    if sx < 0:
        pipe = [(x, y, z - .040), (x - .003, y - .004, z - .060), (x - .018, y - .012, z - .082), (x - .044, y - .020, z - .094), (x - .066, y - .026, z - .100), (x - .080, y - .031, z - .118),
                (x - .090, y - .040, z - .165), (x - .100, y - .050, z - .214)]
        tube('wand', pipe, .0046, 'chrome', steps=7, segments=16)
        lathe('wand-nut', [(.005, .008), (.0088, .007), (.0088, -.007), (.005, -.008)], 'chrome', at=(x, y, z - .046), segments=8, smooth=20)
        path = [(x - .050, y - .0215, z - .0955), (x - .066, y - .026, z - .100), (x - .080, y - .031, z - .118), (x - .0845, y - .035, z - .139)]
        tube('wand-grip', path, lambda t: .0088 + .0011 * abs(math.sin(t * math.pi * 8)), 'dark', steps=14, segments=18)
        a, b = Vector(pipe[-2]), Vector(pipe[-1])
    else:
        pipe = [(x, y, z - .040), (x + .003, y - .004, z - .060), (x + .017, y - .012, z - .082), (x + .042, y - .020, z - .091), (x + .066, y - .028, z - .098), (x + .083, y - .036, z - .122),
                (x + .090, y - .042, z - .155), (x + .094, y - .046, z - .178)]
        tube('tap', pipe, .0052, 'chrome', steps=7, segments=16)
        lathe('tap-nut', [(.005, .008), (.0088, .007), (.0088, -.007), (.005, -.008)], 'chrome', at=(x, y, z - .046), segments=8, smooth=20)
        a, b = Vector(pipe[-2]), Vector(pipe[-1])
    d = (b - a).normalized()
    turn = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    lathe('tip', [(.0046, -.022), (.0074, -.020), (.0078, -.004), (.0076, .010), (.0060, .016), (.0030, .018), (0, .018)], 'chrome', at=Matrix.Translation(b) @ turn, segments=28)


def gauge(sx):
    x, z = (-.0935 if sx < 0 else .0965), .262
    lathe('bezel', [(.0372, 0), (.0382, .003), (.0382, .013), (.0365, .0165), (.0335, .0172), (.0325, .0158), (.0322, .0100)], 'chrome', at=(x, 0, z), axis='y', segments=72)
    r = .0326
    card(f'dial-{"steam" if sx < 0 else "pump"}', [(x - r, -.0095, z - r), (x + r, -.0095, z - r), (x + r, -.0095, z + r), (x - r, -.0095, z + r)],
         'dial-steam' if sx < 0 else 'dial-pump', '', node=True)
    # Needles rest pointing straight up; the live scene turns them to pressure.
    prism('needle-steam' if sx < 0 else 'needle-pump', [(-.0016, -.0075), (.0016, -.0075), (.0011, .0050), (.0004, .0255), (-.0004, .0255), (-.0011, .0050)], .0007, 'needle', at=(x, -.0118, z), bevel=0, node=True)
    lathe('needle-cap', [(0, .0148), (.0028, .0145), (.0034, .0125), (.0034, .0110)], 'brass', at=(x, 0, z), axis='y', segments=24)
    lathe('dial-glass', [(0, .0168), (.018, .0165), (.0326, .0158)], 'gauge-glass', at=(x, 0, z), axis='y', segments=40)


def controls():
    x = -.112
    for name, z in (('lamp-power', .198), ('lamp-heat', .172)):
        lathe('lamp-bezel', [(.0088, 0), (.0092, .0025), (.0080, .0046), (.0064, .0050), (.0060, .0035)], 'chrome', at=(x, 0, z), axis='y', segments=36)
        lathe(name, [(.0061, .0034), (.0056, .0062), (.0040, .0084), (.0018, .0095), (0, .0097)], name, at=(x, 0, z), axis='y', segments=28, node=True, smooth=80)
    z = .140
    lathe('toggle-plate', [(0, .003), (.0122, .003), (.0130, .0018), (.0132, 0)], 'chrome', at=(x, 0, z), axis='y', segments=40)
    lathe('toggle-nut', [(.0086, .003), (.0086, .0070), (.0070, .0078), (.0052, .0078)], 'steel', at=(x, 0, z), axis='y', segments=6, smooth=20)
    lathe('toggle-collar', [(.0054, .006), (.0054, .0125), (.0036, .0138), (0, .0138)], 'chrome', at=(x, 0, z), axis='y', segments=24)
    lathe('toggle', [(.0022, .0), (.0025, .008), (.0036, .0165), (.0040, .0195), (.0032, .0222), (0, .0230)], 'chrome', at=(x, -.0120, z), axis='y', segments=24, node=True)
