// Shoots the stills shown while the café loads, and the link-preview image.
//   node scripts/cafe/posters.mjs http://localhost:3000 [summer-day|fall-portrait-evening|…]
// Needs Playwright with Chromium. It isn't a dependency of the site, so either
// install it yourself or set NODE_PATH to somewhere that has it.
import { createRequire } from 'node:module'
import sharp from 'sharp'

const { chromium } = createRequire(import.meta.url)('playwright')
const [site = 'http://localhost:3000', only = ''] = process.argv.slice(2)
const out = new URL('../../public/cafe/', import.meta.url).pathname
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

// Spring borrows summer's: both are green, and nobody will count the blossoms.
const seasons = [['summer', '2026-06-20', '20:42:00-05:00'], ['fall', '2026-10-12', '18:34:00-05:00'], ['winter', '2026-12-20', '18:05:00-06:00']]

for (const [season, date, dusk] of seasons) for (const light of ['day', 'evening']) for (const [shape, width, height] of [['', 1600, 900], ['-portrait', 810, 1440]]) {
  const name = `${shape}${season === 'summer' ? '' : `-${season}`}${light === 'evening' ? '-evening' : ''}`
  if (only && only !== `${season}${shape}-${light}`) continue
  const context = await browser.newContext({ viewport: { width, height } })
  await context.addInitScript(light => {
    localStorage.setItem('view', 'cafe')
    localStorage.setItem('light', light)
    sessionStorage.setItem('arrived', '1')
  }, light)
  const page = await context.newPage()
  // A morning or a dusk, with nothing to say about the weather.
  await page.clock.setFixedTime(new Date(`${date}T${light === 'day' ? `10:08:00${dusk.slice(8)}` : dusk}`))
  await page.route('**/api/weather', route => route.fulfill({ json: null }))
  await page.goto(`${site}/?season=${season}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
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
