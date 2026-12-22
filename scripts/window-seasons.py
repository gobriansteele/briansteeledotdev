"""Repaints the view through the painting's window for fall and winter.

    pip install pillow numpy scipy
    python scripts/window-seasons.py

The paintings are of a summer day and a summer evening. This finds the leaves
behind the glass and turns them, or takes them down and paints what's behind:
snow, rooftops and bare branches. Only the glass is written, with the same mask
that keeps the weather behind the frame (scripts/window-glass.mjs), so each
patch in public/window/ sits over the painting like a transparency."""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import binary_closing, binary_dilation, gaussian_filter, label, maximum_filter, zoom

PUBLIC = Path(__file__).resolve().parent.parent / 'public'
# Painting, mask, the mask's corner in the painting, and the y in the patch where trees begin.
VIEWS = {
    '': ('coffee-bar', 'window-glass.png', (1426, 30), 350, 1.0),
    '-portrait': ('coffee-bar-portrait', 'window-glass-portrait.png', (905, 100), 630, .62),
}
UP = 4


def noise(shape, scale, seed, octaves=3):
    rng, out, total = np.random.default_rng(seed), np.zeros(shape), 0
    for o in range(octaves):
        step = max(2, scale / 2 ** o)
        grid = rng.random((int(shape[0] / step) + 4, int(shape[1] / step) + 4))
        big = zoom(grid, step, order=3)[:shape[0], :shape[1]]
        out += big * .5 ** o
        total += .5 ** o
    return np.clip(out / total, 0, 1)


def ramp(t, stops):
    at = [s[0] for s in stops]
    return np.stack([np.interp(t, at, [s[1][c] for s in stops]) for c in range(3)], -1)


def leaves(day, top):
    """Where the daylight painting has foliage. The evening one was painted over the
    same drawing, but its leaves are as blue as its towers, so ask the easy one."""
    r, g, b = day[..., 0], day[..., 1], day[..., 2]
    y = np.arange(day.shape[0])[:, None]
    # Stone and shingle are warm but pale; leaves are yellow, or greener than they're red.
    found = ((b < g * .66) & (g > r * .80) | (g > r * 1.08) & (g > b * 1.02)) & (y > top)
    # Fill the shadows between leaves, and drop specks of moss on the masonry.
    found = binary_closing(found, iterations=2)
    for value, least in ((False, 90), (True, 60)):
        parts, count = label(found == value)
        sizes = np.bincount(parts.ravel())
        small = np.isin(parts, np.flatnonzero(sizes < least)) & (found == value)
        found = np.where(small, not value, found)
    return found & (y > top)


def fall(a, leaf, evening, seed):
    mask = gaussian_filter(leaf.astype(float), .6)
    light = a @ [.30, .59, .11]
    lo, hi = np.percentile(light[mask > .5], [2, 98])
    t = np.clip((light - lo) / (hi - lo), 0, 1)
    which = np.clip((noise(light.shape, 62, seed) - .5) * 2.4 + .5, 0, 1)
    red = ramp(t, [(0, (62, 18, 20)), (.35, (150, 42, 24)), (.7, (222, 88, 36)), (1, (250, 150, 66))])
    orange = ramp(t, [(0, (74, 32, 16)), (.35, (172, 78, 22)), (.7, (236, 140, 34)), (1, (255, 206, 96))])
    gold = ramp(t, [(0, (70, 52, 18)), (.35, (158, 112, 26)), (.7, (236, 184, 46)), (1, (255, 232, 122))])
    w = which[..., None]
    color = np.where(w < .5, red + (orange - red) * w * 2, orange + (gold - orange) * (w * 2 - 1))
    if evening:
        color = color * ramp(t, [(0, (.34, .36, .72)), (.5, (.44, .40, .58)), (1, (.80, .64, .52))])
    m = mask[..., None]
    return a * (1 - m) + color * m


def branches(draw, at, way, length, width, depth, rng, color, snow):
    x, y = at
    for _ in range(3):
        way += rng.uniform(-.16, .16)
        nx, ny = x + math.cos(way) * length / 3, y - math.sin(way) * length / 3
        draw.line([(x, y), (nx, ny)], fill=color, width=max(1, round(width)))
        if snow and width > 1.6 and abs(math.cos(way)) > .35:
            lift = width * .42
            draw.line([(x, y - lift), (nx, ny - lift)], fill=snow, width=max(1, round(width * .42)))
        x, y, width = nx, ny, width * .88
        if depth and rng.random() < .95:
            side = rng.choice((-1, 1))
            branches(draw, (x, y), way + side * rng.uniform(.38, .85), length * rng.uniform(.52, .72), width * .62, depth - 1, rng, color, snow)
    if depth:
        for side in (-1, 1):
            branches(draw, (x, y), way + side * rng.uniform(.18, .5), length * rng.uniform(.58, .74), width * .72, depth - 1, rng, color, snow)


def winter(a, leaf, top, evening, seed, size):
    h, w = a.shape[:2]
    y = np.arange(h)[:, None] * np.ones((1, w))
    r, b = a[..., 0], a[..., 2]
    gone = np.clip(gaussian_filter(binary_dilation(leaf).astype(float), .7) * 1.3, 0, 1)[..., None]
    drift = noise((h, w), 46, seed) * .6 + noise((h, w), 15, seed + 1) * .4
    if evening:
        ground = ramp(np.clip(drift * 1.5 - .25, 0, 1), [(0, (44, 46, 92)), (.5, (72, 74, 134)), (1, (122, 116, 178))])
        wood, tip, snow, far = (30, 24, 44), (38, 30, 54), (128, 124, 186), np.array((52, 44, 82))
    else:
        ground = ramp(np.clip(drift * 1.5 - .25, 0, 1), [(0, (176, 194, 222)), (.5, (214, 226, 242)), (1, (248, 250, 254))])
        wood, tip, snow, far = (84, 60, 50), (118, 90, 78), (250, 252, 255), np.array((150, 146, 160))
    # The woods along the river, from too far off to count the trees.
    woods = np.clip(1 - np.abs(y - (top + 62 * size)) / (46 * size), 0, 1) * np.clip(noise((h, w), 7, seed + 2, 2) * 2.2 - .5, 0, 1)
    ground = ground * (1 - woods[..., None] * .8) + far * woods[..., None] * .8
    out = a * (1 - gone) + ground * gone
    # Snow on the roofs that stay: the flat brown tops, not the walls.
    roof = gaussian_filter(((r > b * (1.0 if evening else 1.1)) & (a.max(-1) < (150 if evening else 228)) & (y > top + 62 * size) & (gone[..., 0] < .3)).astype(float), .8)[..., None]
    lid = np.array((104, 100, 160) if evening else (238, 243, 252))
    out = out * (1 - roof * .62) + lid * roof * .62

    sheet = Image.new('RGBA', (w * UP, h * UP))
    rng = random.Random(seed)
    trees = []
    for i in range(round(26 * max(.5, w / 246))):
        d = rng.random()
        trees.append((d, rng.uniform(-.05, 1.05) * w, top + 70 * size + d * (h - top - 76 * size) + rng.uniform(-6, 6)))
    for d, x, base in sorted(trees):
        tall = (26 + d * 54) * size
        shade = tuple(int(t + (o - t) * d) for t, o in zip(tuple(int(v) for v in far) if d < .3 else tip, wood))
        layer = ImageDraw.Draw(sheet)
        branches(layer, (x * UP, base * UP), math.pi / 2 + rng.uniform(-.08, .08), tall * .55 * UP, (1.0 + d * 3.4) * size * UP * .8, 4 if d > .3 else 3, rng, (*shade, 255), (*snow, 255) if d > .45 else None)
    sheet = np.asarray(sheet.resize((w, h), Image.LANCZOS)).astype(float)
    paint = sheet[..., 3:] / 255
    out = out * (1 - paint) + sheet[..., :3] * paint
    if evening:
        # Someone has already wound lights round the nearest ones.
        glow = np.zeros((h, w))
        for _ in range(round(70 * max(.4, w / 246))):
            gx, gy = rng.randrange(w), int(rng.uniform(top + 90 * size, h - 1))
            if paint[gy, gx, 0] > .35:
                glow[gy, gx] = 1
        halo = gaussian_filter(glow, 2.2) * 14 + gaussian_filter(glow, .7) * 4
        out = out + np.clip(halo, 0, 1)[..., None] * np.array((255, 186, 92)) * .85
    return out


for shape, (painting, mask, (x, y), top, size) in VIEWS.items():
    glass = Image.open(PUBLIC / mask).getchannel('A')
    leaf = None
    for light in ('', '-evening'):
        name = painting + light if not shape else f'coffee-bar{shape}{light}'
        whole = Image.open(PUBLIC / f'{name}.webp').convert('RGB')
        # The evening paintings are a pixel short; stretch them the way the page does.
        whole = whole.resize((1672, 941) if not shape else (941, 1672), Image.LANCZOS)
        view = np.asarray(whole.crop((x, y, x + glass.width, y + glass.height))).astype(float)
        if leaf is None:
            leaf = leaves(view, top)
        for season in ('fall', 'winter'):
            made = fall(view, leaf, bool(light), 5) if season == 'fall' else winter(view, leaf, top, bool(light), 11, size)
            patch = Image.fromarray(np.clip(made, 0, 255).astype(np.uint8)).convert('RGBA')
            # Nothing above the treetops changes, so leave the sky to the painting.
            fade = np.clip((np.arange(glass.height) - top + 4) / 4, 0, 1)[:, None]
            # The mask stops just short of the frame. Leaves right up against it have to turn too.
            alpha = np.asarray(glass).astype(float)
            alpha = np.where(binary_dilation(leaf, iterations=2), maximum_filter(alpha, 5), alpha)
            patch.putalpha(Image.fromarray((gaussian_filter(alpha, .4) * fade).astype(np.uint8)))
            patch.save(PUBLIC / 'window' / f'{season}{shape}{light}.webp', quality=84, alpha_quality=90, method=6)
            print(season + shape + light, patch.size)
