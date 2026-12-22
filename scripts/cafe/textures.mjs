// Downloads the CC0 surface scans from Poly Haven and packs them for the web.
//   node scripts/cafe/textures.mjs
// Colour lands in RGB and roughness in alpha, so every surface is two requests at most.
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const out = path.resolve('public/cafe/textures')
await mkdir(out, { recursive: true })

// Name, scan, colour size, and relief size where it's deep enough to see.
const surfaces = {
  floor: ['herringbone_parquet', 1024, 1024],
  oak: ['oak_veneer_01', 1024],
  walnut: ['walnut_veneer_02', 512],
  brick: ['large_red_bricks', 1024, 1024],
  pavement: ['concrete_pavement', 1024, 512],
}
const headers = { 'User-Agent': 'cafe-build/1.0' }

async function image(url) {
  const response = await fetch(url, { headers })
  if (!response.ok) throw new Error(`${response.status} for ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

await Promise.all(Object.entries(surfaces).map(async ([name, [asset, size, normalSize]]) => {
  const files = await (await fetch(`https://api.polyhaven.com/files/${asset}`, { headers })).json()
  const pick = (...keys) => keys.map(key => files[key]?.['1k']?.jpg?.url).find(Boolean)
  const [color, rough, normal] = await Promise.all(
    [pick('Diffuse', 'diffuse', 'col'), pick('Rough', 'rough'), pick('nor_gl')].map(image))
  const alpha = await sharp(rough).resize(size, size).greyscale().toColourspace('b-w').raw().toBuffer()
  await sharp(color).resize(size, size).removeAlpha().joinChannel(alpha, { raw: { width: size, height: size, channels: 1 } })
    .webp({ quality: 80, alphaQuality: 70 }).toFile(path.join(out, `${name}.webp`))
  if (normalSize) await sharp(normal).resize(normalSize, normalSize).removeAlpha().webp({ quality: 84 }).toFile(path.join(out, `${name}-n.webp`))
  const { channels } = await sharp(color).stats()
  console.log(name, asset, channels.slice(0, 3).map(c => Math.round(c.mean)))
}))
