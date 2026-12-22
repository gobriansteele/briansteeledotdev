"""Out of doors: the shopfront you arrive at, and Minneapolis out the back."""
import math
import random

import bmesh
from mathutils import Matrix, Vector

from kit import anchor, box, box_uv, card, finish, group, lathe, material, rng, tube, wall
from room import BACK, DOOR, LEFT, RIGHT, SHOP_WINDOWS, TRANSOM, WALL_LAMPS, leaf_matrix, foliage, plane, window

FACE = -.2


def shopfront():
    paint, a = 'shopfront', 'street'
    x0, x1 = LEFT - .1, RIGHT + .1
    wall('front-skin', 'y', FACE - .001, (x0, x1), (0, 2.78), [DOOR, TRANSOM, *SHOP_WINDOWS], -.03, None, paint, 'street', outer_atlas='street', outer_weight=1.3)
    # Fascia, cornice and pilasters.
    box('fascia', (x0, FACE - .10, 2.78), (x1, FACE, 3.26), paint, a, bevel=.004, weight=1.6)
    box('fascia-panel', (LEFT + .25, FACE - .115, 2.84), (RIGHT - .25, FACE - .10, 3.20), paint, a, bevel=.006, weight=1.6)
    box('cornice', (x0 - .05, FACE - .24, 3.30), (x1 + .05, FACE, 3.37), paint, a, bevel=.012, segments=3)
    box('cornice-low', (x0 - .02, FACE - .16, 3.25), (x1 + .02, FACE, 3.30), paint, a, bevel=.008)
    box('architrave', (x0, FACE - .13, 2.73), (x1, FACE, 2.79), paint, a, bevel=.008)
    for x in (x0 + .11, -1.44, -.06, x1 - .11):
        box('pilaster', (x - .085, FACE - .085, .16), (x + .085, FACE, 2.73), paint, a, bevel=.008, weight=1.2)
        box('pilaster-inset', (x - .045, FACE - .096, .40), (x + .045, FACE - .085, 2.55), paint, a, bevel=.005)
        box('plinth', (x - .105, FACE - .11, 0), (x + .105, FACE, .17), paint, a, bevel=.008)
        box('capital', (x - .10, FACE - .105, 2.62), (x + .10, FACE, 2.70), paint, a, bevel=.01)
    for i, (u0, u1, z0, z1) in enumerate(SHOP_WINDOWS):
        window(f'shop{i}', 'y', FACE, (u0, u1, z0, z1), .05, 3 if i else 2, 1, mat='shopfront', atlas='street', bar=.034, frame=.06)
        box('shop-sill', (u0 - .06, FACE - .12, z0 - .05), (u1 + .06, FACE + .02, z0), paint, a, bevel=.008)
        n = 3 if i else 2
        for k in range(n):
            a0, a1 = u0 + (u1 - u0) * k / n + .04, u0 + (u1 - u0) * (k + 1) / n - .04
            box('riser', (a0, FACE - .05, .16), (a1, FACE - .03, .52), paint, a, bevel=.012, segments=3)
    window('transom', 'y', FACE, TRANSOM, .05, 2, 1, mat='shopfront', atlas='street', frame=.04)
    box('threshold', (DOOR[0], FACE - .16, -.02), (DOOR[1], .02, .012), 'stone', a, bevel=.004)
    door()
    card('sign', [(-3.0, FACE - .1165, 2.86), (2.0, FACE - .1165, 2.86), (2.0, FACE - .1165, 3.18), (-3.0, FACE - .1165, 3.18)], 'sign', '', node=True)
    card('window-letters', [(.36, FACE + .046, 1.18), (2.31, FACE + .046, 1.18), (2.31, FACE + .046, 2.28), (.36, FACE + .046, 2.28)], 'window-letters', '', node=True)
    for x, y, z in WALL_LAMPS:
        lantern((x, y, z))
    # The rest of the building.
    wall('upper', 'y', FACE - .001, (LEFT - 3.5, RIGHT + .28), (3.37, 6.6), [(-3.0, -1.9, 4.1, 5.9), (-.55, .55, 4.1, 5.9), (1.6, 2.7, 4.1, 5.9)], -.02, None, 'brick', 'street', outer_atlas='street', outer_weight=.35, scale=1.5)
    for u0, u1 in ((-3.0, -1.9), (-.55, .55), (1.6, 2.7)):
        card('upper-pane', [(u0, FACE + .06, 4.1), (u1, FACE + .06, 4.1), (u1, FACE + .06, 5.9), (u0, FACE + .06, 5.9)], 'upper-pane', '')
        box('upper-sill', (u0 - .1, FACE - .1, 4.02), (u1 + .1, FACE + .06, 4.1), 'stone', a, weight=.5)
        box('upper-lintel', (u0 - .1, FACE - .04, 5.9), (u1 + .1, FACE + .06, 6.12), 'stone', a, weight=.5)
        window('upper-sash', 'y', FACE, (u0, u1, 4.1, 5.9), .04, 1, 2, mat='cream', atlas='street', glass=False)
    for u0, u1 in ((LEFT - 3.5, x0),):
        wall('neighbour', 'y', FACE - .001, (u0, u1), (0, 3.37), [], -.02, None, 'brick', 'street', outer_atlas='street', outer_weight=.4, scale=1.5)
    plane('pavement', (-9, 8), (-9, FACE), -.02, 'pavement', 'street', scale=2.2, weight=.8)
    for x, w in ((-2.53, 1.62), (1.33, 2.1)):
        planter(x, w)
        boughs(x, w)
    garland()
    pumpkins()
    a_board((.72, -1.22, -.02), 14)


def door():
    """Hinged on the left as you arrive; swings into the room."""
    from machine import join
    u0, u1, _, z1 = DOOR
    jamb = .045
    for a, b in ((u0, u0 + jamb), (u1 - jamb, u1)):
        box('jamb', (a, FACE, 0), (b, 0, z1), 'oak', 'street', bevel=.004)
    box('jamb-head', (u0, FACE, z1 - jamb), (u1, 0, z1), 'oak', 'street', bevel=.004)
    w, h, t = u1 - u0 - 2 * jamb - .008, z1 - jamb - .016, .046
    s = .105
    with group() as leaf:
        for lo, hi in (((0, 0), (s, h)), ((w - s, 0), (w, h)), ((s, h - s), (w - s, h)), ((s, 0), (w - s, .30)), ((s, .62), (w - s, .70))):
            box('door-rail', (lo[0], -t / 2, lo[1]), (hi[0], t / 2, hi[1]), 'door-oak', '', bevel=.005, scale=1.0)
        box('door-panel', (s, -.012, .30), (w - s, .012, .62), 'door-oak', '', bevel=.004, scale=1.0, grain='x')
        box('door-field', (s + .05, -.020, .35), (w - s - .05, .020, .57), 'door-oak', '', bevel=.008, scale=1.0, grain='x')
        box('kickplate', (.03, -t / 2 - .002, .03), (w - .03, -t / 2, .20), 'brass', '', bevel=0)
        for sy in (-1, 1):
            y = sy * (t / 2)
            tube('pull', [(w - s / 2, y, .92), (w - s / 2, y + sy * .055, .94), (w - s / 2, y + sy * .055, 1.24), (w - s / 2, y, 1.26)], .0105, 'brass', steps=5, segments=14)
            for z in (.92, 1.26):
                lathe('pull-rose', [(0, 0), (.02, 0), (.019, .004), (0, .005)], 'brass', at=Matrix.Translation((w - s / 2, y, z)) @ Matrix.Rotation(math.radians(0 if sy < 0 else 180), 4, 'Z'), axis='y', segments=24)
    pivot = Matrix.Translation((u0 + jamb + .004, FACE + .085, .010))
    join(leaf.parts, 'door', pivot)
    glass = card('door-glass', [(s, 0, .70), (w - s, 0, .70), (w - s, 0, h - s), (s, 0, h - s)], 'window', '', at=pivot, node=True)
    glass.name = 'door-glass'
    letters = card('door-letters', [(s, -.004, .70), (w - s, -.004, .70), (w - s, -.004, h - s), (s, -.004, h - s)], 'door-letters', '', at=pivot, node=True)
    letters.name = 'door-letters'
    # The bell on its spring.
    bx, bz = u0 + .62, z1 - .10
    tube('bell-spring', [(bx - .10, .015, bz + .05), (bx - .06, .055, bz + .075), (bx, .075, bz + .055), (bx, .078, bz + .030)], .0022, 'brass', steps=8, segments=6)
    bell = lathe('bell', [(0, 0), (.006, -.002), (.013, -.010), (.017, -.026), (.026, -.040), (.0245, -.040), (.015, -.026), (.011, -.011), (0, -.005)], 'brass',
                 at=(bx, .078, bz + .030), segments=36, node=True)
    bell.name = 'bell'


def lantern(at):
    with group() as g:
        lathe('sconce-plate', [(0, .012), (.045, .012), (.05, .006), (.05, 0)], 'brass', at=(0, .07, 0), axis='y', segments=28)
        tube('sconce-arm', [(0, .06, 0), (0, .02, .055), (0, -.045, .065), (0, -.075, .02)], .007, 'brass', steps=6, segments=10)
        lathe('sconce-shade', [(.012, .03), (.025, .024), (.05, .0), (.082, -.032), (.079, -.032), (.047, .0), (.022, .021), (.012, .026)], 'shopfront', '', at=(0, -.075, 0), segments=36)
        lathe('bulb', [(0, -.055), (.017, -.050), (.024, -.036), (.022, -.020), (.012, 0), (0, 0)], 'bulb', at=(0, -.075, 0), segments=20)
    g.place(at)


def planter(x, w):
    y, h = FACE - .30, .34
    box('planter', (x - w / 2, y - .13, -.02), (x + w / 2, y + .13, h), 'planter', 'street', bevel=.008, weight=.9)
    box('planter-soil', (x - w / 2 + .02, y - .11, h - .02), (x + w / 2 - .02, y + .11, h + .004), 'soil', 'street', bevel=0, weight=.3)
    leaves = []
    for i in range(int(w * 95)):
        px, py = x + rng.uniform(-.47, .47) * w, y + rng.uniform(-.13, .10)
        lift = .03 + .17 * rng.random() * (1.1 - abs(py - y) * 3)
        leaves.append((leaf_matrix((px, py, h + lift), rng.uniform(0, 360) if rng.random() < .4 else rng.uniform(-140, -40), rng.uniform(5, 65), rng.uniform(-25, 25)),
                       rng.uniform(.06, .10), rng.uniform(.026, .042), rng.random() * .8, .45 + 2.6 * lift, .5))
    foliage('planter-green', leaves, 'leaf')
    blooms = []
    for i in range(int(w * 16)):
        px, py = x + rng.uniform(-.46, .46) * w, y + rng.uniform(-.14, .06)
        z = h + rng.uniform(.14, .23)
        for k in range(6):
            blooms.append((leaf_matrix((px, py, z), k * 60 + rng.uniform(-9, 9), rng.uniform(-22, 12), 0), .032, .0145, rng.random(), 1, .7))
    foliage('planter-bloom', blooms, 'petal')


def sprigs(name, stems):
    """Evergreen, as (foot, tip, tint, shade): a stem with needles all the way round."""
    bm = bmesh.new()
    col = bm.loops.layers.float_color.new('Col')
    for foot, tip, tint, shade in stems:
        way = tip - foot
        length = way.length
        way.normalize()
        side = way.orthogonal().normalized()
        over = way.cross(side)
        for i in range(20):
            t, a = .06 + .92 * i / 19, i * 2.4
            out = side * math.cos(a) + over * math.sin(a)
            root = foot.lerp(tip, t)
            end = root + (way * .75 + out).normalized() * length * (.34 - .16 * t)
            across = way.cross(out) * length * .032
            face = bm.faces.new([bm.verts.new(p) for p in (root - across, root + across, end)])
            for loop, tone in zip(face.loops, (.62, .62, 1)):
                loop[col] = (tint, shade * tone, .35, 1)
    finish(bm, name, 'spruce', '', normals=False, smooth=0)


def berry(at, r=.011):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    finish(bm, 'berry', 'berry', '', at=at, smooth=180)


def boughs(x, w):
    """What the planters hold once the flowers are done: spruce, red dogwood and winterberry."""
    y, h, stems = FACE - .30, .34, []
    for i in range(int(w * 62)):
        px, py = x + rng.uniform(-.47, .47) * w, y + rng.uniform(-.10, .10)
        foot = Vector((px, py, h - .01))
        lean = Vector((rng.uniform(-.8, .8), rng.uniform(-1.0, .3) - (py - y) * -2, rng.uniform(.35, 1.1))).normalized()
        stems.append((foot, foot + lean * rng.uniform(.17, .28), rng.random(), rng.uniform(.6, 1)))
    sprigs('planter-spruce', stems)
    for i in range(int(w * 11)):
        px, py = x + rng.uniform(-.42, .42) * w, y + rng.uniform(-.05, .08)
        tall = rng.uniform(.34, .60)
        sway = rng.uniform(-.09, .09)
        tube('dogwood', [(px, py, h), (px + sway * .4, py - .01, h + tall * .5), (px + sway, py - .02, h + tall)], lambda t: .0052 - .0028 * t, 'dogwood', steps=3, segments=6)
        tube('dogwood', [(px + sway * .4, py - .01, h + tall * .5), (px + sway * .4 + rng.choice((-1, 1)) * .05, py - .03, h + tall * .82)], lambda t: .0036 - .0018 * t, 'dogwood', steps=1, segments=5)
    for i in range(int(w * 15)):
        cx, cy, cz = x + rng.uniform(-.45, .45) * w, y - rng.uniform(.02, .13), h + rng.uniform(.07, .19)
        for k in range(3):
            berry((cx + rng.uniform(-.018, .018), cy + rng.uniform(-.01, .01), cz + rng.uniform(-.016, .016)))


def garland():
    """Spruce and small warm lights, swagged along the shopfront for the dark months."""
    hooks = [LEFT + .01, -1.44, -.06, (RIGHT - .06) / 2, RIGHT - .01]
    y, stems = FACE - .155, []
    for a, b in zip(hooks, hooks[1:]):
        steps = int((b - a) * 58)
        def at(t):
            return Vector((a + (b - a) * t, y, 2.77 - .15 * (1 - (2 * t - 1) ** 2)))
        for i in range(steps):
            t = i / steps
            p, ahead = at(t), (at(t + .01) - at(t)).normalized() * rng.choice((-1, 1))
            way = (ahead + Vector((0, rng.uniform(-.9, .1), rng.uniform(-.8, .7)))).normalized()
            stems.append((p, p + way * rng.uniform(.17, .25), rng.random(), rng.uniform(.65, 1)))
            if i % 6 == 2:
                lathe('fairy', [(0, -.010), (.0075, -.004), (.0085, .003), (0, .011)], 'fairy', at=p + Vector((rng.uniform(-.02, .02), -.075, rng.uniform(-.06, .04))), segments=8)
            if i % 13 == 4:
                berry(p + Vector((0, -.08, -.02)), .015)
    sprigs('garland', stems)


def pumpkins():
    top = .34
    for x, dy, r, squash, turn in ((-3.02, -.02, .125, .78, 10), (-2.78, -.05, .085, .9, 70), (-1.98, -.03, .10, .82, 40), (.52, -.04, .095, .8, 20), (2.02, -.02, .13, .76, 50), (1.80, -.06, .08, .95, 0)):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=16, radius=1)
        for v in bm.verts:
            a, flat = math.atan2(v.co.y, v.co.x), math.hypot(v.co.x, v.co.y)
            rib = 1 - .10 * abs(math.cos(a * 5)) ** 5 * flat
            dip = .22 * math.exp(-(flat / .30) ** 2)
            v.co = Vector((v.co.x * rib, v.co.y * rib, (v.co.z - math.copysign(dip, v.co.z)) * squash)) * r
        at = Matrix.Translation((x, FACE - .30 + dy, top + r * squash * .72)) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(6), 4, 'X')
        finish(bm, 'pumpkin', 'pumpkin', '', at=at, smooth=180)
        tube('pumpkin-stem', [(0, 0, r * squash * .72), (.004, 0, r * squash * 1.02), (.022, .004, r * squash * 1.20)], lambda t: r * (.15 - .05 * t), 'pumpkin-stem', at=at, steps=3, segments=8)


def a_board(at, turn):
    with group() as g:
        for sy in (-1, 1):
            lean = Matrix.Rotation(math.radians(sy * 11), 4, 'X')
            m = Matrix.Translation((0, sy * .175, 0)) @ lean
            for lo, hi in (((-.27, 0), (-.235, .92)), ((.235, 0), (.27, .92)), ((-.235, .13), (.235, .165)), ((-.235, .885), (.235, .92))):
                box('a-frame', (lo[0], -.012, lo[1]), (hi[0], .012, hi[1]), 'oak', 'street', bevel=.003, at=m, weight=1.2)
            if sy < 0:
                card('a-board', [(-.235, -.004, .165), (.235, -.004, .165), (.235, -.004, .885), (-.235, -.004, .885)], 'a-board', 'street', at=m, node=True, weight=1.4)
            else:
                box('a-back', (-.235, -.004, .165), (.235, .004, .885), 'dark', 'street', bevel=0, at=m)
    g.place(at, turn)


# --- Minneapolis, from the east bank -------------------------------------------------

def tower(name, x, y, footprint, base, height, tint, chamfer=0, lit=.5):
    """A building shell. UVs are in metres so the live shader can draw floors and
    windows; vertex colour carries its cladding tint and night-time occupancy."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    col = bm.loops.layers.float_color.new('Col')
    w, d = footprint[0] / 2, footprint[1] / 2
    c = chamfer
    ring = [(-w + c, -d), (w - c, -d), (w, -d + c), (w, d - c), (w - c, d), (-w + c, d), (-w, d - c), (-w, -d + c)] if c else [(-w, -d), (w, -d), (w, d), (-w, d)]
    low = [bm.verts.new((x + a, y + b, base)) for a, b in ring]
    top = [bm.verts.new((x + a, y + b, base + height)) for a, b in ring]
    run = rng.uniform(0, 50)
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        f = bm.faces.new((low[i], low[j], top[j], top[i]))
        length = math.dist(ring[i], ring[j])
        for loop, (u, v) in zip(f.loops, ((run, 0), (run + length, 0), (run + length, height), (run, height))):
            loop[uv].uv = (u, v)
        run += length
    roof = bm.faces.new(top)
    for loop in roof.loops:
        loop[uv].uv = (-10, -10)
    for f in bm.faces:
        for loop in f.loops:
            loop[col] = (*tint, lit)
    return finish(bm, name, 'city', '', smooth=0, normals=True)


def skyline():
    ground = -14
    glass_blue, blue_deep, tan, cream, brown, grey = (.30, .50, .68), (.20, .36, .56), (.74, .60, .44), (.82, .74, .62), (.50, .35, .26), (.55, .58, .62)
    # The scene sits a couple of hundred metres off, scaled so the towers hold the window.
    k = .34
    def T(name, x, y, w, d, h, tint, chamfer=0, lit=.5, lift=0):
        tower(name, x, y, (w * k, d * k), ground + lift * k, h * k, tint, chamfer * k, lit)
    X, Y = 172, 300
    # IDS Center: stepped glass prism.
    T('ids', X - 9, Y + 6, 46, 30, 236, glass_blue, 10, .55)
    T('ids-notch', X - 9, Y + 6, 34, 38, 226, blue_deep, 10, .5)
    # Capella Tower and its halo.
    T('capella', X + 13, Y + 14, 40, 40, 224, (.58, .62, .66), 11, .5)
    T('capella-drum', X + 13, Y + 14, 34, 34, 234, (.62, .66, .70), 10, .3)
    lathe('halo', [(20.5 * k, -3 * k), (21.5 * k, -3 * k), (21.5 * k, 5 * k), (20.5 * k, 5 * k), (20.5 * k, -3 * k)], 'city-halo', at=(X + 13, Y + 14, ground + 236 * k), segments=40, scale=99)
    # Wells Fargo Center: stone, stepping back as it climbs.
    for w, h in ((46, 140), (40, 178), (33, 208), (24, 226), (14, 236)):
        T(f'wells{h}', X + 33, Y + 2, w, w * .72, h, tan, 3, .6)
    # Foshay: the obelisk.
    for w, h in ((25, 96), (23, 122), (19, 134), (10, 140)):
        T(f'foshay{h}', X - 33, Y - 4, w, w, h, cream, 0, .45)
    tube('mast', [(X - 9, Y + 6, ground + 236 * k), (X - 9, Y + 6, ground + 262 * k)], .22, 'city-dark', steps=1, segments=5)
    tube('mast', [(X - 33, Y - 4, ground + 140 * k), (X - 33, Y - 4, ground + 160 * k)], .16, 'city-dark', steps=1, segments=5)
    # Everyone else.
    for i in range(84):
        x = X + rng.uniform(-215, 230)
        y = Y + rng.uniform(-22, 60)
        near = max(0, 1 - abs(x - X - 6) / 110)
        h = rng.uniform(26, 58) + near * rng.uniform(10, 105)
        T(f'block{i}', x, y, rng.uniform(22, 46), rng.uniform(20, 36), h, rng.choice((glass_blue, tan, cream, brown, grey, (.68, .44, .32))), rng.choice((0, 0, 4)), rng.uniform(.25, .7))
    # Warehouses and mills along the river.
    for i in range(44):
        x = X + rng.uniform(-225, 230)
        T(f'mill{i}', x, Y - rng.uniform(34, 80), rng.uniform(28, 62), 24, rng.uniform(16, 34), rng.choice((brown, tan, (.62, .38, .28), cream)), 0, .45)
    trees()


def trees():
    """The far bank's canopy. Nearer trees are grown in the page, so they can follow the seasons."""
    from mathutils import noise
    def clump(at, r, tint, detail, die=rng):
        bm = bmesh.new()
        col = bm.loops.layers.float_color.new('Col')
        bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
        seed = Vector((die.uniform(0, 99), die.uniform(0, 99), 0))
        for v in bm.verts:
            p = v.co.copy()
            n = noise.fractal(p * 1.7 + seed, 1, 2, 3)
            m = noise.noise(p * 5.5 + seed)
            v.co = Vector((p.x, p.y, p.z * .82)) * r * (1 + .30 * n + .13 * m)
        for f in bm.faces:
            for loop in f.loops:
                loop[col] = (tint, .5 + .5 * max(-1, min(1, loop.vert.co.z / r)), 0, 1)
        finish(bm, 'tree', 'canopy', '', at=at, normals=False, smooth=70)
    for i in range(70):
        d = rng.uniform(24, 86)
        x = 1.2 + d * rng.uniform(-.62, .95)
        clump((x, BACK + d, -7.0 - d * .075 + rng.uniform(-.7, 1.0)), rng.uniform(2.4, 4.6), rng.random(), 2)
    # And on to the feet of the towers, all the way round to what the window seat sees.
    # A die of their own, so adding a tree over there doesn't move a cup in here.
    far = random.Random(77)
    for i in range(130):
        d = far.uniform(70, 235)
        x = 1.2 + d * far.uniform(-.75, 1.75)
        r = far.uniform(5, 9) * (.7 + d / 400)
        clump((x, BACK + d, -14.2 + r * far.uniform(.1, .5)), r, far.random(), 1, far)
    for i in range(46):
        d = far.uniform(20, 72)
        x = 1.2 + d * far.uniform(.9, 2.1)
        clump((x, BACK + d, -7.6 - d * .06 + far.uniform(-.7, 1.0)), far.uniform(2.6, 4.8), far.random(), 2, far)
    # Rooftops tucked among the trees.
    for i in range(12):
        d = rng.uniform(16, 44)
        x = 1.2 + d * rng.uniform(-.5, .8)
        house((x, BACK + d, -7.4 - d * .06), rng.uniform(0, 180), rng.uniform(1.6, 2.4))
    # Over the road from the window seat: a snowbank's worth of verge and the neighbours.
    plane('verge', (5.4, 70), (-40, BACK + 1.2), -.42, 'ground', '', scale=99)
    for x, y, turn, s in ((28.5, -4.5, 86, 2.7), (29.6, 1.8, 94, 2.9), (28.2, 8.2, 88, 2.6), (31.8, -11.5, 80, 3.0)):
        house((x, y, -.45), turn, s)
    plane('riverbank', (-300, 700), (BACK + .5, 420), -15, 'ground', '', scale=99)


def house(at, turn, s):
    with group() as g:
        bm = bmesh.new()
        col = bm.loops.layers.float_color.new('Col')
        p = [bm.verts.new(v) for v in ((-1, -.7, 0), (1, -.7, 0), (1, .7, 0), (-1, .7, 0), (-1, -.7, 1.1), (1, -.7, 1.1), (1, .7, 1.1), (-1, .7, 1.1), (-1.08, 0, 1.75), (1.08, 0, 1.75))]
        walls_ = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (5, 6, 9), (7, 4, 8)]
        roofs = [(4, 5, 9, 8), (6, 7, 8, 9)]
        wall_c = rng.choice(((.86, .78, .66), (.72, .48, .36), (.70, .74, .74)))
        roof_c = rng.choice(((.42, .26, .22), (.32, .30, .32), (.50, .32, .24)))
        for faces, c in ((walls_, wall_c), (roofs, roof_c)):
            for f in faces:
                made = bm.faces.new([p[i] for i in f])
                for loop in made.loops:
                    loop[col] = (*c, 1)
        finish(bm, 'house', 'house', '', smooth=0)
    g.place(at, turn, s)
