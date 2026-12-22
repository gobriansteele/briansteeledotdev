// Shoots the stills shown while the café loads, and the link-preview image.
//   node scripts/cafe/posters.mjs http://localhost:3000
// Needs Playwright with Chromium. It isn't a dependency of the site, so either
// install it yourself or set NODE_PATH to somewhere that has it.
import { createRequire } from 'node:module'
import sharp from 'sharp'

const { chromium } = createRequire(import.meta.url)('playwright')
const [site = 'http://localhost:3000', only = ''] = process.argv.slice(2)
const out = new URL('../../public/cafe/', import.meta.url).pathname
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

for (const light of ['day', 'evening']) for (const [shape, width, height] of [['', 1600, 900], ['-portrait', 810, 1440]]) {
  const name = `${shape}${light === 'evening' ? '-evening' : ''}`
  if (only && only !== `${light}${shape}`) continue
  const context = await browser.newContext({ viewport: { width, height } })
  await context.addInitScript(light => {
    localStorage.setItem('view', 'cafe')
    localStorage.setItem('light', light)
    sessionStorage.setItem('arrived', '1')
  }, light)
  const page = await context.newPage()
  // A June morning or dusk, with nothing to say about the weather.
  await page.clock.setFixedTime(new Date(light === 'day' ? '2026-06-20T10:08:00-05:00' : '2026-06-20T20:42:00-05:00'))
  await page.route('**/api/weather', route => route.fulfill({ json: null }))
  await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForSelector('canvas[data-live]', { state: 'attached', timeout: 120_000 })
  for (const [view, along] of [['street', 0], ['bar', 1]]) {
    const data = await page.evaluate(along => {
      const canvas = document.querySelector('canvas[data-live]')
      canvas.cafe.still(along, 12)
      return canvas.toDataURL('image/png')
    }, along)
    const png = Buffer.from(data.split(',')[1], 'base64')
    await sharp(png).webp({ quality: 78, effort: 6 }).toFile(`${out}${view}${name}.webp`)
    if (view === 'street' && !name) await sharp(png).resize(1200, 630, { position: 'top' }).jpeg({ quality: 86, mozjpeg: true }).toFile(`${out}card.jpg`)
    console.log(`${view}${name}`)
  }
  await context.close()
}
await browser.close()
