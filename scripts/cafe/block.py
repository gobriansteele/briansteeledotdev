"""The neighbourhood: a street out front, another down the side, and the shops over the road.

The café stands on a corner. The front street runs along x; the side street runs
from the crossing down to a railing over the river. The morning sun comes in low
across the crossing, so nothing on the far corner may stand taller than about 6.7 m:
that gap is what lights the café and the pavement outside it.

Big flat surfaces are baked into a lightmap of their own ('block'). Everything
smaller carries its light per vertex, and `paint` its colour too, so a whole
street of trim is one mesh.
"""
import json
import math
import random

import bpy  # Must come first: it provides bmesh and mathutils.
import bmesh
from mathutils import Matrix, Vector

from kit import PARTS, box, card, finish, group, lathe, move, smooth_path, tube, wall
from room import RIGHT, plane

# A die of its own, so a change out here never moves a cup in there.
die = random.Random(612)

WALK, ROAD = -.02, -.17
KERB = 4.40                       # Front kerb, measured out from the shopfront.
FRONT = (4.55, 13.25, 16.4)       # Road near side, far side, and the far shopfronts.
SIDE = (7.15, 15.25, 18.4)        # The same for the side street, in x.
RIVER = 12.5                      # Where the side street runs out.
WEST, EAST, NORTH = -46, 62, -58

CREAM, IVORY, STONE, GREEN, NAVY, OXBLOOD, INK, TEAL, MUSTARD, SAGE = (
    '#e9dcc0', '#d9cdb4', '#c4b8a2', '#1f4a3c', '#22344e', '#6e2a20', '#23211f', '#2b6468', '#cf942e', '#8b9a7a')

# Where the lamps are, so the bake can light them: (x, y, z) of each globe.
STREET_LAMPS = [(6.45, -3.75), (6.45, 9.6), (-7.4, -3.75), (16.1, 1.6), (16.1, 9.4), (-3.1, -14.1), (-14.6, -14.1), (3.1, -14.2), (19.4, -14.2), (31, -14.2)]
LAMP_TOP = 3.62
# Light spilling out of each shop: (x, y, half width, which way it faces).
SPILLS = []


def tint(part, color):
    """Colour travels as its square root, which is kinder to eight bits."""
    channels = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    rooted = [math.sqrt(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in channels]
    layer = part.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    layer.data.foreach_set('color', (*rooted, 1) * len(layer.data))
    return part


def trim(lo, hi, color, mat='paint', bevel=0):
    return tint(box('trim', lo, hi, mat, '', bevel=bevel, segments=1), color)


def pipe(points, radius, color, sides=6, steps=1, mat='paint'):
    return tint(tube('pipe', points, radius, mat, steps=steps, segments=sides), color)


def turned(profile, color, at=(0, 0, 0), sides=12, mat='paint', axis='z'):
    return tint(lathe('turned', profile, mat, at=at, segments=sides, axis=axis), color)


def quad(name, corners, mat, color=None, row=None):
    """A card whose vertex colour carries numbers for the live shader, or which shows
    one row out of a sheet of prints."""
    made = card(name, corners, mat, '')
    if row:
        for loop in made.data.uv_layers[0].data:
            loop.uv.y = 1 - (row[0] + 1 - loop.uv.y) / row[1]
    if color:
        layer = made.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        layer.data.foreach_set('color', list(color) * len(layer.data))
    return made


# --- Shops and the flats over them -----------------------------------------------------
# Everything below is built facing you: x to the right, y going in, z up.

def sash(u, z, w, h, paint, kind=0, lites=(1, 2), sill=STONE, lintel=True, deep=.15):
    """A window in a wall. The glass knows its own size, so it can have a room behind it."""
    a, b, c, d = u - w / 2, u + w / 2, z, z + h
    quad('pane', [(a, deep, c), (b, deep, c), (b, deep, d), (a, deep, d)], 'pane', (die.random(), kind / 8, w / 6, h / 6))
    f = .065
    for lo, hi in (((a, c), (a + f, d)), ((b - f, c), (b, d)), ((a + f, c), (b - f, c + f)), ((a + f, d - f), (b - f, d))):
        trim((lo[0], deep - .075, lo[1]), (hi[0], deep, hi[1]), paint)
    for i in range(1, lites[0]):
        m = a + w * i / lites[0]
        trim((m - .02, deep - .05, c + f), (m + .02, deep, d - f), paint)
    for i in range(1, lites[1]):
        m = c + h * i / lites[1]
        trim((a + f, deep - .06, m - .025), (b - f, deep, m + .025), paint)
    if sill:
        trim((a - .10, -.09, c - .12), (b + .10, .10, c), sill)
    if sill and lintel:
        trim((a - .10, -.035, d), (b + .10, .10, d + .22), sill)


def cornice(w, z, style, color):
    if style == 'bracket':
        # Pressed tin, painted, the way the 1890s liked it.
        trim((-.04, -.10, z - .62), (w + .04, .02, z), color)
        trim((-.10, -.16, z - .68), (w + .10, .02, z - .60), color)
        trim((-.16, -.42, z), (w + .16, .05, z + .10), color)
        trim((-.24, -.54, z + .10), (w + .24, .05, z + .24), color)
        n = max(2, round(w / .72))
        for i in range(n + 1):
            x = .10 + (w - .20) * i / n
            trim((x - .06, -.38, z - .16), (x + .06, -.08, z), color)
            trim((x - .05, -.22, z - .46), (x + .05, -.08, z - .16), color)
    elif style == 'stone':
        trim((-.05, -.12, z - .10), (w + .05, .26, z + .06), color)
        trim((-.03, -.07, z - .98), (w + .03, .02, z - .80), color)
    elif style == 'cap':
        trim((-.05, -.12, z - .14), (w + .05, .26, z + .06), color)
    elif style == 'corbel':
        n = round(w / .42)
        for i in range(n):
            x = w * (i + .5) / n
            trim((x - .10, -.10, z - .62), (x + .10, .02, z - .36), color)
        trim((-.02, -.12, z - .36), (w + .02, .02, z - .12), color)
        trim((-.05, -.17, z - .12), (w + .05, .26, z + .03), STONE)


def shopfront(u0, u1, kind, paint, sign=None, awning=None, door=.72, tall=3.05, accent=None):
    """Bulkhead, plate glass, transoms and a door set back from the street."""
    accent = accent or paint
    w = u1 - u0
    door_at = u0 + w * door
    da, db = door_at - .55, door_at + .55
    glass = (die.random(), kind / 8, 0, 0)
    y = .12
    for a, b in ((u0, da), (db, u1)):
        if b - a < .3:
            trim((a, 0, 0), (b, y + .05, tall), paint)
            continue
        trim((a, 0, 0), (b, y + .10, .52), paint)
        trim((a + .10, -.02, .12), (b - .10, .02, .42), accent)
        trim((a, -.05, .52), (b, y + .05, .58), accent)
        quad('shop-pane', [(a, y, .58), (b, y, .58), (b, y, tall), (a, y, tall)], 'shop-pane', glass)
        n = max(1, round((b - a) / 1.35))
        for i in range(n + 1):
            m = a + (b - a) * i / n
            m = min(max(m, a + .035), b - .035)
            trim((m - .035, y - .07, .58), (m + .035, y + .01, tall), paint)
        trim((a, y - .06, 2.42), (b, y + .01, 2.49), paint)
    # The door stands half a metre back, with glass turning in to meet it.
    back = y + .55
    for x, turn in ((da, 1), (db, -1)):
        corners = [(x, y, .0), (x, back, .0), (x, back, tall), (x, y, tall)]
        quad('shop-pane', corners if turn > 0 else [corners[i] for i in (1, 0, 3, 2)], 'shop-pane', glass)
        trim((x - .035, y - .07, 0), (x + .035, y + .01, tall), paint)
    quad('shop-pane', [(da, back, .28), (db, back, .28), (db, back, tall), (da, back, tall)], 'shop-pane', glass)
    trim((da, back - .05, 0), (db, back, .30), accent)
    for a, b in ((da, da + .10), (db - .10, db)):
        trim((a, back - .05, .30), (b, back, tall), accent)
    trim((da, back - .05, 2.18), (db, back, 2.34), accent)
    trim((da, back - .10, .98), (da + .06, back - .05, 1.30), MUSTARD)
    trim((da, y, tall - .02), (db, back, tall + .02), paint)
    plane('step', (da, db), (0, back), .012, 'pavement', '', scale=2.2)
    # Fascia, and the name over the door.
    trim((u0 - .10, -.10, tall), (u1 + .10, y + .05, tall + .66), paint)
    trim((u0 - .16, -.24, tall + .66), (u1 + .16, .03, tall + .78), accent)
    trim((u0 - .12, -.14, tall - .05), (u1 + .12, .03, tall + .04), accent)
    if sign is not None:
        long = min(w - .3, 4.4)
        mid = (u0 + u1) / 2
        quad(f'street-sign{sign}', [(mid - long / 2, -.108, tall + .08), (mid + long / 2, -.108, tall + .08), (mid + long / 2, -.108, tall + .62), (mid - long / 2, -.108, tall + .62)], 'street-sign', row=(sign, 8))
    if awning:
        canopy(u0 - .02, u1 + .02, tall - .02, *awning)
    SPILLS.append(((u0 + u1) / 2, w))


def canopy(u0, u1, z, one, two, reach=1.15, fall=.62):
    """Striped canvas on a frame, scalloped along the front."""
    n = max(4, round((u1 - u0) / .28))
    for color, odd in ((one, 0), (two, 1)):
        bm = bmesh.new()
        for i in range(odd, n, 2):
            a, b = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n
            for under in (0, .02):
                pts = [(a, -.06, z - under), (b, -.06, z - under), (b, -reach, z - fall - under), (a, -reach, z - fall - under)]
                bm.faces.new([bm.verts.new(p) for p in (pts if under else pts[::-1])])
            low = z - fall
            for y, flip in ((-reach - .002, False), (-reach + .012, True)):
                m = (a + b) / 2
                pts = [(a, y, low), (a, y, low - .15), (m, y, low - .21), (b, y, low - .15), (b, y, low)]
                bm.faces.new([bm.verts.new(p) for p in (pts[::-1] if flip else pts)])
        tint(finish(bm, 'awning', 'canvas', '', normals=False, smooth=0), color)
    for x in (u0 + .03, u1 - .03):
        pipe([(x, -.05, z - fall), (x, -reach + .02, z - fall)], .014, INK, 5)


def facade(w, brick, floors, ground=4.0, storey=3.3, top=.95, bays=(), size=(1.0, 1.85), lites=(1, 2), paint=CREAM, sill=.80,
           shops=(), doors=(), style='bracket', crown=GREEN, piers=(), weight=.8, stone=STONE, band=True, base=0):
    """One face of a building. Returns its height."""
    h = ground + storey * floors + top
    holes, sashes = [], []
    for k in range(floors):
        for u in bays:
            z = ground + storey * k + sill
            sashes.append((u, z, *size))
            holes.append((u - size[0] / 2, u + size[0] / 2, z, z + size[1]))
    for shop in shops:
        holes.append((shop['u0'], shop['u1'], 0, shop.get('tall', 3.05) + .3))
    for u, _ in doors:
        holes.append((u - .52, u + .52, 0, 2.75))
    wall('facade', 'y', .16, (0, w), (0, h), holes, -.16, None, brick, '', outer_atlas='block', outer_weight=weight, scale=1.5)
    for u, z, ww, hh in sashes:
        sash(u, z, ww, hh, paint, 0, lites, stone)
    for shop in shops:
        shopfront(**shop)
    for u, color in doors:
        trim((u - .52, .06, 0), (u + .52, .16, 2.12), color)
        trim((u - .36, .045, .18), (u + .36, .07, .92), color); trim((u - .36, .045, 1.08), (u + .36, .07, 1.92), INK)
        quad('pane', [(u - .46, .12, 2.2), (u + .46, .12, 2.2), (u + .46, .12, 2.7), (u - .46, .12, 2.7)], 'pane', (die.random(), 0, .92 / 6, .5 / 6))
        trim((u - .52, .05, 2.12), (u + .52, .13, 2.2), color)
        trim((u - .66, -.05, 2.75), (u + .66, .1, 2.98), stone)
        trim((u - .60, -.35, -.02), (u + .60, .1, .10), STONE)
    for x in piers:
        tint(box('pier', (x - .17, -.07, 0), (x + .17, .02, h - .7), 'paint', '', bevel=0), stone)
    if base < 0:
        wall('footing', 'y', .16, (0, w), (base, 0), [], -.16, None, brick, '', outer_atlas='block', outer_weight=.3, scale=1.5)
    if band and floors:
        trim((-.02, -.06, ground + .10), (w + .02, .02, ground + .30), stone)
    cornice(w, h - .06, style, crown)
    return h


def building(foot, turn, w, d, corner=None, base=0, core='brick-dull', **spec):
    """A façade, the bulk behind it, and on a corner a second façade round the side."""
    at, spills = Vector((*foot, 0)), len(SPILLS)
    with group() as g:
        h = facade(w, base=base, **spec)
        front = len(SPILLS)
        if corner:
            with group() as round_:
                facade(d, **{**spec, **corner})
            round_.place((w, 0, 0), 90)
        inset, edge = .7, w - .03 if corner else w
        box('bulk', (0 if not corner else .001, .72, base), (w if not corner else w - .72, d, h - inset), core, 'block', bevel=0, weight=.09, scale=1.5, grain='z')
        for lo, hi in (((0, .02, h - 1.0), (edge, .26, h - .02)), ((0, .26, h - 1.0), (.24, d, h - .3)), ((edge - .21, .26, h - 1.0), (edge, d, h - .3))):
            trim(lo, hi, '#7d5442' if 'buff' not in spec['brick'] else '#b09c78')
        # What always ends up on a roof.
        for _ in range(0 if corner else 2):
            x, y = die.uniform(1, w - 1), die.uniform(2.5, d - 2)
            trim((x - .3, y - .3, h - .8), (x + .3, y + .3, h + die.uniform(.5, 1.3)), '#7d4a3a')
    g.place(at, turn)
    for i in range(spills, len(SPILLS)):
        mid, width = SPILLS[i]
        here = Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
        if i >= front:
            here, turn_ = here @ Matrix.Translation((w, 0, 0)) @ Matrix.Rotation(math.radians(90), 4, 'Z'), turn + 90
        else:
            turn_ = turn
        SPILLS[i] = (tuple(here @ Vector((mid, -.35, 2.3))), turn_, width)


def terrace():
    west, south = -FRONT[2], SIDE[2]
    # Across the side street, from the crossing down to the river: what the window seat looks at.
    building((south, 6.2), -90, 7.6, 12, brick='brick-red', floors=2, ground=4.1, storey=3.4, bays=(1.05, 2.85, 4.65, 6.55), size=(1.02, 1.95), paint=GREEN, crown=GREEN,
             shops=[dict(u0=.45, u1=5.75, kind=2, paint=NAVY, accent='#2f4a6d', sign=0, door=.80)], doors=[(6.78, OXBLOOD)])
    building((south, 12.6), -90, 6.4, 12, brick='brick-buff', floors=1, ground=4.1, storey=3.5, top=1.15, bays=(1.15, 3.2, 5.25), size=(1.35, 1.9), lites=(2, 2), paint=INK, crown=STONE, style='stone',
             shops=[dict(u0=.4, u1=6.0, kind=1, paint=GREEN, accent='#2f6350', sign=1, door=.30, awning=(GREEN, CREAM))])
    building((south, 20.4), -90, 7.6, 12, base=-9, brick='brick-brown', floors=2, ground=3.9, storey=3.3, bays=(1.5, 3.8, 6.1), size=(1.75, 2.1), lites=(3, 3), paint=INK, crown='#6b4a3a', style='corbel', sill=.62,
             shops=[], doors=[(1.2, GREEN)])
    # Across the front street, going left from the crossing.
    x = 4.0
    building((x, west), 180, 8.8, 12, brick='brick-ox', floors=2, ground=4.1, storey=3.4, bays=(1.0, 2.7, 4.4, 6.1, 7.8), size=(1.0, 1.95), paint=IVORY, crown=CREAM,
             shops=[dict(u0=.4, u1=4.15, kind=4, paint='#7c2d22', accent='#94402f', sign=2, door=.5), dict(u0=4.65, u1=8.4, kind=6, paint=SAGE, accent='#a3b092', sign=3, door=.28, awning=('#c96f5a', CREAM))])
    x -= 8.8
    building((x, west), 180, 6.6, 12, brick='brick-white', floors=1, ground=4.1, storey=3.4, top=1.0, bays=(1.2, 3.3, 5.4), size=(1.2, 1.9), paint=TEAL, crown='#e4d8c0', style='corbel',
             shops=[dict(u0=.4, u1=6.2, kind=3, paint=TEAL, accent='#3b7b7e', sign=4, door=.62, awning=('#b8432f', CREAM))])
    x -= 6.6
    building((x, west), 180, 11.4, 14, brick='brick-buff', floors=3, ground=4.3, storey=3.5, top=1.3, bays=(1.7, 4.4, 7.1, 9.8), size=(2.0, 2.3), lites=(4, 3), paint=INK, crown=STONE, style='stone', sill=.62, piers=(.2, 3.05, 5.75, 8.45, 11.2),
             shops=[dict(u0=3.35, u1=8.15, kind=5, paint=INK, accent='#3a3734', sign=5, door=.5)], doors=[(1.7, NAVY)])
    x -= 11.4
    building((x, west), 180, 7.2, 12, brick='brick-brown', floors=1, ground=4.0, storey=3.3, bays=(1.3, 3.6, 5.9), size=(1.1, 1.8), paint=CREAM, crown=OXBLOOD, weight=.4,
             shops=[dict(u0=.4, u1=6.8, kind=1, paint=OXBLOOD, accent='#85382b', sign=None, door=.5)])
    x -= 7.2
    building((x, west), 180, 12, 12, brick='brick-red', floors=2, ground=4.0, storey=3.3, bays=(1.5, 3.75, 6.0, 8.25, 10.5), size=(1.1, 1.8), paint=IVORY, crown=GREEN, weight=.3,
             shops=[dict(u0=.6, u1=11.4, kind=4, paint=GREEN, sign=None, door=.5)])
    # The far corner and what's behind it stay low, so the sun can get over them to the café's side of the road.
    building((south + 11.6, west), 180, 11.6, 9.6, brick='brick-buff', floors=1, ground=3.5, storey=2.32, top=.30, bays=(1.4, 3.6, 5.8, 8.0, 10.2), size=(1.0, 1.4), sill=.50, paint=OXBLOOD, crown=OXBLOOD, style='cap', band=False,
             shops=[dict(u0=5.9, u1=11.1, kind=7, paint='#a63a26', accent='#c4553a', sign=6, door=.35), dict(u0=.5, u1=5.4, kind=1, paint=NAVY, sign=7, door=.6)],
             corner=dict(bays=(1.4, 3.6, 5.8, 8.0), shops=[dict(u0=.5, u1=4.6, kind=7, paint='#a63a26', accent='#c4553a', sign=None, door=.95)], doors=[(6.9, OXBLOOD)]))
    building((south + 25, west), 180, 13.4, 11, brick='brick-ox', floors=1, ground=4.0, storey=3.3, bays=(1.5, 4.1, 6.7, 9.3, 11.9), size=(1.2, 1.9), paint=CREAM, crown=CREAM, weight=.3,
             shops=[dict(u0=.6, u1=12.8, kind=3, paint=GREEN, sign=None, door=.5)])
    building((south, west - 10), -90, 13, 11, brick='brick-red', floors=1, ground=4.0, storey=3.3, bays=(1.5, 4.0, 6.5, 9.0, 11.5), size=(1.2, 1.9), paint=IVORY, crown=STONE, style='corbel', weight=.3,
             shops=[], doors=[(6.5, GREEN)])


# --- Street furniture --------------------------------------------------------------------

def lamp_post(x, y):
    iron = '#20302a'
    with group() as g:
        turned([(0, 0), (.17, 0), (.17, .10), (.13, .14), (.12, .55), (.085, .62), (.06, .75), (.045, 2.9), (.07, 2.94), (.07, 3.0), (.04, 3.04), (.05, 3.24), (.11, 3.30), (.11, 3.34), (0, 3.34)], iron, sides=12)
        lathe('globe', [(.09, 3.34), (.15, 3.46), (.175, 3.60), (.16, 3.74), (.11, 3.84)], 'lantern-glass', segments=14, smooth=90)
        turned([(.12, 3.83), (.17, 3.85), (.10, 3.95), (.035, 4.02), (.02, 4.12), (0, 4.14)], iron, sides=12)
    g.place((x, y, WALK))


def signal(x, y, turn):
    """Traffic lights. The page takes them through their colours."""
    with group() as g:
        turned([(0, 0), (.14, 0), (.14, .22), (.07, .30), (.055, 3.5), (0, 3.52)], '#3c4a44', sides=10)
        for face in (0, 90):
            with group() as head:
                trim((-.15, -.34, 2.55), (.15, -.12, 3.42), '#c79a2a')
                for i, name in enumerate(('green', 'amber', 'red')):
                    lathe('light', [(0, -.010), (.07, -.006), (.10, 0)], f'signal-{name}-{face}', at=(0, -.345, 2.69 + i * .28), axis='y', segments=14)
                    turned([(.105, 0), (.125, 0), (.125, .11), (.118, .11), (.118, .01), (.105, .01)], '#23211f', at=(0, -.34, 2.69 + i * .28), sides=12, axis='y')
            head.place((0, 0, 0), face)
    g.place((x, y, WALK), turn)


def hydrant(x, y):
    turned([(0, 0), (.15, 0), (.15, .04), (.10, .06), (.095, .48), (.13, .50), (.13, .54), (.10, .57), (.07, .68), (.03, .72), (.03, .77), (0, .77)], '#b5301c', at=(x, y, WALK), sides=14)
    for dx, dy in ((1, 0), (-1, 0), (0, 1)):
        turned([(0, .17), (.045, .17), (.045, .09), (.03, .09), (.03, 0)], '#c9b070', at=Matrix.Translation((x, y, WALK + .38)) @ Matrix.Rotation(math.radians(90), 4, 'Y' if dx else 'X') @ Matrix.Rotation(0 if dx > 0 or dy else math.pi, 4, 'X'), sides=8)


def bench(x, y, turn):
    with group() as g:
        for i in range(4):
            trim((-.8, -.25 + i * .12, .43), (.8, -.15 + i * .12, .465), '#8a5a33')
        for i in range(3):
            trim((-.8, .245 + i * .03, .56 + i * .13), (.8, .275 + i * .03, .66 + i * .13), '#8a5a33')
        for x_ in (-.72, .72):
            pipe([(x_, -.22, 0), (x_, -.24, .42), (x_, .22, .42), (x_, .34, .95)], .018, INK, 6)
            pipe([(x_, .20, .42), (x_, .28, 0)], .018, INK, 6)
    g.place((x, y, WALK), turn)


def bin_(x, y):
    turned([(0, 0), (.24, 0), (.26, .06), (.28, .80), (.30, .84), (.24, .90), (.14, .92), (.14, .86), (0, .86)], '#2c3f38', at=(x, y, WALK), sides=16)


def postbox(x, y, turn):
    with group() as g:
        trim((-.25, -.25, .22), (.25, .25, 1.02), '#24406e', bevel=.02)
        tint(lathe('lid', [(0, -.25), (.25, -.25), (.25, .25), (0, .25)], 'paint', at=Matrix.Translation((0, 0, 1.02)) @ Matrix.Rotation(math.radians(90), 4, 'Y'), segments=20), '#24406e')
        for a in (-.2, .2):
            for b in (-.2, .2):
                trim((a - .025, b - .025, 0), (a + .025, b + .025, .22), '#1b3056')
        trim((-.17, -.262, 1.0), (.17, -.25, 1.07), '#d8d2c4')
    g.place((x, y, WALK), turn)


def grate(x, y):
    """A square of iron round the foot of each street tree."""
    trim((x - .62, y - .62, WALK), (x + .62, y + .62, WALK + .012), '#2c2722', 'iron-paint')
    trim((x - .50, y - .50, WALK + .012), (x + .50, y + .50, WALK + .02), '#4a3524')


def bicycle(at, turn, color, lean=4):
    with group() as g:
        r = .335
        for x in (-.51, .51):
            ring = [(r + .017 * math.cos(2 * math.pi * i / 5), .017 * math.sin(2 * math.pi * i / 5)) for i in range(6)]
            tint(lathe('tyre', ring, 'paint', at=(x, 0, r), axis='y', segments=26, smooth=80), '#1b1a19')
            tint(lathe('rim', [(r - .016, -.008), (r - .034, -.006), (r - .034, .006), (r - .016, .008)], 'paint', at=(x, 0, r), axis='y', segments=26, smooth=80), '#a9a49a')
            for k in range(9):
                a = 2 * math.pi * k / 9
                pipe([(x, 0, r), (x + (r - .03) * math.cos(a), 0, r + (r - .03) * math.sin(a))], .0022, '#a9a49a', 3)
        crank, seat, head, rear, front = (-.07, 0, .28), (-.22, 0, .80), (.34, 0, .84), (-.51, 0, r), (.51, 0, r)
        low = (.37, 0, .70)
        for a, b, thick in ((crank, seat, .016), (seat, head, .015), (crank, low, .018), (low, head, .020), (crank, rear, .010), (rear, (-.20, 0, .76), .008), (low, front, .012)):
            pipe([a, b], thick, color, 7)
        pipe([(-.22, 0, .80), (-.255, 0, .93)], .012, '#a9a49a', 6)
        trim((-.39, -.055, .925), (-.14, .055, .965), '#5e331c', bevel=.02)
        pipe([(.34, 0, .84), (.335, 0, .95), (.40, 0, .97)], .012, '#a9a49a', 6)
        pipe([(.33, -.26, .985), (.40, -.18, .975), (.40, .18, .975), (.33, .26, .985)], .012, '#7c4825', 6, 3)
        turned([(0, -.012), (.085, -.010), (.09, 0), (.085, .010), (0, .012)], '#a9a49a', at=(crank[0], -.03, crank[2]), sides=16, axis='y')
    move(g.parts, Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(lean), 4, 'X'))


def rack(x, y, turn=0):
    with group() as g:
        pipe([(-.38, 0, 0), (-.38, 0, .62), (-.26, 0, .84), (.26, 0, .84), (.38, 0, .62), (.38, 0, 0)], .024, '#33413b', 8, 4)
    g.place((x, y, WALK), turn)


def tub(x, y, r=.30, h=.46):
    turned([(0, 0), (r * .78, 0), (r * .98, h - .05), (r * 1.05, h - .05), (r * 1.05, h), (r * .92, h), (r * .90, h - .05), (0, h - .05)], '#4c4a46', at=(x, y, WALK), sides=18)
    with_leaves(x, y, h + WALK - .05, r)


def with_leaves(x, y, z, r):
    """Box or spruce: green in every season, and it holds the snow nicely."""
    bm = bmesh.new()
    col = bm.loops.layers.float_color.new('Col')
    for i in range(210):
        a, b = die.uniform(0, math.tau), math.acos(die.uniform(-.25, 1))
        out = Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b)))
        foot = Vector((x, y, z + r * .75)) + out * r * die.uniform(.55, .95)
        side = out.cross(Vector((die.uniform(-1, 1), die.uniform(-1, 1), die.uniform(-1, 1)))).normalized() * .035
        tip = foot + (out + Vector((0, 0, .35))).normalized() * .15
        face = bm.faces.new([bm.verts.new(p) for p in (foot - side, foot + side, tip)])
        for loop in face.loops:
            loop[col] = (die.random() * .7, .55 + .45 * max(0, out.z), .2, 1)
    finish(bm, 'tub-green', 'spruce', '', normals=False, smooth=0)['evergreen'] = True


def railing():
    """The end of the road: a low wall, an iron rail and a long drop to the river."""
    x0, x1, y = RIGHT + .26, SIDE[2] + .2, RIVER
    box('parapet', (x0, y - .02, -1.2), (x1, y + .32, .42), 'kerbstone', 'block', bevel=.012, segments=1, weight=.6)
    for h in (.62, 1.0):
        pipe([(x0, y + .15, h), (x1, y + .15, h)], .022, '#20302a', 6)
    n = 38
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        if i % 6 == 0:
            trim((x - .045, y + .105, .42), (x + .045, y + .195, 1.08), '#20302a')
        else:
            pipe([(x, y + .15, .42), (x, y + .15, 1.0)], .009, '#20302a', 4)


# --- Parked cars -------------------------------------------------------------------------

def shell(name, stations, mat, color=None, close=True, smooth=40, fine=1):
    """Skins a row of cross-sections, each a list of (y, z) from the sill over to the far sill."""
    bm = bmesh.new()
    if fine > 1:
        rails = [smooth_path([(x, *ring[i]) for x, ring in stations], fine) for i in range(len(stations[0][1]))]
        rows = [[bm.verts.new(rail[k]) for rail in rails] for k in range(len(rails[0]))]
    else:
        rows = [[bm.verts.new((x, y, z)) for y, z in ring] for x, ring in stations]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a) - 1):
            bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    if close:
        bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
    made = finish(bm, name, mat, '', smooth=smooth)
    return tint(made, color) if color else made


CARS = {
    # hood height, belt height, roof height, and where each begins along the car.
    'hatch': dict(long=4.05, wide=.86, nose=.70, hood=.90, belt=.98, roof=1.47, cowl=1.12, screen=1.78, rear=3.42, tail=3.98, boot=.99),
    'saloon': dict(long=4.55, wide=.88, nose=.66, hood=.88, belt=.96, roof=1.42, cowl=1.28, screen=2.02, rear=3.22, tail=3.95, boot=1.00),
    'wagon': dict(long=4.60, wide=.92, nose=.80, hood=1.04, belt=1.12, roof=1.70, cowl=1.16, screen=1.80, rear=4.08, tail=4.54, boot=1.14),
    'van': dict(long=5.05, wide=.98, nose=.96, hood=1.16, belt=1.28, roof=2.18, cowl=.74, screen=1.42, rear=4.92, tail=5.02, boot=1.30),
}


def car(at, turn, kind, color):
    c = CARS[kind]
    L, W = c['long'], c['wide']
    with group() as g:
        # The body, from the bumper back. Each section is mirrored left to right.
        def ring(x, half, low, belt, top, crown):
            side = [(half * .93, low), (half * .99, low + .12), (half, low + (belt - low) * .38), (half, low + (belt - low) * .62), (half * .985, belt - .10), (half * .955, belt - .02), (half * .90, belt + .02), (half * .55, top)]
            return x, side + [(0, top + crown)] + [(-y, z) for y, z in side[::-1]]
        lo, nose, hood, belt, boot = .24, c['nose'], c['hood'], c['belt'], c['boot']
        body = [
            ring(0, W * .74, lo + .12, nose - .14, nose - .12, .01), ring(.05, W * .86, lo + .03, nose - .06, nose - .03, .02), ring(.24, W * .965, lo, nose + .02, nose + .08, .03),
            ring(.62, W, lo - .02, hood - .08, hood - .02, .03), ring(c['cowl'], W, lo - .02, belt - .02, hood + .06, .03), ring(L * .5, W * 1.01, lo - .02, belt, belt + .02, .02),
            ring(L * .75, W, lo - .02, belt + .01, belt + .03, .02), ring(L - .34, W * .985, lo, boot - .04, boot, .02), ring(L - .08, W * .92, lo + .05, boot - .10, boot - .06, .02), ring(L, W * .84, lo + .14, boot - .16, boot - .13, .01),
        ]
        shell('body', body, 'car-paint', color, fine=3)
        # Door shuts and handles, on the side that faces the café.
        for x in ((c['cowl'] + .12, c['screen'] + .92) if kind == 'van' else (c['cowl'] + .12, c['screen'] + .62, c['screen'] + 1.42)):
            trim((x - .007, W * .985, lo + .10), (x + .007, W * 1.012, belt - .03), INK)
        for x in ((c['screen'] + .70,) if kind == 'van' else (c['screen'] + .40, c['screen'] + 1.20)):
            trim((x, W * .985, belt - .19), (x + .15, W * 1.03, belt - .155), color, 'car-paint')
        trim((c['cowl'] - .1, W * .98, lo + .02), (L - 1.25, W * 1.015, lo + .09), INK)
        # The glasshouse, with its roof and pillars back in body colour.
        def frame(x0, x1, half, z, r=.10):
            return [(x0, -half + r), (x0 + r, -half), (x1 - r, -half), (x1, -half + r), (x1, half - r), (x1 - r, half), (x0 + r, half), (x0, half - r)]
        low, high = frame(c['cowl'], c['tail'] - .02, W * .90, belt), frame(c['screen'], c['rear'], W * .70, c['roof'])
        bm = bmesh.new()
        bottom = [bm.verts.new((x, y, belt - .01)) for x, y in low]
        top = [bm.verts.new((x, y, c['roof'] - .05)) for x, y in high]
        for i in range(8):
            j = (i + 1) % 8
            bm.faces.new((bottom[i], bottom[j], top[j], top[i]))
        finish(bm, 'car-glass', 'car-glass', '', smooth=25)
        bm = bmesh.new()
        cx, eave = (c['screen'] + c['rear']) / 2, [bm.verts.new((x, y, c['roof'] - .055)) for x, y in high]
        lip = [bm.verts.new((cx + (x - cx) * .985, y * .97, c['roof'] - .005)) for x, y in high]
        crown = [bm.verts.new((cx + (x - cx) * .80, y * .72, c['roof'] + .03)) for x, y in high]
        for a, b in ((eave, lip), (lip, crown)):
            for i in range(8):
                j = (i + 1) % 8
                bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(crown)
        tint(finish(bm, 'roof', 'car-paint', '', smooth=50), color)
        up = c['roof'] - .05
        def at_height(i, j, t, k):
            """A point on the glass between frame corners i and j: t across, k up."""
            a, b = Vector((*low[i], belt)).lerp(Vector((*low[j], belt)), t), Vector((*high[i], up)).lerp(Vector((*high[j], up)), t)
            return a.lerp(b, k)
        for i in (0, 1, 2, 3, 4, 5, 6, 7):
            if i in (0, 7, 1, 6):
                thick = .022
            else:
                thick = .05 if kind != 'saloon' else .035
            pipe([at_height(i, i, 0, 0), at_height(i, i, 0, 1)], thick, color, 5, mat='car-paint')
        for side in ((1, 2), (6, 5)):
            for t in ((.44,) if kind != 'wagon' else (.36, .74)):
                pipe([at_height(*side, t, 0), at_height(*side, t, 1)], .034, INK, 4)
        if kind == 'van':
            # Panelled in behind the driver.
            for s in (-1, 1):
                trim((c['screen'] + .75, min(s * W * .69, s * W * .895), belt), (c['rear'] - .12, max(s * W * .69, s * W * .895), up + .01), color, 'car-paint')
        # Wheels in dark arches.
        r = .33 if kind in ('wagon', 'van') else .30
        for x in (.80, L - .86):
            for s in (-1, 1):
                m = Matrix.Translation((x, s * (W + .004), r)) @ Matrix.Rotation(0 if s < 0 else math.pi, 4, 'Z')
                turned([(r * .64, -.012), (r * .94, -.022), (r, .0), (r, .10)], '#191817', at=m, sides=16, axis='y')
                if s < 0:
                    continue  # Nobody can see the kerb side from here.
                turned([(0, .012), (r + .07, .012), (r + .07, -.004), (r + .05, -.004)], '#121110', at=m, sides=16, axis='y')
                turned([(0, -.020), (.05, -.010), (r * .55, -.004), (r * .65, -.016)], '#dcdad4', at=m, sides=16, axis='y')
                for k in range(5):
                    a = math.tau * k / 5 + .3
                    pipe([m @ Vector((.05 * math.cos(a), -.014, .05 * math.sin(a))), m @ Vector((r * .60 * math.cos(a), -.014, r * .60 * math.sin(a)))], .022, '#8c8b88', 4)
        # Lights, plates, bumpers, mirrors.
        for s in (-1, 1):
            y0, y1 = sorted((s * W * .52, s * W * .86))
            trim((.035, y0, nose - .13), (.20, y1, nose - .01), '#dfe2e0', 'car-glass', bevel=.02)
            trim((L - .13, y0, boot - .27), (L - .015, y1, boot - .15), '#8e1510', bevel=.015)
            trim((c['cowl'] + .28, min(s * W, s * (W + .17)), belt + .03), (c['cowl'] + .40, max(s * W, s * (W + .17)), belt + .15), color, 'car-paint', bevel=.02)
        trim((-.02, -W * .72, lo + .10), (.10, W * .72, lo + .22), INK, bevel=.02)
        trim((L - .10, -W * .72, lo + .14), (L + .02, W * .72, lo + .26), INK, bevel=.02)
        trim((.01, -W * .40, nose - .14), (.05, W * .40, nose - .04), INK)
        trim((L - .02, -.16, boot - .42), (L + .004, .16, boot - .32), '#dcd8cc')
        trim((.5, -W * .9, .16), (L - .5, W * .9, .26), '#121110')
    # Placed by the middle of the car, nose along +x before turning.
    move(g.parts, Matrix.Translation((*at, ROAD)) @ Matrix.Rotation(math.radians(turn + 180), 4, 'Z') @ Matrix.Translation((-L / 2, 0, 0)))


def traffic():
    far, side = -(FRONT[1] - 1.05), SIDE[1] - 1.05
    # The side street, facing the crossing and away from it.
    car((side, 3.2), -90, 'hatch', '#b4472c'); car((side, 8.7), -90, 'wagon', '#35505a')
    # Over the road, nose to tail, with a gap across from the door.
    for x, kind, color in ((.6, 'saloon', '#c9c4b4'), (-7.3, 'van', '#e6e0d0'), (-13.2, 'hatch', '#c08a2a'), (-19.2, 'wagon', '#6a7f86'), (-25.6, 'saloon', '#7a2a22'), (-33, 'hatch', '#3b4a40')):
        car((x, far), 180, kind, color)
    for x, kind, color in ((25, 'wagon', '#8f9a94'), (31.5, 'hatch', '#2f4a6d'), (39, 'saloon', '#c9c4b4')):
        car((x, far), 180, kind, color)
    for y, kind, color in ((-21.5, 'saloon', '#4b5a66'), (-28, 'hatch', '#d7d2c4')):
        car((side, y), -90, kind, color)


# --- The ground it all stands on -----------------------------------------------------------

def ground():
    n0, n1, nf = FRONT
    e0, e1, ef = SIDE
    # Pavements carry on from the one outside the door: same slabs, same joints.
    for x, y, w in (((4, e0), (-KERB, -.2), .9), ((RIGHT + .26, e0), (-.2, RIVER), 1.0), ((WEST, -9), (-KERB, -.2), .3),
                    ((e1, ef + .7), (-n0 + .15, RIVER), .8), ((WEST, e0), (-nf - .7, -n1), .5), ((e1, EAST), (-nf - .7, -n1), .4), ((e1, ef + .7), (NORTH, -nf - .7), .3),
                    ((ef + .7, EAST), (-KERB, -1.4), .2)):
        plane('walk', x, y, WALK, 'pavement', 'block', scale=2.2, weight=w)
    # The side street's own western pavement beyond the crossing is out of sight from here.
    plane('road', (WEST, EAST), (-n1, -n0), ROAD, 'asphalt', 'block', scale=3, weight=.42)
    plane('road', (e0, e1), (-n0, RIVER), ROAD, 'asphalt', 'block', scale=3, weight=.62)
    plane('road', (e0, e1), (NORTH, -n1), ROAD, 'asphalt', 'block', scale=3, weight=.25)
    k, low = .15, -.4
    for lo, hi in (((WEST, -n0), (e0, -KERB)), ((e0 - k, -KERB), (e0, RIVER)), ((e1, -KERB), (e1 + k, RIVER)), ((e1, -n0), (EAST, -KERB)),
                   ((WEST, -n1 - k), (e0, -n1)), ((e1, -n1 - k), (EAST, -n1)), ((e0 - k, NORTH), (e0, -n1)), ((e1, NORTH), (e1 + k, -n1))):
        box('kerb', (*lo, low), (*hi, WALK + .004), 'kerbstone', 'block', bevel=0, weight=.35)


def beyond():
    """Rooftops and trees to close off the ends of the streets."""
    from street import clump, tower
    brick, tan, grey, cream, brown = (.62, .38, .28), (.74, .60, .44), (.55, .58, .62), (.82, .74, .62), (.50, .35, .26)
    for x, y, w, d, h, tone in ((-58, -22, 16, 18, 13, brown), (-60, -4, 16, 16, 17, tan), (-74, -12, 14, 26, 22, brick), (76, -24, 16, 16, 15, brick), (78, -4, 18, 18, 19, tan), (92, -12, 14, 24, 26, grey),
                                 (-22, -46, 20, 14, 19, tan), (-2, -52, 16, 14, 16, brick), (36, -44, 16, 14, 17, brown), (54, -40, 18, 14, 14, cream), (-40, -44, 18, 14, 15, brown),
                                 (4, -96, 16, 12, 15, brick), (26, -98, 18, 12, 18, tan), (44, 6, 16, 18, 15, brown), (-12, -78, 22, 14, 27, grey)):
        tower('far-block', x, y, (w, d), -.3, h * .72, tone, 0, die.uniform(.12, .3), .55)
    # A steeple at the top of the side street. Northeast is full of them.
    sx, sy = 11.6, -112
    tower('steeple', sx, sy, (6, 6), -.3, 22, cream, 0, 0, .3)
    lathe('spire', [(4.1, 21.6), (3.4, 24), (1.2, 33), (0, 40)], 'spire', at=(sx, sy, 0), segments=8, smooth=0)
    # Leaves at the end of every street, which is what you mostly see in this town.
    for x0, x1, y0, y1, n in ((60, 74, -18, 0, 20), (-60, -47, -19, -1, 20), (-2, 24, -78, -60, 22), (-30, 0, -44, -31, 14), (30, 56, -46, -30, 14)):
        for _ in range(n):
            r = die.uniform(2.6, 4.6)
            clump((die.uniform(x0, x1), die.uniform(y0, y1), r * .55 + die.uniform(1.2, 3.4)), r, die.random(), 2, die)
    plane('lots', (WEST - 60, EAST + 70), (NORTH - 90, 0), -.42, 'asphalt', '', scale=99)


# Trees grow in the page, so the seasons can have them. Keep these in step with `streetTrees`.
TREES = [(6.2, -1.6), (6.2, 7.0), (16.35, 5.9), (16.35, 12.0), (-6.0, -14.2), (-17.6, -14.2), (-10.6, -3.75), (22.8, -14.2), (16.35, -20)]


def neighbourhood():
    start = len(PARTS)
    ground()
    terrace()
    railing()
    beyond()
    for x, y in STREET_LAMPS:
        lamp_post(x, y)
    for x, y in TREES:
        grate(x, y)
    signal(6.55, -13.85, 180); signal(15.85, -13.85, 180); signal(15.85, -3.8, 0)
    traffic()
    bpy.context.scene['spills'] = json.dumps(SPILLS)
    # Things within reach of the window seat.
    for y, turn in ((3.35, 0), (4.35, 0)):
        rack(6.35, y, turn)
    bicycle((6.33, 3.47, WALK), 4, '#cf4a12', 3); bicycle((6.40, 4.22, WALK), 183, '#2f7f78', 3)
    hydrant(6.55, .1)
    bench(5.3, 11.3, 0)
    bin_(6.4, 8.3)
    postbox(16.0, -1.3, 90)
    # And over the road.
    for x, y in ((17.75, 1.7), (17.75, 6.75), (17.75, 12.2), (3.3, -15.8), (-.35, -15.8), (-5.2, -15.8), (-10.9, -15.8)):
        tub(x, y)
    bench(-2.6, -15.7, 180); bin_(-9.4, -14.0); hydrant(1.6, -13.9)
    bicycle((16.6, 2.4, WALK), 88, '#1f4a3c', 3)
    for part in PARTS[start:]:
        # What's near the glass is kept apart, so it can be stored more finely.
        x, y, _ = part.matrix_world @ (sum((Vector(c) for c in part.bound_box), Vector()) / 8)
        part['block'] = 'near' if x < SIDE[0] and -KERB < y < RIVER and not part['atlas'] else 'block'
        if not part['atlas']:
            split(part)


def split(part):
    """One vertex can only hold one light, so a corner that turns needs one per side."""
    bm = bmesh.new()
    bm.from_mesh(part.data)
    bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(35)])
    bm.to_mesh(part.data)
    bm.free()
