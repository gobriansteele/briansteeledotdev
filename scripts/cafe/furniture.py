"""Somewhere to sit: the booths, the long table, the club chairs and the record player."""
import math

from mathutils import Matrix, Vector

from kit import anchor, box, card, group, lathe, prism, rng, tube
from room import CEILING, LEFT, chair, cup, foliage, leaf_matrix, open_notebook, plant_pot, pothos, saucer

AISLE = -2.74  # Where the booths stop and the walkway starts.
BOOTHS = (1.83, 3.79)  # The middle of each booth's table.
SLEEVES = ('book-rust', 'book-green', 'book-cream', 'book-navy', 'book-mustard')


def tilted(at, angle, axis='X'):
    """Turns a part about a point instead of the origin."""
    return Matrix.Translation(at) @ Matrix.Rotation(math.radians(angle), 4, axis) @ Matrix.Translation(-Vector(at))


def bench(y, way):
    """Half a booth. `y` is the face of its back panel and `way` the direction you'd look."""
    x0, x1 = LEFT + .02, AISLE
    def part(name, a, b, c, d, u0, u1, mat, **kw):
        lo, hi = sorted((y + way * a, y + way * b))
        box(name, (u0, lo, c), (u1, hi, d), mat, 'props', **kw)
    part('booth-kick', .02, .40, 0, .08, x0, x1 - .03, 'dark', bevel=0, weight=.25)
    part('booth-base', 0, .45, .08, .37, x0, x1, 'enamel-green', bevel=.006, weight=.45)
    half = (x1 - x0) / 2
    for i in range(2):
        part('booth-seat', .06, .50, .36, .48, x0 + half * i + .004, x0 + half * (i + 1) - .004, 'leather', bevel=.036, segments=4, weight=.7)
    # Fluted backs, leaning just enough to settle into.
    count = 8
    for i in range(count):
        u0, u1 = x0 + (x1 - x0) * i / count, x0 + (x1 - x0) * (i + 1) / count
        part('booth-flute', .012, .115, .47, 1.10, u0 + .0015, u1 - .0015, 'leather', bevel=.046, segments=4, weight=.7, at=tilted((0, y, .47), way * 4))
    # The end panel, scooped so it never catches an elbow.
    scoop = [(.47 - .33 * math.sin(math.pi / 2 * i / 9), .52 + .50 * (1 - math.cos(math.pi / 2 * i / 9))) for i in range(10)]
    outline = [(0, 0), (.47, 0), *scoop, (.12, 1.12), (0, 1.12)]
    thick = .036
    turn = Matrix(((0, -way, 0, x1 if way > 0 else x1 + thick), (way, 0, 0, y), (0, 0, 1, 0), (0, 0, 0, 1)))
    prism('booth-end', outline, thick, 'enamel-green', 'props', bevel=.004, at=turn, weight=.7)


def booths():
    x0, x1 = LEFT + .005, AISLE + .036
    first, second = BOOTHS
    reach = .86  # From the middle of a table to the panel behind you.
    panels = ((first - reach - .05, first - reach), (first + reach, second - reach), (second + reach, second + reach + .05))
    for lo, hi in panels:
        box('booth-panel', (x0, lo, 0), (x1, hi, 1.12), 'enamel-green', 'props', bevel=.004, weight=.6)
        box('booth-cap', (x0, lo - .014, 1.12), (x1 + .014, hi + .014, 1.152), 'oak', 'props', bevel=.006, weight=.9, grain='x')
    # What you see of the first one from the street: raised panels and a row of green.
    y = panels[0][0]
    for i in range(3):
        a, b = x0 + (x1 - x0) * i / 3 + .045, x0 + (x1 - x0) * (i + 1) / 3 - .045
        box('booth-field', (a, y - .014, .16), (b, y + .002, 1.0), 'enamel-green', 'props', bevel=.011, segments=3, weight=.6)
    y = (panels[0][0] + panels[0][1]) / 2
    box('booth-trough', (x0 + .10, y - .05, 1.152), (x1 - .10, y + .05, 1.245), 'terracotta', 'props', bevel=.006, weight=.6)
    for i in range(7):
        stems('booth-green', (x0 + .17 + i * (x1 - x0 - .34) / 6, y, 1.235), 4, .19, 'leaf' if i % 2 else 'leaf-dark', .7)
    z = .75
    for y in BOOTHS:
        bench(y - reach, 1)
        bench(y + reach, -1)
        a, b = LEFT + .03, AISLE - .06
        box('booth-table', (a, y - .31, z - .028), (b, y + .31, z), 'marble', 'props', bevel=.005, weight=1.3)
        box('booth-band', (a, y - .3135, z - .024), (b + .0035, y + .3135, z - .006), 'brass', '', bevel=.002)
        lathe('booth-post', [(0, z - .028), (.11, z - .03), (.105, z - .04), (.032, z - .056), (.026, z - .1), (.026, .1), (.034, .06), (.17, .03), (.23, .016), (.23, 0), (0, 0)],
              'iron', at=(-3.18, y, 0), segments=28)
    # Someone's only just popped out.
    y = first
    for dx, dy, tone, turn in ((-3.22, -.17, 'mustard', 200), (-2.98, .19, 'cream', 20)):
        saucer((dx, y + dy, z), 'cream'); cup('booth', tone, (dx, y + dy, z + .006), turn=turn, weight=1.4)
    plate((-3.02, y - .13, z)); croissant((-3.02, y - .13, z + .012), 35)
    plate((-3.24, y + .13, z)); croissant((-3.235, y + .125, z + .012), -60, .82)
    box('novel', (-3.62, y - .06, z), (-3.49, y + .13, z + .022), 'book-navy', 'props', bevel=.002, at=tilted((-3.55, y, 0), 12, 'Z'))
    sugar((-3.72, y + .2, z))
    # Table for two: contact. One coffee's yours.
    y = second
    saucer((-3.10, y - .15, z), 'cream'); cup('talk-a', 'green', (-3.10, y - .15, z + .006), turn=70, weight=1.6)
    saucer((-3.06, y + .16, z), 'cream'); cup('talk-b', 'red', (-3.06, y + .16, z + .006), turn=-110, weight=1.6)
    lathe('bud-vase', [(0, 0), (.026, 0), (.034, .02), (.03, .055), (.012, .085), (.011, .11), (.015, .118)], 'ceramic-cream', 'props', at=(-3.42, y + .04, z), segments=24)
    stems('bud', (-3.42, y + .04, z + .1), 5, .17, 'leaf')
    sugar((-3.70, y - .16, z))
    anchor('a_contact', (-3.08, y, z + .05))


def plate(at, r=.088):
    lathe('plate', [(0, .004), (r * .6, .004), (r * .95, .011), (r, .013), (r * .97, .015), (r * .6, .008), (0, .008)], 'ceramic-cream', 'props', at=at, segments=32, weight=.8)


def croissant(at, turn, scale=1.0):
    with group() as g:
        arc = [(.052 * math.cos(math.radians(a)), .052 * math.sin(math.radians(a)) - .022, .021 - .000003 * (a - 90) ** 2 * .6) for a in range(10, 171, 20)]
        # Plump in the middle, with a ridge for every turn of the pastry.
        tube('croissant', arc, lambda t: .007 + .017 * math.sin(math.pi * t) ** .75 + .0022 * abs(math.sin(t * math.pi * 4.5)), 'dough', steps=5, segments=14)
    g.place(at, turn, scale)


def sugar(at):
    lathe('sugar', [(0, 0), (.032, 0), (.034, .004), (.034, .075), (.031, .082), (0, .082)], 'enamel-white', at=at, segments=24)
    lathe('sugar-cap', [(.034, .078), (.035, .092), (.018, .108), (.008, .112), (.007, .128), (0, .128)], 'steel', at=at, segments=24)


def stems(name, at, count, height, leaf, spread=.4):
    """A handful of cut greenery."""
    leaves, root = [], Vector(at)
    for i in range(count):
        a, lean = i * 2.4 + rng.uniform(-.3, .3), spread * rng.uniform(.4, 1)
        tall = height * rng.uniform(.75, 1.15)
        tip = root + Vector((math.cos(a) * lean * tall, math.sin(a) * lean * tall, tall))
        mid = root.lerp(tip, .5) + Vector((0, 0, tall * .08))
        tube(f'{name}-stem', [root, mid, tip], .0018, 'stem', steps=3, segments=5, caps=False)
        for k in range(6):
            t = .32 + .13 * k
            p = root.lerp(tip, t) + Vector((0, 0, tall * .08 * math.sin(math.pi * t)))
            s = height * .24 * rng.uniform(.8, 1.15)
            leaves.append((leaf_matrix(p, math.degrees(a) + (70 if k % 2 else -70) + rng.uniform(-20, 20), rng.uniform(-15, 35), rng.uniform(-25, 25)), s, s * .36, rng.random(), .8 + .2 * t, .4))
    foliage(name, leaves, leaf)


def long_table():
    """The table everybody ends up sharing."""
    x0, x1, y0, y1, z = .50, 1.24, 1.62, 3.86, .755
    box('share-top', (x0, y0, z - .042), (x1, y1, z), 'counter', 'props', bevel=.007, segments=3, weight=1.3, scale=1.05, grain='y')
    for y in (y0 + .16, y1 - .16):
        box('share-rail', (x0 + .10, y - .03, z - .11), (x1 - .10, y + .03, z - .043), 'oak', 'props', bevel=.004, weight=.4)
        for x, s in ((x0 + .12, -1), (x1 - .12, 1)):
            tube('share-leg', [(x, y, z - .06), (x + s * .05, y, 0)], lambda t: .031 - .010 * t, 'oak', steps=1, segments=14)
    mid = (x0 + x1) / 2
    box('share-stretcher', (mid - .02, y0 + .17, z - .10), (mid + .02, y1 - .17, z - .06), 'oak', 'props', bevel=.004, weight=.3, grain='y')
    for x, y, turn in ((x0 - .10, 2.16, 86), (x0 - .13, 3.24, 97), (x1 + .10, 2.36, -92), (x1 + .16, 3.38, -78)):
        chair((x, y, 0), turn)
    # A laptop mid-thought, the paper, and a jug of something green.
    with group() as g:
        box('laptop', (-.155, -.108, 0), (.155, .108, .011), 'steel', '', bevel=.003)
        box('laptop-keys', (-.135, -.035, .0108), (.135, .085, .0116), 'dark', '', bevel=0)
        lid = tilted((0, .108, .010), -16)
        box('laptop-lid', (-.155, .104, .012), (.155, .111, .222), 'steel', '', bevel=.003, at=lid)
        box('laptop-screen', (-.146, .1028, .020), (.146, .1042, .214), 'dark', '', bevel=0, at=lid)
    g.place((x0 + .19, 3.24, z), 93)
    saucer((x0 + .17, 2.92, z), 'green'); cup('share-a', 'green', (x0 + .17, 2.92, z + .006), turn=140, weight=1.2)
    open_notebook((x1 - .20, 2.36, z), 84)
    saucer((x1 - .16, 2.66, z), 'cream'); cup('share-b', 'mustard', (x1 - .16, 2.66, z + .006), turn=-30, weight=1.2)
    for k, (w, d, tone, turn) in enumerate(((.30, .22, 'paper', 8), (.295, .215, 'book-cream', 3))):
        box('newspaper', (mid - w / 2, 1.90 - d / 2, z + k * .009), (mid + w / 2, 1.90 + d / 2, z + .009 + k * .009), tone, 'props', bevel=.003, weight=.7, at=tilted((mid, 1.90, 0), turn, 'Z'))
    lathe('jug', [(0, 0), (.045, 0), (.062, .03), (.066, .07), (.05, .13), (.036, .165), (.040, .19), (.036, .19), (.032, .165), (0, .16)], 'ceramic-cream', 'props', at=(mid, 2.72, z), segments=32, weight=.8)
    stems('jug-green', (mid, 2.72, z + .16), 11, .34, 'leaf-dark', .5)
    plate((x0 + .20, 2.18, z)); croissant((x0 + .20, 2.18, z + .012), 110)
    saucer((x0 + .19, 1.95, z), 'cream'); cup('share-c', 'red', (x0 + .19, 1.95, z + .006), turn=70, weight=1.2)


def club_chair(at, turn):
    """Deep, green and hard to leave. Faces -y before it's turned."""
    hide = dict(segments=5, weight=.6)
    with group() as g:
        box('club-base', (-.37, -.35, .13), (.37, .36, .30), 'leather-green', 'props', bevel=.03, **hide)
        box('club-seat', (-.255, -.385, .28), (.255, .20, .44), 'leather-green', 'props', bevel=.055, **hide)
        lean = tilted((0, .26, .3), -9)
        box('club-back', (-.40, .22, .16), (.40, .41, .80), 'leather-green', 'props', bevel=.08, at=lean, **hide)
        box('club-cushion', (-.25, .10, .42), (.25, .26, .77), 'leather-green', 'props', bevel=.065, at=lean, **hide)
        for s in (-1, 1):
            lo, hi = sorted((s * .245, s * .415))
            box('club-arm', (lo, -.37, .14), (hi, .36, .58), 'leather-green', 'props', bevel=.074, **hide)
            for y in (-.30, .30):
                lathe('club-foot', [(0, 0), (.014, 0), (.024, .14), (0, .14)], 'walnut', at=(s * .32, y, 0), segments=14, scale=.3)
    g.place(at, turn)


def nook():
    """Two chairs in the second window, and nowhere to be."""
    card('nook-rug', [(1.02, 4.28, .006), (2.78, 4.28, .006), (2.78, 6.02, .006), (1.02, 6.02, .006)], 'rug', 'room', weight=.8)
    club_chair((2.30, 4.66, 0), -112)
    club_chair((2.32, 5.68, 0), -66)
    z = .40
    lathe('low-top', [(0, z), (.30, z), (.31, z - .008), (.30, z - .026), (0, z - .028)], 'walnut-dull', 'props', at=(1.56, 5.18, 0), segments=48, weight=1, scale=.6, flat=True)
    for k in range(3):
        a = math.radians(90 + 120 * k)
        tube('low-leg', [(1.56 + .15 * math.cos(a), 5.18 + .15 * math.sin(a), z - .02), (1.56 + .25 * math.cos(a), 5.18 + .25 * math.sin(a), 0)], lambda t: .017 - .006 * t, 'walnut', steps=1, segments=12, scale=.3)
    saucer((1.64, 5.08, z), 'cream'); cup('nook', 'red', (1.64, 5.08, z + .006), turn=-40, weight=1.2)
    for k, (tone, turn) in enumerate((('book-mustard', 24), ('book-cream', 10))):
        box('magazine', (1.38, 5.16, z + k * .008), (1.59, 5.43, z + .008 + k * .008), tone, 'props', bevel=.002, weight=.8, at=tilted((1.48, 5.3, 0), turn, 'Z'))
    fig((2.58, 6.40, 0), 1.72, 24)


def fig(at, tall, count):
    """A big-leaved floor plant."""
    x, y, _ = at
    lathe('floor-pot', [(0, 0), (.13, 0), (.165, .05), (.18, .27), (.176, .31), (.162, .31), (.158, .26), (0, .26)], 'terracotta', 'props', at=at, segments=36, weight=.5)
    lathe('floor-soil', [(0, .275), (.16, .27)], 'soil', 'props', at=at, segments=20, weight=.3)
    tube('fig-trunk', [(x, y, .26), (x + .015, y - .01, tall * .45), (x - .01, y + .005, tall * .78), (x, y, tall)], lambda t: .013 - .006 * t, 'stem', steps=4, segments=8)
    leaves = []
    for i in range(count):
        a, t = i * 137.5 + 40, i / count
        h = tall * (.38 + .64 * t)
        r = .09 + .19 * math.sin(math.pi * min(1, .3 + t * .75))
        tip = Vector((x + r * math.cos(math.radians(a)), y + r * math.sin(math.radians(a)), h))
        base = Vector((x, y, h - .14))
        tube('fig-petiole', [base, base.lerp(tip, .5) + Vector((0, 0, .03)), tip], .0033, 'stem', steps=2, segments=5, caps=False)
        leaves.append((leaf_matrix(tip, a, rng.uniform(5, 50), rng.uniform(-15, 15)), rng.uniform(.19, .27), rng.uniform(.07, .095), .1 + .3 * rng.random(), .6 + .4 * t, .25))
    foliage('fig-nook', leaves, 'leaf-dark')


def records():
    """A walnut console with something slow playing on it."""
    x0, x1, y0, y1, top = LEFT + .02, LEFT + .45, 4.98, 6.22, .70
    box('console', (x0, y0, .17), (x1 - .012, y1, top), 'walnut', 'props', bevel=.005, weight=.8, scale=1, grain='y')
    for k in range(3):
        a, b = y0 + (y1 - y0) * k / 3 + .012, y0 + (y1 - y0) * (k + 1) / 3 - .012
        box('console-door', (x1 - .014, a, .19), (x1, b, top - .022), 'walnut', 'props', bevel=.003, weight=1, scale=1, grain='y')
        lathe('console-knob', [(0, .02), (.010, .018), (.011, .010), (.005, .004), (.006, 0)], 'brass', at=Matrix.Translation((x1, b - .035, .46)) @ Matrix.Rotation(math.radians(90), 4, 'Y'), segments=16)
    for x in (x0 + .07, x1 - .08):
        for y, s in ((y0 + .12, -1), (y1 - .12, 1)):
            tube('console-leg', [(x, y, .18), (x, y + s * .035, 0)], lambda t: .017 - .007 * t, 'walnut', steps=1, segments=12, scale=.3)
    z, mid = top, (x0 + x1) / 2
    box('deck', (mid - .175, 5.25, z), (mid + .175, 5.67, z + .075), 'walnut-dull', 'props', bevel=.005, weight=1, grain='y')
    disc = (mid - .005, 5.425, z + .075)
    lathe('platter', [(0, .016), (.150, .016), (.152, .010), (.150, 0)], 'steel', at=disc, segments=48)
    lathe('record', [(0, .019), (.052, .019), (.056, .0186), (.147, .0186), (.148, .016)], 'dark', at=disc, segments=48)
    lathe('record-label', [(0, .0205), (.048, .0205), (.049, .019)], 'book-rust', at=disc, segments=32)
    tube('tonearm', [(mid - .125, 5.625, z + .118), (mid - .02, 5.60, z + .122), (mid + .055, 5.515, z + .102)], .0034, 'steel', steps=5, segments=10)
    lathe('tonearm-post', [(0, .05), (.012, .05), (.016, .03), (.022, .004), (.022, 0)], 'steel', at=(mid - .125, 5.625, z + .075), segments=20)
    for y in (5.115, 6.09):
        box('speaker', (mid - .10, y - .085, z), (mid + .10, y + .085, z + .285), 'walnut-dull', 'props', bevel=.004, weight=.7, grain='z')
        box('speaker-face', (mid + .10, y - .078, z + .007), (mid + .103, y + .078, z + .278), 'dark', '', bevel=0)
        for h, r in ((.10, .058), (.215, .027)):
            lathe('cone', [(r, .003), (r * 1.06, .007), (r * .96, .009), (r * .5, -.004), (r * .34, .004), (0, .009)], 'iron', at=Matrix.Translation((mid + .103, y, z + h)) @ Matrix.Rotation(math.radians(90), 4, 'Y'), segments=28)
    for y in (5.735, 5.985):
        box('crate-end', (mid - .165, y - .006, z), (mid + .165, y + .006, z + .16), 'oak', 'props', bevel=.002, weight=.6, grain='x')
    box('crate-front', (mid + .155, 5.735, z), (mid + .165, 5.985, z + .13), 'oak', 'props', bevel=.002, weight=.7, grain='y')
    for k in range(11):
        y = 5.752 + k * .019
        box('sleeve', (mid - .155, y, z + .004), (mid + .150, y + .0045, z + .309), SLEEVES[(k * 3 + k // 4) % 5], 'props', bevel=0, weight=.4, at=tilted((0, y, z), 5 + (k % 3), 'X'))
    root = plant_pot((mid - .01, 5.115, z + .285), r=.046, h=.078, mat='ceramic-mustard', saucer_=False)
    pothos('pothos-deck', root, [
        [(root.x + .02, root.y - .02, root.z), (root.x + .08, root.y - .05, root.z), (root.x + .125, root.y - .06, root.z - .12), (root.x + .12, root.y - .07, root.z - .30)],
        [(root.x + .02, root.y + .02, root.z), (root.x + .09, root.y + .05, root.z - .01), (root.x + .125, root.y + .07, root.z - .16)],
    ], crown=12, spread=.085, size=.056, avoid_back=False, front=0)


def umbrellas():
    x, y = -1.50, .30
    lathe('umbrella-stand', [(0, 0), (.095, 0), (.10, .01), (.10, .44), (.105, .45), (.096, .45), (.092, .43), (.092, .02), (0, .02)], 'brass', at=(x, y, 0), segments=36)
    for dx, dy, tone, lean in ((-.03, .02, 'book-navy', 7), (.035, -.01, 'ceramic-mustard', -8)):
        foot = Vector((x + dx * .5, y + dy, .03))
        way = Vector((math.sin(math.radians(lean)), .03, math.cos(math.radians(lean))))
        tube('umbrella', [foot + way * d for d in (0, .1, .35, .60, .66)], lambda t: .006 + .030 * math.sin(math.pi * min(1, t * .85 + .08)) ** .8, tone, steps=4, segments=12)
        top = foot + way * .66
        tube('umbrella-grip', [top - way * .03, top + way * .13, top + way * .19 + Vector((.02, 0, 0)), top + way * .18 + Vector((.05, 0, 0)), top + way * .13 + Vector((.058, 0, 0))], .0085, 'walnut', steps=4, segments=10, scale=.2)


def furnish():
    booths()
    long_table()
    nook()
    records()
    umbrellas()
