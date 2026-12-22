"""The room, the bar and everything standing in it."""
import math

import bmesh
from mathutils import Matrix, Vector

from kit import (PARTS, anchor, box, box_uv, card, finish, group, lathe, prism, rng, tube, wall)

LEFT, RIGHT, BACK, CEILING = -3.9, 2.9, 7.5, 3.4
COUNTER = .92
BACK_WINDOW = (.46, 2.36, 1.14, 2.74)
RIGHT_WINDOWS = [(.95, 3.35, 1.0, 2.86), (4.0, 6.3, 1.0, 2.86)]
DOOR = (-1.27, -.23, 0, 2.3)
SHOP_WINDOWS = [(-3.45, -1.62, .62, 2.62), (.12, 2.55, .62, 2.62)]
TRANSOM = (-1.27, -.23, 2.38, 2.62)


def plane(name, x, y, z, mat, atlas, up=True, scale=1.0, grain='y', **kw):
    bm = bmesh.new()
    pts = [(x[0], y[0], z), (x[1], y[0], z), (x[1], y[1], z), (x[0], y[1], z)]
    bm.faces.new([bm.verts.new(p) for p in (pts if up else pts[::-1])])
    bm.normal_update()
    box_uv(bm, grain, scale, (0, 0))
    return finish(bm, name, mat, atlas, normals=False, smooth=0, **kw)


def window(name, axis, wall_plane, hole, depth, cols, rows, mat='oak', atlas='room', glass=True, frame=.055, bar=.026):
    """A timber sash set into a wall opening."""
    u0, u1, z0, z1 = hole
    def part(suffix, a, b, c, d, t, thick):
        lo, hi = wall_plane + t - thick / 2, wall_plane + t + thick / 2
        if axis == 'y':
            box(f'{name}-{suffix}', (a, lo, c), (b, hi, d), mat, atlas, bevel=.005, weight=1.2)
        else:
            box(f'{name}-{suffix}', (lo, a, c), (hi, b, d), mat, atlas, bevel=.005, weight=1.2)
    part('l', u0, u0 + frame, z0, z1, depth, .08)
    part('r', u1 - frame, u1, z0, z1, depth, .08)
    part('b', u0 + frame, u1 - frame, z0, z0 + frame, depth, .08)
    part('t', u0 + frame, u1 - frame, z1 - frame, z1, depth, .08)
    iu, iz = (u1 - u0 - 2 * frame), (z1 - z0 - 2 * frame)
    for c in range(1, cols):
        m = u0 + frame + iu * c / cols
        part(f'v{c}', m - bar / 2, m + bar / 2, z0 + frame, z1 - frame, depth, .042)
    for r in range(1, rows):
        m = z0 + frame + iz * r / rows
        part(f'h{r}', u0 + frame, u1 - frame, m - bar / 2, m + bar / 2, depth, .038)
    if glass:
        p = wall_plane + depth
        corners = [(u0 + frame, z0 + frame), (u1 - frame, z0 + frame), (u1 - frame, z1 - frame), (u0 + frame, z1 - frame)]
        card(f'{name}-glass', [(a, p, b) if axis == 'y' else (p, a, b) for a, b in corners], 'window', '')


def casing(name, axis, plane_, hole, side, mat='oak', width=.085, sill=.0, atlas='room'):
    """Interior trim around an opening. `side` is the sign pointing into the room."""
    u0, u1, z0, z1 = hole
    def part(suffix, a, b, c, d, proud):
        lo, hi = sorted((plane_, plane_ + side * proud))
        if axis == 'y':
            box(f'{name}-{suffix}', (a, lo, c), (b, hi, d), mat, atlas, weight=1.2)
        else:
            box(f'{name}-{suffix}', (lo, a, c), (hi, b, d), mat, atlas, weight=1.2)
    part('cl', u0 - width, u0, z0, z1, .028)
    part('cr', u1, u1 + width, z0, z1, .028)
    part('ct', u0 - width - .015, u1 + width + .015, z1, z1 + width * 1.15, .036)
    if sill:
        part('cs', u0 - width - .02, u1 + width + .02, z0 - .035, z0, sill)


def shell():
    plane('floor', (LEFT, RIGHT), (0, BACK), 0, 'floor', 'room', scale=1.7, weight=1.25)
    plane('ceiling', (LEFT, RIGHT), (0, BACK), CEILING, 'ceiling', 'room', up=False, scale=1.0, weight=.55)
    wall('back', 'y', BACK, (LEFT, RIGHT), (0, CEILING), [BACK_WINDOW], .26, 'plaster', 'brick', 'room', weight=1.5, scale=1.4)
    wall('right', 'x', RIGHT, (0, BACK), (0, CEILING), RIGHT_WINDOWS, .26, 'plaster', 'brick', 'room', scale=1.4)
    wall('left', 'x', LEFT, (0, BACK), (0, CEILING), [], -.26, 'brick-white', 'brick', 'room', weight=1.1, scale=1.5)
    wall('front', 'y', 0, (LEFT, RIGHT), (0, CEILING), [DOOR, TRANSOM, *SHOP_WINDOWS], -.2, 'plaster', None, 'room', weight=.8, scale=1.4)
    window('bw', 'y', BACK, BACK_WINDOW, .12, 3, 3)
    casing('bw', 'y', BACK, BACK_WINDOW, -1, sill=.16)
    for i, hole in enumerate(RIGHT_WINDOWS):
        window(f'rw{i}', 'x', RIGHT, hole, .12, 3, 3)
        casing(f'rw{i}', 'x', RIGHT, hole, -1, sill=.12 if i else 0)
    for i, y in enumerate((1.15, 2.95, 4.75, 6.4)):
        box(f'beam{i}', (LEFT, y - .075, CEILING - .2), (RIGHT, y + .075, CEILING - .002), 'beam', 'room', weight=.7, scale=1.2)
    for x0, x1, y0, y1 in ((LEFT, LEFT + .018, 0, BACK - .7), (RIGHT - .018, RIGHT, 0, BACK - .7)):
        box('skirting', (x0, y0, 0), (x1, y1, .13), 'cream', 'room', weight=.6)
    for x0, x1 in ((LEFT, DOOR[0] - .09), (DOOR[1] + .09, RIGHT)):
        box('skirting-f', (x0, 0, 0), (x1, .018, .13), 'cream', 'room', weight=.5)
    casing('dw', 'y', 0, DOOR, 1)
    for i, hole in enumerate(SHOP_WINDOWS):
        casing(f'sw{i}', 'y', 0, hole, 1, sill=.12)


def bar():
    front, top = 6.8, COUNTER
    box('bar-top', (LEFT, front - .035, top - .055), (RIGHT, BACK, top), 'counter', 'room', bevel=.009, segments=3, weight=3.2, scale=1.05, grain='x')
    box('bar-face', (LEFT, front, .1), (RIGHT, front + .03, top - .055), 'tile', 'room', bevel=0, weight=1.5, grain='z')
    box('bar-kick', (LEFT, front + .07, 0), (RIGHT, front + .09, .1), 'dark', 'room', bevel=0, weight=.5)
    box('bar-trim', (LEFT, front - .02, top - .09), (RIGHT, front + .002, top - .055), 'oak', 'room', bevel=.004, weight=.8)
    tube('foot-rail', [(LEFT + .1, front - .13, .2), (RIGHT - .1, front - .13, .2)], .019, 'brass', steps=1, segments=14)
    for x in (-3.5, -2.2, -.9, .4, 1.7, 2.6):
        tube('foot-bracket', [(x, front - .13, .2), (x, front - .02, .2), (x, front + .01, .2)], .011, 'brass', steps=1, segments=8)
        lathe('foot-flange', [(0, 0), (.03, 0), (.03, .008), (.012, .012), (0, .012)], 'brass', at=(x, front, .2), axis='y', segments=20)
    # Low splashback so the plaster never meets the wet end of the bar.
    box('splash', (LEFT, BACK - .014, top), (BACK_WINDOW[0] - .1, BACK, top + .1), 'counter', 'room', weight=1.4, grain='x', bevel=.003)
    box('splash-r', (BACK_WINDOW[0] - .1, BACK - .014, top), (RIGHT, BACK, top + .1), 'counter', 'room', weight=1.4, grain='x', bevel=.003)


CUPS = {'cream': 'ceramic-cream', 'green': 'ceramic-green', 'red': 'ceramic-red', 'mustard': 'ceramic-mustard'}


def cup(name, color, at, turn=0, tilt=0, r=.043, h=.054, atlas='props', weight=2.0, node=False, handle=True, segments=40):
    wall_t = .0032
    profile = [(0, .004), (r * .50, .004), (r * .54, 0), (r * .60, 0), (r * .62, .004), (r * .80, h * .22), (r * .93, h * .50),
               (r * .985, h * .78), (r, h - .001), (r - wall_t * .5, h), (r - wall_t, h - .001),
               (r * .985 - wall_t, h * .78), (r * .93 - wall_t, h * .5), (r * .78 - wall_t, h * .24), (r * .5, h * .14), (0, h * .13)]
    m = Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(tilt), 4, 'Y')
    body = lathe(name, profile, CUPS[color], atlas, at=m, segments=segments, weight=weight, node=node)
    parts = [body]
    if handle:
        loop = [(r * .90, 0, h * .80), (r * 1.24, 0, h * .87), (r * 1.52, 0, h * .66), (r * 1.40, 0, h * .36), (r * .84, 0, h * .28)]
        parts.append(tube(f'{name}-handle', loop, lambda t: .0042 + .0012 * math.cos(2 * math.pi * t), CUPS[color], atlas, steps=5,
                          segments=10, at=m, weight=weight * .7, node=node))
    return parts


def saucer(at, color='cream', r=.072):
    lathe('saucer', [(0, .003), (r * .4, .003), (r * .45, 0), (r * .5, .001), (r * .96, .011), (r, .013), (r * .97, .0145), (r * .5, .006), (0, .006)],
          CUPS[color], 'props', at=at, segments=36, weight=1.2)


def shelves():
    x0, x1 = -3.68, -1.78
    for z in (1.42, 1.84):
        box('shelf', (x0, BACK - .23, z), (x1, BACK, z + .034), 'oak', 'room', weight=1.6, bevel=.005)
        for x in (x0 + .22, x1 - .22):
            tube('bracket', [(x, BACK - .19, z - .004), (x, BACK - .012, z - .004), (x, BACK - .012, z - .15)], .007, 'brass', steps=1, segments=8)
    z = 1.42 + .034
    x = x0 + .1
    for color in ('cream', 'cream', 'green', 'red', 'green', 'cream'):
        for k in range(rng.choice((2, 3))):
            cup('shelf-cup', color, (x, BACK - .115, z + k * .047), turn=rng.uniform(-60, 20), segments=28, weight=1.1)
        x += .135
    for i, tint in enumerate(('bag-green', 'bag-rust', 'bag-kraft')):
        coffee_bag(f'shelf-bag{i}', (x + .06 + i * .155, BACK - .115, z), rng.uniform(-7, 7), tint, height=.21)
    z = 1.84 + .034
    jar((x0 + .14, BACK - .115, z), .055, .17)
    jar((x0 + .29, BACK - .115, z), .055, .14)
    jar((x0 + .44, BACK - .115, z), .055, .17)
    x = x0 + .60
    for i in range(9):
        w, h, d = rng.uniform(.018, .04), rng.uniform(.16, .225), rng.uniform(.13, .165)
        box('book', (x, BACK - .03 - d, z), (x + w, BACK - .03, z + h), rng.choice(('book-rust', 'book-green', 'book-cream', 'book-navy', 'book-mustard')),
            'props', bevel=.002, weight=.8)
        x += w + .002
    for k, color in enumerate(('mustard', 'mustard', 'cream')):
        cup('shelf-cup-b', color, (x + .12, BACK - .115, z + k * .047), turn=-20 - k * 14, segments=28, weight=1.1)
    return x + .33, z


def jar(at, r, h):
    x, y, z = at
    lathe('jar', [(0, .003), (r * .92, .003), (r, .012), (r, h * .84), (r * .9, h * .92), (r * .9, h)], 'glass', at=at, segments=28)
    lathe('jar-beans', [(0, .006), (r * .93, .006), (r * .955, .014), (r * .955, h * .60), (r * .6, h * .655), (0, h * .64)], 'beans', 'props', at=at, segments=24, scale=.12, weight=.8)
    lathe('jar-lid', [(0, h + .03), (.012, h + .03), (.016, h + .022), (.010, h + .014), (r * .92, h + .012), (r * .95, h), (r * .9, h - .004), (0, h - .004)], 'walnut', 'props', at=at, segments=28, weight=.7)


def coffee_bag(name, at, turn, mat='bag-kraft', height=.21, width=.112, depth=.07, label=None, node=False, weight=1.2):
    with group() as g:
        w, d, h = width / 2, depth / 2, height
        bm = bmesh.new()
        rings = []
        for t, sx, sy in ((0, .97, .97), (.02, 1, 1), (.35, 1.0, 1.03), (.68, 1.0, .92), (.86, 1.0, .45), (.93, 1.0, .16), (1.0, 1.0, .12)):
            ring = []
            for x, y in ((-1, -1), (-.33, -1.03), (.33, -1.03), (1, -1), (1, 0), (1, 1), (.33, 1.03), (-.33, 1.03), (-1, 1), (-1, 0)):
                fold = .82 if y == 0 and .2 < t else 1
                jitter = rng.uniform(-.0011, .0011) if .02 < t < .95 and not label else 0
                ring.append(bm.verts.new((x * w * sx * fold + jitter, y * d * sy + jitter, h * t)))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for i in range(len(a)):
                j = (i + 1) % len(a)
                bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
        bm.normal_update()
        box_uv(bm, 'z', .3)
        finish(bm, name, mat, 'props', smooth=30, weight=weight)
        # Rolled top and its tin tie.
        box(f'{name}-roll', (-w * 1.01, -.0125, h * .955), (w * 1.01, .010, h + .012), mat, 'props', bevel=.005, weight=weight)
        box(f'{name}-tie', (-.008, -.0145, h * .95), (.008, .012, h + .0145), 'brass', '', bevel=.002)
        if label:
            # Follows the bag's own creases, a hair proud of the paper.
            bm = bmesh.new()
            uv = bm.loops.layers.uv.verify()
            across, up = (-.93, -.33, .33, .93), (.07, .35, .66)
            def on(x, t):
                swell = 1.0 + (.03 * (t - .02) / .33 if t < .35 else .03 - .11 * (t - .35) / .33)
                return (x * w, -d * swell * (1.0 + .03 * min(1, (1 - abs(x)) / .67)) - .0013, h * t)
            grid = [[bm.verts.new(on(x, t)) for x in across] for t in up]
            for j in range(2):
                for i in range(3):
                    f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
                    for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                        loop[uv].uv = ((across[a] + .93) / 1.86, (up[b] - .07) / .59)
            finish(bm, f'{name}-label', label, 'props', normals=False, smooth=30, weight=2.2, node=node)
    g.place(at, turn)
    return g


def pendant_dome(at, drop):
    x, y, z = at
    with group() as g:
        lathe('dome', [(.018, .13), (.03, .125), (.05, .108), (.095, .075), (.13, .03), (.14, 0), (.1435, 0), (.1335, .032), (.098, .080), (.052, .113), (.03, .131), (.018, .136)],
              'enamel-green', 'props', at=(0, 0, 0), segments=40, weight=.8)
        lathe('dome-lining', [(.018, .1285), (.03, .1235), (.05, .1065), (.0945, .0735), (.1292, .029), (.1385, .0005)], 'enamel-white', 'props', segments=40, weight=.8)
        lathe('dome-cap', [(0, .185), (.008, .183), (.018, .172), (.021, .13), (0, .13)], 'brass', segments=24)
        lathe('bulb', [(0, .012), (.018, .016), (.029, .032), (.031, .047), (.022, .072), (.014, .09), (0, .09)], 'bulb', segments=24, node=False)
        tube('cord', [(0, 0, .18), (0, 0, drop)], .003, 'dark', '', steps=1, segments=6)
        lathe('rose', [(0, drop - .03), (.045, drop - .022), (.05, drop), (0, drop)], 'brass', segments=24)
    g.place(at)


def pendant_globe(at, drop):
    with group() as g:
        steps = 14
        lathe('globe', [(math.sin(math.pi * i / steps) * .115, -math.cos(math.pi * i / steps) * .115) for i in range(steps + 1)], 'opal', segments=36, smooth=90)
        lathe('globe-cap', [(0, .15), (.010, .149), (.012, .13), (.042, .122), (.046, .104), (0, .104)], 'brass', segments=28)
        tube('globe-stem', [(0, 0, .145), (0, 0, drop)], .0055, 'brass', steps=1, segments=8)
        lathe('globe-rose', [(0, drop - .028), (.05, drop - .02), (.055, drop), (0, drop)], 'brass', segments=24)
    g.place(at)


BAR_LAMPS = [(-2.75, 6.42, 2.02), (-1.38, 6.42, 2.02), (0, 6.42, 2.02), (1.38, 6.42, 2.02)]
TABLE_LAMPS = [(-2.72, 2.25, 1.95), (-2.72, 4.25, 1.95), (1.42, 3.75, 1.95)]
WALL_LAMPS = [(-1.42, -.36, 2.25), (-.08, -.36, 2.25)]


def lighting():
    for x, y, z in BAR_LAMPS:
        pendant_dome((x, y, z), CEILING - .2 - z)
    for x, y, z in TABLE_LAMPS:
        pendant_globe((x, y, z), CEILING - z)


def chair(at, turn):
    with group() as g:
        seat = .455
        lathe('seat', [(0, seat), (.17, seat + .002), (.2, seat + .006), (.207, seat - .004), (.2, seat - .02), (.17, seat - .024), (0, seat - .024)], 'bentwood', 'props', segments=32, weight=.6, scale=.6)
        legs = {(-1, -1): .155, (1, -1): .155}
        for sx, sy in legs:
            tube('leg', [(sx * .135, sy * .13, seat - .02), (sx * .165, sy * .165, .2), (sx * .19, sy * .195, 0)], lambda t: .0145 - .004 * t, 'bentwood', 'props', steps=3, segments=8, weight=.4)
        # Back legs and hoop are one bent length of beech.
        hoop = [(-.175, .235, 0), (-.165, .195, .25), (-.165, .175, seat), (-.18, .215, .68), (-.13, .245, .86), (0, .252, .905),
                (.13, .245, .86), (.18, .215, .68), (.165, .175, seat), (.165, .195, .25), (.175, .235, 0)]
        tube('hoop', hoop, .0135, 'bentwood', 'props', steps=5, segments=8, weight=.5)
        inner = [(-.075, .178, seat), (-.095, .208, .64), (-.055, .232, .775), (0, .236, .80), (.055, .232, .775), (.095, .208, .64), (.075, .178, seat)]
        tube('hoop-inner', inner, .0095, 'bentwood', 'props', steps=5, segments=8, weight=.4)
        tube('stretcher', [(math.cos(a) * .158, math.sin(a) * .158, .25) for a in [i * math.pi / 8 for i in range(16)]], .0085, 'bentwood', 'props', steps=1, segments=6, closed=True, weight=.3)
    g.place(at, turn)


def table(at, r=.34):
    z = .745
    with group() as g:
        lathe('table-top', [(0, z), (r - .008, z), (r, z - .006), (r, z - .018), (r - .008, z - .024), (0, z - .024)], 'marble', 'props', segments=56, weight=1.5, scale=.8, flat=True)
        lathe('table-post', [(0, z - .024), (.09, z - .026), (.085, z - .036), (.028, z - .05), (.022, z - .1), (.022, .1), (.03, .06), (.15, .03), (.21, .016), (.21, 0), (0, 0)], 'iron', 'props', segments=28, weight=.4)
    g.place(at)
    return z


def stool(at):
    with group() as g:
        z = .69
        lathe('stool-seat', [(0, z), (.14, z), (.165, z + .006), (.172, z - .006), (.165, z - .028), (0, z - .03)], 'walnut-dull', 'props', segments=32, weight=.7, scale=.5)
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            c, s = math.cos(a), math.sin(a)
            tube('stool-leg', [(c * .11, s * .11, z - .03), (c * .21, s * .21, 0)], .010, 'iron', 'props', steps=1, segments=8, weight=.3)
        ring = [(math.cos(a) * .172, math.sin(a) * .172, .26) for a in [i * math.pi / 12 for i in range(24)]]
        tube('stool-ring', ring, .007, 'iron', 'props', steps=1, segments=6, closed=True, weight=.3)
    g.place(at)


def seating():
    x = LEFT
    box('bench-base', (x + .02, 1.15, 0), (x + .47, 5.35, .40), 'enamel-green', 'props', bevel=.006, weight=.5)
    count = 6
    for i in range(count):
        y0, y1 = 1.15 + 4.2 * i / count, 1.15 + 4.2 * (i + 1) / count
        box('bench-seat', (x + .02, y0 + .003, .40), (x + .52, y1 - .003, .50), 'leather', 'props', bevel=.028, segments=4, weight=.8)
        box('bench-back', (x + .02, y0 + .003, .52), (x + .13, y1 - .003, .93), 'leather', 'props', bevel=.03, segments=4, weight=.8)
    box('bench-cap', (x + .005, 1.13, .93), (x + .15, 5.37, .96), 'oak', 'props', weight=.8)
    table((-2.98, 2.25, 0))
    z = table((-2.98, 4.25, 0))
    chair((-2.30, 2.12, 0), -84)
    chair((-2.32, 4.33, 0), -100)
    # Table for two: contact. One coffee's yours.
    saucer((-3.12, 4.20, z), 'cream'); cup('talk-a', 'green', (-3.12, 4.20, z + .006), turn=60, weight=1.6)
    saucer((-2.84, 4.33, z), 'cream'); cup('talk-b', 'red', (-2.84, 4.33, z + .006), turn=-140, weight=1.6)
    lathe('bud-vase', [(0, 0), (.026, 0), (.034, .02), (.03, .055), (.012, .085), (.011, .11), (.015, .118)], 'ceramic-cream', 'props', at=(-3.0, 4.42, z), segments=24)
    # A runner from the door, so your feet know where they're going.
    card('runner', [(-1.17, .55, .006), (-.33, .55, .006), (-.33, 6.15, .006), (-1.17, 6.15, .006)], 'runner', 'room', weight=1)
    table((1.42, 3.75, 0), .36)
    chair((1.42, 3.05, 0), 176)
    chair((2.08, 3.92, 0), -78)
    saucer((1.33, 3.66, z), 'green'); cup('mid', 'green', (1.33, 3.66, z + .006), turn=150, weight=1.4)
    for sx, sy in ((-2.35, 6.32), (-1.72, 6.36), (1.42, 6.36), (2.05, 6.32)):
        stool((sx, sy, 0))
    saucer((-3.05, 2.30, z), 'cream'); cup('solo', 'cream', (-3.05, 2.30, z + .006), turn=20, weight=1.4)
    box('paperback', (-2.93, 2.02, z), (-2.80, 2.21, z + .018), 'book-rust', 'props', bevel=.002)
    anchor('a_contact', (-2.98, 4.26, z + .05))

    # The window seat: writing.
    top = 1.0
    box('ledge', (RIGHT - .46, .85, top - .045), (RIGHT + .1, 3.45, top), 'oak', 'room', weight=2.0, bevel=.008, segments=3, grain='y')
    for y in (1.15, 3.15):
        tube('ledge-bracket', [(RIGHT - .40, y, top - .047), (RIGHT - .012, y, top - .047), (RIGHT - .012, y, top - .34)], .011, 'brass', steps=1, segments=8)
    stool((2.22, 1.72, 0)); stool((2.22, 2.62, 0))
    open_notebook((2.62, 2.56, top), -82)
    saucer((2.63, 2.95, top), 'green'); cup('desk', 'mustard', (2.63, 2.95, top + .006), turn=200, weight=1.6)
    z = top
    for w, d, h, mat, turn in ((.24, .17, .032, 'book-navy', 4), (.23, .16, .024, 'book-cream', -5), (.21, .15, .036, 'book-rust', 9), (.19, .13, .02, 'book-green', -2)):
        with group() as g:
            box('stack', (-w / 2, -d / 2, 0), (w / 2, d / 2, h), mat, 'props', bevel=.002)
            box('stack-pages', (-w / 2 + .004, -d / 2 - .0006, .003), (w / 2 + .0006, d / 2 - .004, h - .003), 'paper', 'props', bevel=0, weight=.7)
        g.place((2.64, 1.62, z), 90 + turn)
        z += h
    anchor('a_writing', (2.62, 2.56, top + .03))


def open_notebook(at, turn):
    """Two soft page blocks falling away from the gutter, a pen in the fold."""
    with group() as g:
        box('cover', (-.158, -.108, 0), (.158, .108, .005), 'leather-green', 'props', bevel=.002)
        for side in (-1, 1):
            bm = bmesh.new()
            uv = bm.loops.layers.uv.verify()
            n = 12
            rows = []
            for i in range(n + 1):
                t = i / n
                z = .005 + .018 * math.sin(math.pi * min(1, t * .5 + .06)) ** .7 * (1 - t ** 3 * .72)
                rows.append([bm.verts.new((side * t * .150, y, z)) for y in (-.102, .102)] + [bm.verts.new((side * t * .150, y, .005)) for y in (-.102, .102)])
            for i, (a, b) in enumerate(zip(rows, rows[1:])):
                f = bm.faces.new((a[0], b[0], b[1], a[1]))
                for loop, (u, v) in zip(f.loops, ((i, 0), (i + 1, 0), (i + 1, 1), (i, 1))):
                    loop[uv].uv = (.5 + side * u / n / 2, v)
                for k in (0, 1):
                    bm.faces.new((a[k], b[k], b[k + 2], a[k + 2]))
            bm.faces.new((rows[-1][0], rows[-1][1], rows[-1][3], rows[-1][2]))
            finish(bm, 'pages', 'notes', 'props', weight=2.4)
        tube('pen', [(.045, -.085, .031), (.075, .055, .026)], .0045, 'dark', '', steps=1, segments=12)
        tube('pen-nib', [(.0436, -.0915, .0313), (.045, -.085, .031)], lambda t: .001 + .0032 * t, 'brass', steps=1, segments=12)
        tube('pen-ring', [(.0565, -.031, .0291), (.058, -.024, .0289)], .0049, 'brass', steps=1, segments=12)
    g.place(at, turn)


def plant_pot(at, r=.078, h=.135, mat='terracotta', saucer_=True):
    if saucer_:
        lathe('pot-saucer', [(0, .004), (r * .95, .004), (r * 1.12, .022), (r * 1.17, .022), (r * 1.02, 0), (0, 0)], mat, 'props', at=at, segments=36, weight=1.2)
    z = at[2] + (.006 if saucer_ else 0)
    lathe('pot', [(0, 0), (r * .68, 0), (r * .92, h * .74), (r * 1.05, h * .74), (r * 1.08, h), (r * .97, h), (r * .92, h * .82), (0, h * .82)], mat, 'props',
          at=(at[0], at[1], z), segments=40, weight=1.4)
    lathe('soil', [(0, h * .86), (r * .9, h * .84)], 'soil', 'props', at=(at[0], at[1], z), segments=20, weight=.3)
    return Vector((at[0], at[1], z + h * .84))


def heart(length, width, columns=6, rows=9):
    """A pothos leaf as a grid: base at the origin, tip along +y, face along +z."""
    grid = []
    for j in range(rows + 1):
        t = j / rows
        half = width * (math.sin(math.pi * min(1, t ** .62)) ** .82) * (1 - .18 * t) * (1.0 if t < 1 else 0)
        half = max(half, width * .30 if j == 0 else 0)
        y = length * t
        row = []
        for i in range(columns + 1):
            s = 2 * i / columns - 1
            lobe = -length * .13 * abs(s) ** 1.6 * max(0, 1 - t * 3.2)
            droop = -.32 * length * t ** 2.1
            cup_ = .22 * width * (abs(s) ** 1.5) - .035 * width * math.sin(9 * t + s * 2)
            row.append((s * half, y * (1 - .06 * t) + lobe, droop + cup_, (s * .5 + .5, t)))
        grid.append(row)
    return grid


def foliage(name, leaves, mat='leaf'):
    """All of one plant's leaves in a single mesh.

    Vertex colour carries (tint, occlusion, sway) for the live leaf shader."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    col = bm.loops.layers.float_color.new('Col')
    for matrix, length, width, tint, shade, sway in leaves:
        grid = heart(length, width, 4, 7)
        verts = [[(bm.verts.new(matrix @ Vector(p[:3])), p[3]) for p in row] for row in grid]
        for a, b in zip(verts, verts[1:]):
            for i in range(len(a) - 1):
                quad = (a[i], a[i + 1], b[i + 1], b[i])
                try:
                    f = bm.faces.new([q[0] for q in quad])
                except ValueError:
                    continue
                for loop, (_, tex) in zip(f.loops, quad):
                    loop[uv].uv = tex
                    loop[col] = (tint, shade * (.72 + .28 * tex[1]), sway, 1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    return finish(bm, name, mat, '', normals=False, smooth=180)


def leaf_matrix(at, facing, lean, roll):
    """Leaf tip points along `facing` (degrees around z), hanging by `lean`."""
    return (Matrix.Translation(at) @ Matrix.Rotation(math.radians(facing - 90), 4, 'Z')
            @ Matrix.Rotation(math.radians(-lean), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Y'))


def pothos(name, root, vines, crown=22, size=.085, spread=.13, avoid_back=True, front=-90):
    leaves, root = [], Vector(root)
    for i in range(crown):
        a = rng.uniform(0, 360)
        reach = spread * math.sqrt(rng.random())
        lift = .035 + .115 * (1 - reach / spread) * rng.uniform(.6, 1.15)
        foot = root + Vector((rng.uniform(-.02, .02), rng.uniform(-.02, .02), 0))
        tip = root + Vector((math.cos(math.radians(a)) * reach, math.sin(math.radians(a)) * reach * (.72 if avoid_back else 1), lift))
        tube(f'{name}-stem', [foot, foot.lerp(tip, .55) + Vector((0, 0, .022)), tip], .0016, 'stem', steps=3, segments=5, caps=False)
        s = size * rng.uniform(.72, 1.16)
        leaves.append((leaf_matrix(tip, a, rng.uniform(12, 62), rng.uniform(-24, 24)), s, s * .43, rng.random(), .55 + .45 * min(1, lift / .12), .5))
    for path in vines:
        pts = smooth(path)
        tube(f'{name}-vine', path, lambda t: .0025 - .0011 * t, 'stem', steps=5, segments=5, caps=False)
        total = sum((b - a).length for a, b in zip(pts, pts[1:]))
        gone, due, side = 0, .03, 1
        for a, b in zip(pts, pts[1:]):
            gone += (b - a).length
            if gone < due:
                continue
            due += rng.uniform(.032, .058)
            t = gone / total
            out = front + side * rng.uniform(18, 78)
            side = -side
            d = Vector((math.cos(math.radians(out)), math.sin(math.radians(out)), rng.uniform(-.1, .4))) * rng.uniform(.018, .042)
            tube(f'{name}-petiole', [b, b + d * .6 + Vector((0, 0, .006)), b + d], .0012, 'stem', steps=2, segments=4, caps=False)
            s = size * rng.uniform(.72, 1.1) * (1 - .42 * t)
            leaves.append((leaf_matrix(b + d, out, rng.uniform(38, 86), rng.uniform(-28, 28)), s, s * .44, rng.random(), .78 + .22 * rng.random(), .35 + t))
    foliage(name, leaves)


def smooth(path):
    from kit import smooth_path
    return smooth_path(path, 8)


def plants():
    root = plant_pot((-.96, 7.12, COUNTER))
    x, y, z = root
    pothos('pothos-bar', root, [
        [(x, y - .06, z + .01), (x + .05, y - .12, z + .015), (x + .10, y - .16, z - .06), (x + .13, y - .19, COUNTER + .012), (x + .21, y - .25, COUNTER + .010), (x + .30, y - .24, COUNTER + .012)],
        [(x - .02, y - .06, z + .01), (x - .06, y - .12, z), (x - .08, y - .17, COUNTER + .04), (x - .06, y - .26, COUNTER + .012), (x - .02, y - .345, COUNTER + .008), (x + .01, y - .375, COUNTER - .06), (x + .02, y - .37, COUNTER - .17)],
        [(x - .05, y - .02, z + .01), (x - .12, y - .06, z - .01), (x - .15, y - .10, z - .08), (x - .16, y - .12, COUNTER + .014), (x - .26, y - .16, COUNTER + .012)],
    ], crown=30, spread=.16, size=.092)

    # Trailing plant hung in front of the back window, as in the painting.
    pot = (1.12, 7.2, 2.36)
    lathe('hanger-pot', [(0, 0), (.07, .004), (.105, .04), (.12, .10), (.118, .135), (.108, .135), (.108, .11), (0, .11)], 'ceramic-cream', 'props', at=pot, segments=36)
    for k in range(3):
        a = math.radians(90 + 120 * k)
        tube('hanger', [(pot[0] + .116 * math.cos(a), pot[1] + .116 * math.sin(a), pot[2] + .13), (pot[0], pot[1], pot[2] + .55)], .0018, 'brass', steps=1, segments=5)
    tube('hanger-line', [(pot[0], pot[1], pot[2] + .55), (pot[0], pot[1], CEILING)], .002, 'brass', steps=1, segments=5)
    x, y, z = pot[0], pot[1], pot[2] + .12
    vines = []
    for dx, dy, fall, sweep in ((-.09, -.08, .92, -.06), (-.03, -.11, .62, .02), (.06, -.10, .78, .05), (.11, -.04, .5, .12), (-.12, .0, .55, -.14), (.02, -.1, 1.02, .10)):
        vines.append([(x + dx * .4, y + dy * .4, z), (x + dx * 1.15, y + dy * 1.3, z + .02), (x + dx * 1.45, y + dy * 1.5, z - .12),
                      (x + dx * 1.3 + sweep * .3, y + dy * 1.45, z - fall * .5), (x + dx * 1.4 + sweep, y + dy * 1.5, z - fall)])
    pothos('pothos-window', (x, y, z), vines, crown=26, spread=.17, size=.088)

    # Shelf trailer.
    sx, sz = SHELF_END
    root = plant_pot((sx, BACK - .115, sz), r=.05, h=.085, mat='ceramic-green', saucer_=False)
    pothos('pothos-shelf', root, [
        [(root.x, root.y - .03, root.z), (root.x + .05, root.y - .08, root.z), (root.x + .07, root.y - .11, root.z - .12), (root.x + .05, root.y - .11, root.z - .30), (root.x + .08, root.y - .1, root.z - .46)],
        [(root.x - .02, root.y - .03, root.z), (root.x - .04, root.y - .09, root.z), (root.x - .05, root.y - .11, root.z - .10), (root.x - .07, root.y - .11, root.z - .24)],
    ], crown=14, spread=.09, size=.062)

    # Big-leaved floor plant by the street window.
    lathe('floor-pot', [(0, 0), (.15, 0), (.19, .06), (.205, .30), (.2, .34), (.185, .34), (.18, .29), (0, .29)], 'ceramic-cream', 'props', at=(2.42, .5, 0), segments=40, weight=.7)
    lathe('floor-soil', [(0, .30), (.18, .295)], 'soil', 'props', at=(2.42, .5, 0), segments=20, weight=.3)
    leaves = []
    for i in range(30):
        a = i * 137.5
        h = .55 + 1.25 * (i / 30)
        r = .10 + .22 * math.sin(math.pi * min(1, .25 + i / 34))
        base = Vector((2.42 + .015 * math.sin(i), .5 + .015 * math.cos(i), h - .18))
        tip = Vector((2.42 + r * math.cos(math.radians(a)), .5 + r * math.sin(math.radians(a)), h))
        tube('fig-petiole', [base, base.lerp(tip, .5) + Vector((0, 0, .03)), tip], .0035, 'stem', steps=2, segments=5, caps=False)
        leaves.append((leaf_matrix(tip, a, rng.uniform(5, 50), rng.uniform(-15, 15)), rng.uniform(.2, .29), rng.uniform(.075, .10), .1 + .3 * rng.random(), .6 + .4 * i / 30, .25))
    tube('fig-trunk', [(2.42, .5, .29), (2.43, .49, .8), (2.41, .505, 1.35), (2.42, .5, 1.75)], lambda t: .013 - .006 * t, 'stem', steps=4, segments=8)
    foliage('fig', leaves, 'leaf-dark')


SHELF_END = (0, 0)


def counter_top():
    """Everything standing on the bar apart from the machine."""
    global SHELF_END
    z = COUNTER
    grinder((-.362, 7.16, z))
    coffee_bag('hero-bag', (-.548, 7.10, z), 11, 'bag-kraft', height=.225, width=.122, depth=.074, label='bag-art', node=True, weight=2.4)
    with group() as g:
        lathe('tamper-base', [(0, 0), (.0285, 0), (.029, .002), (.029, .012), (.027, .015), (.014, .021), (.0115, .028), (.0115, .032), (0, .032)], 'chrome', segments=40)
        lathe('tamper-handle', [(0, .032), (.0115, .032), (.0125, .040), (.0118, .050), (.0165, .066), (.0195, .078), (.0185, .088), (.012, .0945), (0, .096)], 'walnut', segments=36, scale=.16)
    g.place((-.262, 6.965, z))
    for i in range(26):
        r, a = .062 * math.sqrt(rng.random()), rng.uniform(0, 2 * math.pi)
        bean((-.405 + r * math.cos(a) * 1.25, 6.935 + r * math.sin(a) * .8, z), rng.uniform(0, 360))
    for x, y in ((-.31, 6.90), (-.33, 6.875), (-.495, 6.90), (-.45, 6.865)):
        bean((x, y, z), rng.uniform(0, 360))
    pitcher((.325, 7.06, z), -24)
    towel((.60, 6.985, z), -14)
    journal((.60, 6.995, z + .036), -20)
    SHELF_END = shelves()

    # Further along the bar: filter coffee, and something sweet.
    chemex((-1.72, 7.12, z))
    kettle((-1.42, 7.05, z), 200)
    cloche((-2.25, 7.05, z))
    for k in range(4):
        saucer((-2.72, 7.14, z + k * .0085), 'cream')
    cup('spare', 'cream', (-2.72, 7.14, z + .034), turn=-30, weight=1.4)
    cup('spare', 'cream', (-2.72, 7.14, z + .082), turn=-52, weight=1.4)
    lathe('tip-jar', [(0, .003), (.048, .003), (.052, .01), (.052, .11), (.045, .122), (.047, .135)], 'glass', at=(-3.1, 7.0, z), segments=28)
    # Glassware catching the window light at the far right.
    for x, y in ((1.55, 7.16), (1.67, 7.10), (1.66, 7.24), (1.79, 7.17)):
        lathe('tumbler', [(0, .006), (.027, .006), (.0275, 0), (.029, .001), (.036, .095), (.0345, .095), (.028, .010), (0, .010)], 'glass', at=(x, y, z), segments=28)
    coffee_bag('side-bag', (2.28, 7.16, z), -18, 'bag-green', height=.215)
    coffee_bag('side-bag2', (2.46, 7.06, z), -28, 'bag-rust', height=.205)


def bean(at, turn):
    from kit import PARTS as parts
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=1)
    for v in bm.verts:
        crease = max(0, 1 - abs(v.co.y) * 3.2) if v.co.z > 0 else 0
        v.co = Vector((v.co.x * .0062, v.co.y * .0043, (v.co.z * (1 - .42 * crease)) * .0029 + .0028))
    bm.normal_update()
    box_uv(bm, 'x', .2)
    finish(bm, 'bean', 'bean', 'props', smooth=60, weight=1.2,
           at=Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(rng.uniform(-14, 14)), 4, 'X'))


def grinder(at):
    with group() as g:
        box('grinder-foot', (-.068, -.10, 0), (.068, .095, .022), 'enamel-green', 'props', bevel=.008, segments=3, weight=1.4)
        box('grinder-body', (-.058, -.035, .022), (.058, .085, .285), 'enamel-green', 'props', bevel=.022, segments=5, weight=1.8)
        lathe('grinder-collar', [(0, .285), (.052, .285), (.056, .290), (.056, .303), (.051, .309), (0, .309)], 'chrome', at=(0, .025, 0), segments=44)
        lathe('hopper', [(.040, .309), (.043, .318), (.062, .365), (.064, .418), (.062, .418), (.060, .366), (.041, .319), (.038, .309)], 'glass', at=(0, .025, 0), segments=44)
        lathe('hopper-beans', [(0, .311), (.038, .311), (.041, .320), (.0565, .362), (.0575, .383), (.03, .391), (0, .387)], 'beans', 'props', at=(0, .025, 0), segments=36, scale=.12, weight=1.6)
        lathe('hopper-lid', [(0, .428), (.05, .428), (.066, .424), (.068, .418), (.066, .414), (0, .414)], 'walnut', at=(0, .025, 0), segments=44, scale=.16)
        lathe('hopper-knob', [(0, .448), (.007, .447), (.010, .441), (.006, .434), (.008, .428), (0, .428)], 'brass', at=(0, .025, 0), segments=20)
        prism('grinder-chute', [(-.020, .205), (.020, .205), (.016, .245), (-.016, .245)], .034, 'chrome', at=(0, -.033, 0), bevel=.003)
        lathe('grinder-spout', [(.013, .176), (.015, .178), (.019, .206), (.016, .206)], 'dark', at=(0, -.049, 0), segments=24)
        for sx in (-1, 1):
            tube('grinder-fork', [(sx * .023, -.034, .135), (sx * .025, -.066, .135), (sx * .021, -.088, .137)], .0034, 'chrome', steps=3, segments=8)
        lathe('grinder-dial', [(0, 0), (.017, 0), (.018, .003), (.018, .011), (.015, .013), (0, .013)], 'brass', at=(0, -.035, .068), axis='y', segments=32)
        lathe('grinder-tray', [(0, .024), (.044, .024), (.047, .030), (.045, .030), (.042, .026), (0, .026)], 'dark', at=(0, -.062, 0), segments=32)
    g.place(at, 8)


def pitcher(at, turn):
    with group() as g:
        segments = 48
        profile = [(0, .003), (.034, .003), (.0375, .006), (.0385, .012), (.0365, .05), (.0325, .080), (.0325, .096), (.0345, .108)]
        bm = bmesh.new()
        uv = bm.loops.layers.uv.verify()
        rings = []
        for i, (r, h) in enumerate(profile + [(r - .0013, h) for r, h in profile[::-1][:-1]]):
            lip = max(0, (h - .070) / .038)
            ring = []
            for s in range(segments):
                a = 2 * math.pi * s / segments
                pull = max(0, math.cos(a + math.pi)) ** 14 * lip ** 1.5
                rr = r * (1 + .42 * pull)
                ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), h + .006 * pull)) if r else None)
            rings.append(ring if r else [bm.verts.new((0, 0, h))])
        for a, b in zip(rings, rings[1:]):
            for s in range(segments):
                t = (s + 1) % segments
                if len(a) == 1:
                    bm.faces.new((a[0], b[s], b[t]))
                else:
                    bm.faces.new((a[s], a[t], b[t], b[s]))
        finish(bm, 'pitcher', 'steel', '', smooth=40)
        lathe('pitcher-floor', [(0, .006), (.033, .006)], 'steel', segments=24)
        tube('pitcher-handle', [(.031, 0, .096), (.048, 0, .101), (.064, 0, .092), (.066, 0, .06), (.060, 0, .028), (.050, 0, .018), (.037, 0, .022)], .0035, 'steel', steps=5, segments=10)
    g.place(at, turn)


def towel(at, turn):
    """A folded tea towel: stacked, slightly mismatched sheets with a rolled fold."""
    with group() as g:
        for layer, (w, d, dx, dy, lift) in enumerate(((.33, .20, 0, 0, 0), (.32, .19, -.006, .004, .0085), (.31, .188, .008, -.003, .017), (.30, .180, -.002, .004, .0255))):
            bm = bmesh.new()
            uv = bm.loops.layers.uv.verify()
            nx, ny = 30, 20
            top = [[None] * (ny + 1) for _ in range(nx + 1)]
            low = [[None] * (ny + 1) for _ in range(nx + 1)]
            phase = layer * 1.7
            for i in range(nx + 1):
                for j in range(ny + 1):
                    u, v = i / nx, j / ny
                    x, y = (u - .5) * w + dx, (v - .5) * d + dy
                    edge = min(u, 1 - u, v, 1 - v)
                    ripple = .0016 * math.sin(u * 13 + phase) * math.cos(v * 7 + phase) + .0012 * math.sin(u * 5 - v * 9 + phase)
                    puff = .0085 * min(1, edge * 14) ** .5 + ripple * min(1, edge * 6)
                    sag = -.0012 * layer * (1 - min(1, edge * 5))
                    wob = .003 * math.sin(v * 9 + phase) * (abs(u - .5) * 2) ** 6
                    top[i][j] = bm.verts.new((x + wob, y, lift + .0008 + puff + sag))
                    low[i][j] = bm.verts.new((x + wob, y, lift + .0004 + sag * .5))
            for i in range(nx):
                for j in range(ny):
                    f = bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
                    for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                        loop[uv].uv = (a / nx, b / ny)
            rim = [(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)] + [(i, ny) for i in range(nx, 0, -1)] + [(0, j) for j in range(ny, 0, -1)]
            for (a, b), (c, e) in zip(rim, rim[1:] + rim[:1]):
                f = bm.faces.new((low[a][b], low[c][e], top[c][e], top[a][b]))
                for loop, (p, q) in zip(f.loops, ((a, b), (c, e), (c, e), (a, b))):
                    loop[uv].uv = (p / nx, q / ny)
            finish(bm, 'towel', 'linen', 'props', smooth=80, weight=1.8, normals=False)
    g.place(at, turn)


def journal(at, turn):
    with group() as g:
        w, d = .098, .070
        box('journal-back', (-w, -d, 0), (w, d, .0032), 'leather-green', 'props', bevel=.0015, weight=2)
        box('journal-pages', (-w + .003, -d + .003, .0032), (w - .003, d - .003, .0205), 'paper', 'props', bevel=0, weight=2)
        box('journal-front', (-w, -d, .0205), (w, d, .0242), 'leather-green', 'props', bevel=.0018, weight=2.4)
        box('journal-spine', (-w - .001, -d, .0005), (-w + .006, d, .0238), 'leather-green', 'props', bevel=.003, weight=2)
        box('journal-band', (w * .62, -d - .0012, -.0006), (w * .62 + .0075, d + .0012, .0252), 'band', 'props', bevel=.0006, weight=1.5)
        a, b = Vector((-.066, -.012, .0285)), Vector((.040, .018, .0285))
        p = lambda t: a.lerp(b, t)
        tube('fountain', [p(0), p(.12), p(.5), p(.94), p(1)], lambda t: .0030 + .0014 * math.sin(math.pi * min(1, max(0, t)) ** .8), 'dark', steps=3, segments=14)
        tube('fountain-ring', [p(.55), p(.58)], .0047, 'brass', steps=1, segments=14)
        tube('fountain-end', [p(.965), p(1.0)], .0034, 'brass', steps=1, segments=14)
        tube('fountain-clip', [p(.6) + Vector((0, 0, .0052)), p(.92) + Vector((0, 0, .0052))], .0009, 'brass', steps=1, segments=6)
    g.place(at, turn)
    anchor('a_journal', (at[0], at[1], at[2] + .03))


def chemex(at):
    with group() as g:
        lathe('chemex', [(0, .004), (.055, .004), (.064, .014), (.060, .045), (.022, .118), (.0215, .128), (.058, .215), (.0565, .215), (.0200, .128), (.0205, .117), (.058, .045), (.061, .015), (0, .007)], 'glass', segments=44)
        lathe('chemex-coffee', [(0, .008), (.054, .008), (.0605, .016), (.0575, .044), (0, .044)], 'coffee', segments=36)
        lathe('chemex-collar', [(.0235, .098), (.034, .100), (.036, .110), (.036, .136), (.034, .146), (.0235, .148)], 'walnut', 'props', segments=36, scale=.16)
        lathe('chemex-paper', [(.0195, .13), (.0555, .218), (.0550, .218), (.019, .13)], 'paper', 'props', segments=28, weight=.8)
    g.place(at)


def kettle(at, turn):
    with group() as g:
        lathe('kettle', [(0, 0), (.078, 0), (.081, .004), (.081, .012), (.074, .03), (.055, .115), (.052, .121), (0, .121)], 'dark', 'props', segments=44, weight=1)
        lathe('kettle-lid', [(0, .125), (.044, .125), (.047, .121), (0, .121)], 'dark', 'props', segments=32)
        lathe('kettle-knob', [(0, .150), (.009, .149), (.011, .143), (.006, .134), (.007, .125), (0, .125)], 'walnut', 'props', segments=20, scale=.16)
        tube('kettle-spout', [(.072, 0, .028), (.105, 0, .032), (.118, 0, .062), (.116, 0, .098), (.133, 0, .122), (.152, 0, .121)], lambda t: .0072 - .0032 * t, 'dark', 'props', steps=6, segments=12)
        tube('kettle-handle', [(-.050, 0, .112), (-.082, 0, .128), (-.116, 0, .116), (-.117, 0, .072), (-.108, 0, .040)], lambda t: .0055 + .0035 * math.sin(math.pi * t), 'walnut', 'props', steps=6, segments=12, scale=.16)
    g.place(at, turn)


def cloche(at):
    with group() as g:
        lathe('stand', [(0, 0), (.075, 0), (.078, .006), (.022, .018), (.018, .05), (.03, .068), (.145, .076), (.15, .082), (.147, .088), (0, .086)], 'walnut-dull', 'props', segments=52, weight=1, scale=.4)
        steps = 12
        lathe('cloche', [(.135, .089), (.135, .15)] + [(.135 * math.cos(math.pi / 2 * i / steps), .15 + .095 * math.sin(math.pi / 2 * i / steps)) for i in range(1, steps + 1)], 'glass', segments=52)
        lathe('cloche-knob', [(0, .276), (.010, .274), (.014, .264), (.009, .254), (.012, .245), (0, .245)], 'brass', segments=24)
        spots = [(math.cos(a) * .078, math.sin(a) * .078, .088) for a in [k * 2 * math.pi / 5 + .3 for k in range(5)]] + [(0, .01, .088), (.035, .045, .121), (-.05, .012, .121), (.012, -.05, .121)]
        for k, (x, y, z) in enumerate(spots):
            m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rng.uniform(-.12, .12), 4, 'X')
            ring = lambda r, h, n=10, a0=0, a1=360: [(.026 + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), .0165 + h * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
            lathe('donut', ring(.0165, .0150), 'dough', 'props', at=m, segments=24, smooth=80, weight=.8)
            lathe('glaze', ring(.0174, .0162, 8, 8, 172), ('glaze-pink', 'glaze-coffee', 'glaze-cream')[k % 3], 'props', at=m, segments=24, smooth=80, weight=.8)
    g.place(at)


def walls():
    """Things hung up: the menu, the clock, the photographs and the bike."""
    x0, x1, z0, z1 = -3.62, -1.84, 2.17, 3.0
    y = BACK - .03
    for a, b, c, d in ((x0 - .04, x1 + .04, z0 - .04, z0), (x0 - .04, x1 + .04, z1, z1 + .04), (x0 - .04, x0, z0, z1), (x1, x1 + .04, z0, z1)):
        box('board-frame', (a, y - .012, c), (b, BACK - .002, d), 'oak', 'room', weight=1.2)
    card('board', [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], 'chalkboard', 'room', weight=1.4, node=True)
    anchor('a_work', ((x0 + x1) / 2, y, (z0 + z1) / 2))

    cx, cz, r = -1.2, 2.42, .17
    lathe('clock-rim', [(r + .012, 0), (r + .016, .012), (r + .008, .034), (r - .004, .036), (r - .006, .02), (r - .006, 0)], 'brass', at=(cx, BACK, cz), axis='y', segments=56)
    card('clock-face', [(cx - r, BACK - .018, cz - r), (cx + r, BACK - .018, cz - r), (cx + r, BACK - .018, cz + r), (cx - r, BACK - .018, cz + r)], 'clock', 'props', node=True)
    for name, length, w, depth in (('clock-hour', .092, .0075, .022), ('clock-minute', .138, .0055, .025)):
        prism(name, [(-w, -.022), (w, -.022), (w * .7, length), (-w * .7, length)], .002, 'dark', at=(cx, BACK - depth, cz), bevel=0, node=True)
    lathe('clock-pin', [(0, .031), (.007, .030), (.008, .024), (0, .024)], 'brass', at=(cx, BACK, cz), axis='y', segments=16)

    frames = [  # y, z, width, height, picture
        (1.72, 1.88, .92, .52, 'print-painting'),
        (2.62, 1.80, .40, .40, 'print-ride'),
        (5.78, 1.78, .46, .62, 'print-poster'),
        (6.36, 1.62, .30, .30, 'print-small'),
    ]
    for i, (yc, zc, w, h, pic) in enumerate(frames):
        x, b = LEFT, .026
        for lo, hi in (((yc - w / 2 - b, zc - h / 2 - b), (yc + w / 2 + b, zc - h / 2)), ((yc - w / 2 - b, zc + h / 2), (yc + w / 2 + b, zc + h / 2 + b)),
                       ((yc - w / 2 - b, zc - h / 2), (yc - w / 2, zc + h / 2)), ((yc + w / 2, zc - h / 2), (yc + w / 2 + b, zc + h / 2))):
            box('frame', (x + .001, lo[0], lo[1]), (x + .03, hi[0], hi[1]), 'walnut-dull' if i % 2 else 'oak', 'props', bevel=.003, weight=1, scale=.5)
        # Reading left to right while facing the wall from inside: +y is to the right.
        card(f'print{i}', [(x + .012, yc - w / 2, zc - h / 2), (x + .012, yc + w / 2, zc - h / 2), (x + .012, yc + w / 2, zc + h / 2), (x + .012, yc - w / 2, zc + h / 2)], pic, 'props', weight=1.5)
    neon()
    bicycle()


def neon():
    """"espresso" in one breath of bent glass."""
    def e(x): return [(x, .30), (x + .34, .40), (x + .42, .78), (x + .20, .98), (x + .02, .62), (x + .12, .10), (x + .42, .02)]
    def r(x): return [(x, .42), (x + .16, .92), (x + .20, 1.06), (x + .26, .90), (x + .46, .92), (x + .47, .50), (x + .56, .04)]
    def s_(x): return [(x, .30), (x + .26, .98), (x + .34, 1.02), (x + .40, .60), (x + .36, .10), (x + .14, .00), (x + .22, .14), (x + .46, .16)]
    def p_(x): return [(x, .34), (x + .16, .88), (x + .17, .30), (x + .13, -.62), (x + .15, -.10), (x + .20, .70), (x + .40, 1.0), (x + .56, .62), (x + .42, .06), (x + .22, .10), (x + .44, .02)]
    def o(x): return [(x, .30), (x + .22, .96), (x + .06, .74), (x + .04, .30), (x + .24, .00), (x + .46, .34), (x + .40, .80), (x + .22, .97), (x + .34, .80), (x + .66, .92)]
    pen, x = [], 0
    for letter, advance in ((e, .52), (s_, .54), (p_, .58), (r, .66), (e, .52), (s_, .54), (s_, .54), (o, .66)):
        pen += letter(x)
        x += advance
    size = .165
    cx, z0, y = -.14, 2.42, BACK - .055
    path = [(cx + (px - x / 2) * size + pz * .035, y - .006 * math.sin(px * 9), z0 + pz * size) for px, pz in pen]
    tube('neon', path, .0058, 'neon', steps=6, segments=8)
    for i in (3, 19, 34, 47, len(path) - 4):
        px, py, pz = path[i]
        tube('neon-clip', [(px, BACK, pz), (px, py, pz)], .0024, 'dark', steps=1, segments=6)


def bicycle():
    """Hung on two pegs over the bench. Local frame: X forward, Z up, rear axle at the origin."""
    with group() as g:
        BB, FA = (.405, 0, -.068), (.99, 0, .012)
        seat_top, seat_lug = (.262, 0, .455), (.285, 0, .378)
        head_t, head_b = (.812, 0, .468), (.842, 0, .356)
        frame, thin = 'bike-paint', dict(steps=1, segments=14)
        tube('down', [BB, (.834, 0, .375)], .0185, frame, 'props', **thin)
        tube('seat', [BB, seat_top], .0155, frame, 'props', **thin)
        tube('top', [seat_lug, (.818, 0, .446)], .0155, frame, 'props', **thin)
        tube('head', [head_b, head_t], .0205, frame, 'props', **thin)
        for s in (-1, 1):
            tube('chainstay', [(.375, s * .022, -.064), (.2, s * .045, -.03), (0, s * .064, 0)], .0085, frame, 'props', steps=4, segments=10)
            tube('seatstay', [(.283, s * .012, .372), (.18, s * .042, .23), (0, s * .064, .004)], .0068, frame, 'props', steps=4, segments=10)
            tube('fork', [(.846, s * .012, .345), (.866, s * .036, .27), (.905, s * .046, .14), (.99, s * .052, .012)], lambda t: .0125 - .006 * t, 'dark', 'props', steps=5, segments=10)
        lathe('bb-shell', [(0, -.036), (.022, -.036), (.022, .036), (0, .036)], frame, 'props', at=BB, axis='y', segments=24)
        tube('seatpost', [seat_top, (.232, 0, .56)], .0135, 'dark', 'props', **thin)
        # Saddle
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=1)
        for v in bm.verts:
            t = (v.co.x + 1) / 2
            v.co = Vector((.228 + v.co.x * .138, v.co.y * (.072 * (1 - t) ** 1.1 + .019), .588 + v.co.z * .016 + .010 * (1 - t) ** 2 - (.012 if v.co.z < 0 else 0)))
        box_uv(bm, 'x', .3)
        finish(bm, 'saddle', 'saddle', 'props', smooth=70)
        tube('stem', [(.806, 0, .492), (.90, 0, .507)], .0145, 'dark', 'props', **thin)
        tube('steerer', [head_t, (.804, 0, .502)], .0165, 'dark', 'props', **thin)
        for s in (-1, 1):
            tube('drops', [(.90, 0, .507), (.90, s * .10, .507), (.90, s * .185, .507), (.925, s * .205, .507), (.978, s * .206, .500), (1.0, s * .209, .455), (.965, s * .214, .400), (.905, s * .216, .385), (.86, s * .217, .385)],
                 .0145, 'tape', 'props', steps=6, segments=12)
            tube('hood', [(.965, s * .206, .507), (1.005, s * .205, .528), (1.018, s * .205, .560)], lambda t: .0165 - .004 * t, 'dark', 'props', steps=4, segments=12)
            tube('lever', [(1.006, s * .205, .515), (1.022, s * .206, .455), (1.012, s * .207, .39)], .0045, 'steel', steps=4, segments=8)
        for cx, cz in ((0, 0), (.99, .012)):
            wheel((cx, 0, cz))
        # Drivetrain
        lathe('chainring', [(.082, -.0014), (.098, -.0014), (.098, .0014), (.082, .0014)], 'dark', 'props', at=(BB[0], -.045, BB[2]), axis='y', segments=48)
        for k in range(5):
            a = 2 * math.pi * k / 5
            tube('spider', [(BB[0], -.045, BB[2]), (BB[0] + .086 * math.cos(a), -.045, BB[2] + .086 * math.sin(a))], .0055, 'dark', 'props', steps=1, segments=6)
        a = math.radians(-28)
        for s, y in ((1, -.062), (-1, .062)):
            tip = (BB[0] + s * .17 * math.cos(a), y, BB[2] + s * .17 * math.sin(a))
            tube('crank', [(BB[0], y, BB[2]), tip], lambda t: .0105 - .003 * t, 'dark', 'props', steps=1, segments=10)
            box('pedal', (tip[0] - .032, y - (.05 if y < 0 else 0), tip[2] - .008), (tip[0] + .032, y + (.05 if y > 0 else 0), tip[2] + .008), 'dark', 'props', bevel=.003)
        for r, y in ((.052, -.032), (.044, -.036), (.036, -.040), (.028, -.044), (.021, -.048)):
            lathe('cog', [(0, 0), (r, 0), (r, .002), (0, .002)], 'steel', at=(0, y, 0), axis='y', segments=28)
        lathe('jockey', [(0, -.006), (.02, -.006), (.02, .006), (0, .006)], 'dark', 'props', at=(.02, -.045, -.085), axis='y', segments=18)
        tube('derailleur', [(.006, -.045, -.012), (.03, -.05, -.05), (.02, -.045, -.12)], .008, 'dark', 'props', steps=4, segments=8)
        tube('chain-top', [(0, -.045, .036), (BB[0], -.045, BB[2] + .097)], .0028, 'steel', steps=1, segments=6)
        tube('chain-low', [(.02, -.045, -.135), (BB[0], -.045, BB[2] - .097)], .0028, 'steel', steps=1, segments=6)
        # Bottles, because the river road is long.
        lathe('bottle', [(0, 0), (.034, 0), (.036, .006), (.036, .12), (.03, .135), (.031, .15), (.018, .158), (.012, .175), (0, .176)], 'enamel-white', 'props',
              at=Matrix.Translation((.52, 0, .075)) @ Matrix.Rotation(math.radians(44), 4, 'Y'), segments=24)
        for x in (.38, .74):
            tube('peg', [(x, -.03, .388 + (x - .285) * .127), (x, .16, .385 + (x - .285) * .127)], .014, 'oak', 'props', steps=1, segments=12)
            lathe('peg-plate', [(0, 0), (.04, 0), (.04, .014), (0, .014)], 'oak', 'props', at=(x, .16, .385 + (x - .285) * .127), axis='y', segments=24)
    # Forward is +y in the room, so the drive side faces the bench.
    turn = Matrix.Translation((LEFT + .168, 3.42, 1.60)) @ Matrix(((0, -1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    from kit import move
    move(g.parts, turn)
    anchor('a_about', (LEFT + .2, 3.9, 1.72))


def wheel(at):
    with group() as g:
        ring = lambda R, r, n=10: [(R + r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]
        lathe('tire', ring(.325, .0165), 'tire', 'props', axis='y', segments=64, smooth=80, weight=.6)
        lathe('sidewall', [(.3135, -.0148), (.309, -.0125), (.309, .0125), (.3135, .0148)], 'tanwall', 'props', axis='y', segments=64, weight=.5)
        lathe('rim', [(.309, -.0118), (.288, -.0085), (.283, 0), (.288, .0085), (.309, .0118)], 'dark', 'props', axis='y', segments=64, weight=.5)
        lathe('hub', [(0, -.046), (.009, -.046), (.010, -.034), (.021, -.032), (.021, -.029), (.012, -.024), (.012, .024), (.021, .029), (.021, .032), (.010, .034), (.009, .046), (0, .046)], 'steel', axis='y', segments=24)
        for k in range(28):
            a = 2 * math.pi * k / 28
            b = a + (.42 if k % 4 < 2 else -.42)
            s = 1 if k % 2 else -1
            tube('spoke', [(.02 * math.cos(b), s * .030, .02 * math.sin(b)), (.286 * math.cos(a), 0, .286 * math.sin(a))], .0009, 'steel', steps=1, segments=4, caps=False)
    g.place(at)
