// Builds the mask that keeps the home page's weather on the window glass:
// everything inside the window opening that is neither wood frame nor pothos
// leaf. Re-run if the paintings change (a preview goes to the temp folder):
//
//   node scripts/window-glass.mjs public/coffee-bar.webp public/window-glass.png 1426 30 246 585 245 551 577
//   node scripts/window-glass.mjs public/coffee-bar-portrait.webp public/window-glass-portrait.png 905 100 36 900 330 876 880
//
// Arguments: source, output, then the opening's left, top, width and height in
// source pixels, the y above which yellow-green counts as leaf, not trees, and
// the sill's top edge as its y at the box's left and right, within the box.
// The same box, as percentages, positions .weather in CoffeeBar.module.css.
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
const sharp = createRequire(import.meta.url)('sharp')
const [src, out, x0, y0, w, h, leafLimit, sillLeft, sillRight] = process.argv.slice(2).map((v, i) => (i < 2 ? v : Number(v)))

const { data, info } = await sharp(src).extract({ left: x0, top: y0, width: w, height: h })
  .removeAlpha().raw().toBuffer({ resolveWithObject: true })
const mask = Buffer.alloc(w * h)
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const i = (y * w + x) * info.channels
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
    const wood = r > g * 1.22 && g > b * 1.25
    const leaf = y + y0 < leafLimit && g > b * 1.35 && r > b * 1.15
    mask[y * w + x] = leaf ? 0 : wood ? 1 : 255
  }
}
// The frame is made of long straight bars. Wood-coloured pixels that are not
// part of a long horizontal or vertical run are roofs and brick outside.
const BAR = 70
const run = new Uint16Array(w * h)
for (let y = 0; y < h; y++) {
  for (let x = 0, from = 0; x <= w; x++) {
    if (x < w && mask[y * w + x] === 1) continue
    for (let i = from; i < x; i++) run[y * w + i] = x - from
    from = x + 1
  }
}
for (let x = 0; x < w; x++) {
  for (let y = 0, from = 0; y <= h; y++) {
    if (y < h && mask[y * w + x] === 1) continue
    for (let i = from; i < y; i++) run[i * w + x] = Math.max(run[i * w + x], y - from)
    from = y + 1
  }
}
for (let i = 0; i < w * h; i++) if (mask[i] === 1) mask[i] = run[i] >= Math.min(BAR, w * 0.4) ? 0 : 255
// The sill is lit too unevenly to classify, so it is given as a line instead.
for (let x = 0; x < w; x++) {
  const top = Math.round(sillLeft + ((sillRight - sillLeft) * x) / (w - 1))
  for (let y = Math.max(0, top); y < h; y++) mask[y * w + x] = 0
}

// Pull the glass back from the frame so no haze lands on its lit edges.
function shrink(px) {
  for (let pass = 0; pass < px; pass++) {
    const from = Buffer.from(mask)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (from[i] && ((x > 0 && !from[i - 1]) || (x < w - 1 && !from[i + 1]) || (y > 0 && !from[i - w]) || (y < h - 1 && !from[i + w]))) mask[i] = 0
    }
  }
}
shrink(1)

// Warm roofs, brick and autumn foliage read as "wood", and sill highlights read
// as "glass". Real frame and real panes are big connected shapes, so flip any
// island smaller than the limits below to match its surroundings.
function flipIslands(value, limit) {
  const seen = new Uint8Array(w * h)
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || mask[start] !== value) continue
    const island = [start]
    seen[start] = 1
    for (let n = 0; n < island.length; n++) {
      const at = island[n], x = at % w
      for (const next of [at - w, at + w, x > 0 ? at - 1 : -1, x < w - 1 ? at + 1 : -1]) {
        if (next < 0 || next >= w * h || seen[next] || mask[next] !== value) continue
        seen[next] = 1
        island.push(next)
      }
    }
    if (island.length < limit) for (const at of island) mask[at] = 255 - value
  }
}
flipIslands(0, w * h * 0.02)
flipIslands(255, w * h * 0.012)

const soft = await sharp(mask, { raw: { width: w, height: h, channels: 1 } })
  .median(9).blur(1.2).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true })
const step = soft.info.channels
const rgba = Buffer.alloc(w * h * 4, 255)
for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = soft.data[i * step]
await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toFile(out)
// Preview: glass painted magenta over the source crop.
const paint = Buffer.alloc(w * h * 4)
for (let i = 0; i < w * h; i++) paint.set([255, 0, 255, soft.data[i * step] * .7], i * 4)
const check = join(tmpdir(), basename(out, '.png') + '-check.png')
await sharp(src).extract({ left: x0, top: y0, width: w, height: h })
  .composite([{ input: paint, raw: { width: w, height: h, channels: 4 } }])
  .png().toFile(check)
console.log('Preview: ' + check)
