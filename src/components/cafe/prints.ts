import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import { experience } from '@/data'
import type { Coffee } from '@/lib/queries/coffee'
import { outlook, type Weather } from '@/lib/weather'

/** Everything in the café that is lettered, printed or drawn. It is all painted
 *  on canvas in the page, so the menu is Brian's actual experience, the bag is
 *  the coffee he set this week, and the A-board knows the weather. */
type Pen = CanvasRenderingContext2D
interface Fonts { display: string, body: string, hand: string }

async function loadFonts(): Promise<Fonts> {
  const root = getComputedStyle(document.documentElement)
  const family = (name: string) => root.getPropertyValue(name).trim() || 'Georgia'
  const fonts = { display: family('--font-display'), body: family('--font-body'), hand: family('--font-hand') }
  await Promise.all([
    document.fonts.load(`600 40px ${fonts.display}`), document.fonts.load(`600 40px ${fonts.body}`), document.fonts.load(`600 40px ${fonts.hand}`),
  ]).catch(() => {})
  return fonts
}

function canvas(width: number, height: number, draw: (pen: Pen, width: number, height: number) => void) {
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  const pen = element.getContext('2d')!
  draw(pen, width, height)
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  texture.anisotropy = 8
  return Object.assign(texture, {
    redraw(next: (pen: Pen, width: number, height: number) => void) {
      pen.setTransform(1, 0, 0, 1, 0, 0)
      pen.globalAlpha = 1
      pen.clearRect(0, 0, width, height)
      next(pen, width, height)
      texture.needsUpdate = true
    },
  })
}

/** Gold leaf the way sign painters lay it: outlined and drop-shaded in dark
 *  green, so it reads against a bright room as well as a dim one. */
function gilded(pen: Pen, weight: number, letter: () => void) {
  const leaf = pen.fillStyle
  pen.lineJoin = 'round'
  pen.strokeStyle = pen.fillStyle = '#0f3a2e'
  pen.lineWidth = weight
  const fill = pen.fillText.bind(pen)
  pen.fillText = (value, x, y) => {
    pen.strokeText(value, x, y)
    pen.strokeText(value, x - weight * .55, y + weight * .55)
  }
  letter()
  pen.fillText = fill
  pen.fillStyle = leaf
  letter()
}

/** A tiny seeded generator, so the hand-drawn things are drawn the same way twice. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

function text(pen: Pen, value: string, x: number, y: number, font: string, { align = 'center', spacing = 0, max }: { align?: CanvasTextAlign, spacing?: number, max?: number } = {}) {
  pen.font = font
  pen.textAlign = align
  pen.letterSpacing = `${spacing}px`
  if (max) {
    const width = pen.measureText(value).width
    if (width > max) pen.font = font.replace(/(\d+(?:\.\d+)?)px/, (_, size) => `${Number(size) * max / width}px`)
  }
  pen.fillText(value, x + (align === 'center' ? spacing / 2 : 0), y)
  pen.letterSpacing = '0px'
}

function wrap(pen: Pen, value: string, max: number) {
  const lines: string[] = []
  let line = ''
  for (const word of value.split(' ')) {
    if (line && pen.measureText(`${line} ${word}`).width > max) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  return [...lines, line]
}

function chalk(pen: Pen, width: number, height: number, ground = '#232a27') {
  const random = seeded(4)
  pen.fillStyle = ground
  pen.fillRect(0, 0, width, height)
  // Last week's menu, not quite wiped off.
  for (let i = 0; i < 46; i++) {
    const x = random() * width, y = random() * height, r = 60 + random() * 260
    const smear = pen.createRadialGradient(x, y, 0, x, y, r)
    smear.addColorStop(0, `rgba(220,226,214,${.012 + random() * .03})`)
    smear.addColorStop(1, 'rgba(220,226,214,0)')
    pen.fillStyle = smear
    pen.fillRect(x - r, y - r * .6, r * 2, r * 1.2)
  }
}

/** Knocks small gaps out of whatever is drawn, the way chalk skips. */
function dusty(pen: Pen, width: number, height: number, ground: string, amount = 5200) {
  const random = seeded(9)
  pen.fillStyle = ground
  for (let i = 0; i < amount; i++) {
    pen.globalAlpha = .25 + random() * .5
    pen.fillRect(random() * width, random() * height, 1 + random() * 2.2, 1 + random() * 1.6)
  }
  pen.globalAlpha = 1
}

function drawBoard(fonts: Fonts) {
  // One line per company, however many hats were worn there.
  const jobs: { company: string, from: string, to: string, role: string }[] = []
  for (const { company, startDate, endDate, role } of experience) {
    const last = jobs.at(-1)
    if (last?.company === company) last.from = startDate
    else jobs.push({ company, from: startDate, to: endDate, role })
  }
  return (pen: Pen, width: number, height: number) => {
    chalk(pen, width, height)
    pen.fillStyle = '#f4ecd8'
    text(pen, 'Work', width / 2, 128, `660 118px ${fonts.display}`)
    pen.strokeStyle = '#e8a45c'
    pen.lineWidth = 5
    pen.lineCap = 'round'
    pen.beginPath()
    for (const side of [-1, 1]) {
      pen.moveTo(width / 2 + side * 190, 92)
      pen.bezierCurveTo(width / 2 + side * 260, 62, width / 2 + side * 330, 124, width / 2 + side * 420, 88)
    }
    pen.stroke()
    const top = 232, step = (height - top - 40) / jobs.length
    jobs.forEach((job, i) => {
      const y = top + i * step, left = 110, right = width - 110
      pen.fillStyle = '#f7efdc'
      text(pen, job.company, left, y, `640 66px ${fonts.display}`, { align: 'left' })
      const nameEnd = left + pen.measureText(job.company).width + 26
      pen.fillStyle = '#efb06a'
      text(pen, `${job.from} – ${job.to === 'Present' ? 'now' : job.to}`, right, y, `650 62px ${fonts.hand}`, { align: 'right' })
      const yearsStart = right - pen.measureText(`${job.from} – ${job.to === 'Present' ? 'now' : job.to}`).width - 26
      pen.fillStyle = 'rgba(244,236,216,.42)'
      for (let x = nameEnd; x < yearsStart; x += 19) pen.fillRect(x, y - 6, 5, 5)
      pen.fillStyle = 'rgba(214,226,212,.82)'
      text(pen, job.role, left + 4, y + 47, `600 45px ${fonts.hand}`, { align: 'left', max: right - left })
    })
    dusty(pen, width, height, '#232a27')
  }
}

function drawAboard(fonts: Fonts, weather: Weather) {
  return (pen: Pen, width: number, height: number) => {
    chalk(pen, width, height)
    pen.fillStyle = '#efb06a'
    text(pen, weather ? 'Right now it’s' : 'Psst,', width / 2, 118, `650 74px ${fonts.hand}`)
    pen.fillStyle = '#f7efdc'
    if (weather) {
      text(pen, `${weather.temp}°`, width / 2 + 22, 322, `680 214px ${fonts.display}`)
      text(pen, `& ${weather.sky}`, width / 2, 408, `650 82px ${fonts.hand}`, { max: width - 60 })
    } else {
      text(pen, 'the machine’s', width / 2, 270, `660 92px ${fonts.display}`, { max: width - 50 })
      text(pen, 'warm.', width / 2, 370, `660 110px ${fonts.display}`)
    }
    pen.strokeStyle = 'rgba(232,164,92,.9)'
    pen.lineWidth = 5
    pen.lineCap = 'round'
    pen.beginPath()
    pen.moveTo(90, 462)
    pen.bezierCurveTo(190, 440, 320, 486, width - 90, 456)
    pen.stroke()
    pen.fillStyle = '#d9e4d5'
    pen.font = `640 64px ${fonts.hand}`
    wrap(pen, weather ? outlook(weather) : 'Come on in and pull a shot.', width - 80).forEach((line, i) => text(pen, line, width / 2, 548 + i * 64, `640 64px ${fonts.hand}`))
    dusty(pen, width, height, '#232a27', 2600)
  }
}

function drawBag(fonts: Fonts, coffee: Coffee | null) {
  return (pen: Pen, width: number, height: number) => {
    const sky = pen.createLinearGradient(0, 0, 0, height)
    sky.addColorStop(0, '#f6dfb4')
    sky.addColorStop(.42, '#f7c98b')
    sky.addColorStop(.7, '#f3a566')
    pen.fillStyle = sky
    pen.fillRect(0, 0, width, height)
    pen.fillStyle = '#e4591c'
    pen.beginPath()
    pen.arc(width * .60, height * .47, width * .155, 0, Math.PI * 2)
    pen.fill()
    const random = seeded(12)
    const ridge = (y: number, tall: number, color: string, seed: number) => {
      pen.fillStyle = color
      pen.beginPath()
      pen.moveTo(0, height)
      for (let x = 0; x <= width; x += 6) {
        const t = x / width
        pen.lineTo(x, y - tall * (.5 + .5 * Math.sin(t * 5.2 + seed)) * (.6 + .4 * Math.sin(t * 11 + seed * 2.3)) - Math.sin(t * 34 + seed) * 2.5)
      }
      pen.lineTo(width, height)
      pen.fill()
    }
    ridge(height * .62, 74, '#e98a4a', 1)
    ridge(height * .68, 82, '#7f9c86', 3.1)
    ridge(height * .75, 70, '#4c7c6c', 5.3)
    ridge(height * .83, 46, '#d9642a', 2.2)
    pen.fillStyle = '#17392f'
    for (let i = 0; i < 26; i++) {
      const x = random() * width, tall = 44 + random() * 78, base = height * (.80 + random() * .09)
      for (let k = 0; k < 5; k++) {
        const w = tall * (.10 + k * .052), y = base - tall + k * tall * .19
        pen.beginPath()
        pen.moveTo(x, y)
        pen.lineTo(x - w, y + tall * .29)
        pen.lineTo(x + w, y + tall * .29)
        pen.fill()
      }
    }
    ridge(height * .95, 34, '#c9501d', 4.1)
    pen.fillStyle = '#43220f'
    if (coffee?.name) {
      if (coffee.roaster) text(pen, coffee.roaster.toUpperCase(), width / 2, 58, `700 25px ${fonts.body}`, { spacing: 3, max: width - 50 })
      pen.font = `690 62px ${fonts.display}`
      const lines = wrap(pen, coffee.name, width - 60).slice(0, 2)
      lines.forEach((line, i) => text(pen, line, width / 2, 124 + i * 60, `690 ${lines.length > 1 ? 54 : 62}px ${fonts.display}`, { max: width - 50 }))
    } else {
      text(pen, 'Espresso', width / 2, 108, `690 82px ${fonts.display}`, { max: width - 60 })
      text(pen, 'WHOLE BEAN', width / 2, 152, `700 24px ${fonts.body}`, { spacing: 5 })
    }
  }
}

function drawClock(fonts: Fonts) {
  return (pen: Pen, width: number) => {
    const c = width / 2
    pen.fillStyle = '#f7ecd6'
    pen.fillRect(0, 0, width, width)
    pen.translate(c, c)
    for (let i = 0; i < 60; i++) {
      pen.save()
      pen.rotate(i * Math.PI / 30)
      pen.fillStyle = '#2c1c11'
      pen.fillRect(i % 5 ? -1.5 : -4, -c * .92, i % 5 ? 3 : 8, i % 5 ? 14 : 30)
      pen.restore()
    }
    pen.fillStyle = '#2c1c11'
    pen.textBaseline = 'middle'
    for (let i = 1; i <= 12; i++) {
      const a = i * Math.PI / 6
      text(pen, String(i), Math.sin(a) * c * .70, -Math.cos(a) * c * .70 + 3, `640 58px ${fonts.display}`)
    }
    pen.fillStyle = '#a33816'
    text(pen, 'MINNEAPOLIS', 0, c * .33, `700 19px ${fonts.body}`, { spacing: 3 })
  }
}

function drawDial(fonts: Fonts, labels: number[]) {
  return (pen: Pen, width: number) => {
    const c = width / 2, ticks = (labels.length - 1) * 5
    const face = pen.createRadialGradient(c, c * .8, 0, c, c, c)
    face.addColorStop(0, '#fff7e4')
    face.addColorStop(.8, '#f6e7c9')
    face.addColorStop(1, '#d9bf96')
    pen.fillStyle = face
    pen.fillRect(0, 0, width, width)
    pen.translate(c, c)
    pen.fillStyle = '#20150c'
    for (let i = 0; i <= ticks; i++) {
      pen.save()
      pen.rotate((260 * i / ticks - 130) * Math.PI / 180)
      pen.fillRect(i % 5 ? -2 : -3.5, -c * .90, i % 5 ? 4 : 7, i % 5 ? 20 : 36)
      pen.restore()
    }
    pen.textBaseline = 'middle'
    labels.forEach((label, i) => {
      const a = (260 * i / (labels.length - 1) - 130) * Math.PI / 180
      text(pen, String(label), Math.sin(a) * c * .62, -Math.cos(a) * c * .62, `700 ${labels.length > 5 ? 48 : 56}px ${fonts.body}`)
    })
    text(pen, 'bar', 0, c * .66, `700 44px ${fonts.body}`)
  }
}

const fascia = (fonts: Fonts, ground: string) => (pen: Pen, width: number, height: number) => {
  pen.fillStyle = ground
  pen.fillRect(0, 0, width, height)
  pen.fillStyle = gold(pen, 20, 110)
  text(pen, 'Brian Steele', width / 2, 102, `690 112px ${fonts.display}`, { spacing: 2 })
  const reach = pen.measureText('Brian Steele').width / 2 + 60
  pen.textBaseline = 'middle'
  text(pen, 'ESPRESSO', width / 2 - reach - 200, 70, `700 42px ${fonts.body}`, { spacing: 12 })
  text(pen, 'ESSAYS', width / 2 + reach + 170, 70, `700 42px ${fonts.body}`, { spacing: 12 })
}

function gold(pen: Pen, top: number, bottom: number) {
  const leaf = pen.createLinearGradient(0, top, 0, bottom)
  leaf.addColorStop(0, '#ffe9ae')
  leaf.addColorStop(.45, '#e9b655')
  leaf.addColorStop(.55, '#c98f32')
  leaf.addColorStop(1, '#f0c46a')
  return leaf
}

/** The shops over the road, top to bottom in the order scripts/cafe/block.py hangs them. */
const shops: [name: string, board: string, letters: string, hand?: boolean][] = [
  ['Bicycles', '#22344e', '#efe2c4'], ['Books', '#1f4a3c', '#e6bd6a'], ['Hardware', '#7c2d22', '#f0dfba'], ['Flowers', '#8b9a7a', '#23382c', true],
  ['Bakery', '#2b6468', '#f4e8cc', true], ['Records', '#23211f', '#e0a038'], ['Lunch', '#a63a26', '#f8ecd0'], ['Barber', '#22344e', '#f0dfba'],
]

function drawSigns(fonts: Fonts) {
  return (pen: Pen, width: number, height: number) => {
    const tall = height / shops.length
    shops.forEach(([name, board, letters, hand], i) => {
      const y = i * tall
      pen.fillStyle = board
      pen.fillRect(0, y, width, tall)
      pen.strokeStyle = pen.fillStyle = letters
      pen.lineWidth = 3
      pen.strokeRect(12, y + 11, width - 24, tall - 22)
      if (hand) text(pen, name, width / 2, y + tall * .74, `700 ${tall * .82}px ${fonts.hand}`, { spacing: 5 })
      else text(pen, name.toUpperCase(), width / 2, y + tall * .725, `720 ${tall * .60}px ${i % 2 ? fonts.display : fonts.body}`, { spacing: 20 })
    })
  }
}

export async function createPrints(images: { painting: Texture, ride: Texture }) {
  const fonts = await loadFonts()
  const random = seeded(31)
  const aboard = canvas(512, 784, drawAboard(fonts, null))
  const bag = canvas(512, 620, drawBag(fonts, null))

  return {
    painting: images.painting,
    ride: images.ride,
    board: canvas(1792, 836, drawBoard(fonts)),
    aboard, bag,
    clock: canvas(512, 512, drawClock(fonts)),
    dialSteam: canvas(512, 512, drawDial(fonts, [0, .5, 1, 1.5, 2, 2.5, 3])),
    dialPump: canvas(512, 512, drawDial(fonts, [0, 4, 8, 12, 16])),
    nameplate: canvas(512, 120, (pen, width, height) => {
      pen.fillStyle = '#d9d3c6'
      pen.fillRect(0, 0, width, height)
      pen.fillStyle = '#17120e'
      text(pen, 'PROFITEC', width / 2, 84, `750 70px ${fonts.body}`, { spacing: 7 })
    }),
    sign: canvas(2048, 131, fascia(fonts, '#17473a')),
    signLit: canvas(2048, 131, fascia(fonts, '#071a13')),
    signs: canvas(1024, 1024, drawSigns(fonts)),
    window: canvas(1024, 578, (pen, width) => {
      // Lettered on an arc, as a sign painter would.
      const word = 'Espresso', radius = 1150
      pen.fillStyle = gold(pen, 150, 420)
      gilded(pen, 13, () => {
        pen.save()
        pen.font = `690 172px ${fonts.display}`
        let along = -pen.measureText(word).width / 2
        pen.textAlign = 'center'
        for (const letter of word) {
          const w = pen.measureText(letter).width
          const a = (along + w / 2) / radius
          pen.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), width / 2 + Math.sin(a) * radius, 330 + radius - Math.cos(a) * radius - 60)
          pen.fillText(letter, 0, 0)
          along += w
        }
        pen.restore()
      })
      gilded(pen, 10, () => text(pen, 'MINNEAPOLIS, MINN.', width / 2, 424, `750 46px ${fonts.body}`, { spacing: 10 }))
    }),
    door: canvas(512, 834, (pen, width) => {
      pen.fillStyle = gold(pen, 180, 330)
      gilded(pen, 11, () => {
        text(pen, 'Come', width / 2 - 8, 236, `690 132px ${fonts.hand}`)
        text(pen, 'on in', width / 2 + 8, 340, `690 132px ${fonts.hand}`)
      })
    }),
    notes: canvas(1024, 700, (pen, width, height) => {
      pen.fillStyle = '#f6ecd4'
      pen.fillRect(0, 0, width, height)
      pen.strokeStyle = 'rgba(70,110,130,.22)'
      pen.lineWidth = 2
      for (let y = 92; y < height - 20; y += 44) {
        pen.beginPath()
        pen.moveTo(24, y)
        pen.lineTo(width - 24, y)
        pen.stroke()
      }
      pen.fillStyle = '#2b2f45'
      const lines = ['Coffee, AI, and taste', '', 'does the tool help people', 'get better at thinking', 'for themselves?', '', '→ ask better questions']
      lines.forEach((line, i) => text(pen, line, 44, 86 + i * 44 * 1.5, `600 ${i ? 46 : 58}px ${fonts.hand}`, { align: 'left', max: width / 2 - 80 }))
      pen.strokeStyle = '#2b2f45'
      pen.lineWidth = 3
      pen.beginPath()
      // A cup, doodled on the facing page.
      pen.moveTo(660, 330); pen.bezierCurveTo(664, 470, 700, 500, 770, 500); pen.bezierCurveTo(842, 500, 874, 470, 880, 330)
      pen.moveTo(660, 330); pen.bezierCurveTo(700, 300, 840, 300, 880, 330); pen.bezierCurveTo(840, 360, 700, 360, 660, 330)
      pen.moveTo(878, 360); pen.bezierCurveTo(960, 340, 950, 450, 862, 440)
      pen.moveTo(730, 280); pen.bezierCurveTo(710, 250, 760, 230, 740, 190)
      pen.moveTo(800, 280); pen.bezierCurveTo(780, 250, 830, 230, 810, 190)
      pen.stroke()
    }),
    linen: canvas(512, 320, (pen, width, height) => {
      pen.fillStyle = '#efe6d3'
      pen.fillRect(0, 0, width, height)
      for (const [x, w] of [[60, 26], [98, 8], [118, 26], [368, 26], [406, 8], [426, 26]]) {
        pen.fillStyle = '#5d7471'
        pen.fillRect(x, 0, w, height)
      }
    }),
    rug: canvas(512, 512, (pen, width, height) => {
      pen.fillStyle = '#e9dfc9'
      pen.fillRect(0, 0, width, height)
      pen.strokeStyle = '#4a3d33'
      pen.lineWidth = 5
      pen.lineCap = 'round'
      // Knotted by hand, so nothing quite lines up.
      const nudge = () => (random() - .5) * 9
      for (let row = -1; row < 5; row++) for (let column = -1; column < 5; column++) {
        const x = column * 128 + (row % 2 ? 64 : 0), y = row * 128 + 64
        pen.beginPath()
        pen.moveTo(x + nudge(), y - 128 + nudge()); pen.lineTo(x + 64 + nudge(), y + nudge())
        pen.moveTo(x + 64 + nudge(), y + nudge()); pen.lineTo(x + nudge(), y + 128 + nudge())
        pen.moveTo(x + 128 + nudge(), y - 128 + nudge()); pen.lineTo(x + 64 + nudge(), y + nudge())
        pen.stroke()
      }
      for (let i = 0; i < 14000; i++) {
        pen.fillStyle = random() > .5 ? 'rgba(255,250,235,.16)' : 'rgba(90,60,30,.07)'
        pen.fillRect(random() * width, random() * height, 2, 6)
      }
    }),
    runner: canvas(256, 1708, (pen, width, height) => {
      pen.fillStyle = '#a8452a'
      pen.fillRect(0, 0, width, height)
      pen.fillStyle = '#1e4a42'
      pen.fillRect(0, 0, 14, height); pen.fillRect(width - 14, 0, 14, height)
      pen.fillStyle = '#ecd5a4'
      pen.fillRect(20, 0, 5, height); pen.fillRect(width - 25, 0, 5, height)
      const lozenge = (x: number, y: number, w: number, h: number, color: string) => {
        pen.fillStyle = color
        pen.beginPath()
        pen.moveTo(x, y - h); pen.lineTo(x + w, y); pen.lineTo(x, y + h); pen.lineTo(x - w, y)
        pen.fill()
      }
      for (let y = 61; y < height; y += 122) {
        lozenge(width / 2, y, 86, 58, '#ecd5a4'); lozenge(width / 2, y, 72, 48, '#1e4a42')
        lozenge(width / 2, y, 50, 33, '#d98a35'); lozenge(width / 2, y, 26, 17, '#a8452a')
        for (const side of [-1, 1]) lozenge(width / 2 + side * 88, y + 61, 13, 17, '#d98a35')
      }
      for (let i = 0; i < 16000; i++) {
        pen.fillStyle = random() > .5 ? 'rgba(255,240,210,.07)' : 'rgba(40,10,0,.09)'
        pen.fillRect(random() * width, random() * height, 5, 1.4)
      }
    }),
    beans: canvas(512, 512, (pen, width, height) => {
      pen.fillStyle = '#1c0e06'
      pen.fillRect(0, 0, width, height)
      for (let i = 0; i < 620; i++) {
        const x = random() * width, y = random() * height, a = random() * Math.PI, tone = random()
        for (const dx of [-width, 0, width]) for (const dy of [-height, 0, height]) {
          if (x + dx < -40 || x + dx > width + 40 || y + dy < -40 || y + dy > height + 40) continue
          pen.save()
          pen.translate(x + dx, y + dy)
          pen.rotate(a)
          const shade = pen.createRadialGradient(-5, -7, 2, 0, 0, 25)
          shade.addColorStop(0, `rgb(${118 + tone * 42},${70 + tone * 26},${36 + tone * 14})`)
          shade.addColorStop(1, `rgb(${46 + tone * 22},${24 + tone * 12},${11 + tone * 6})`)
          pen.fillStyle = shade
          pen.beginPath(); pen.ellipse(0, 0, 23, 15, 0, 0, Math.PI * 2); pen.fill()
          pen.strokeStyle = 'rgba(18,8,3,.9)'
          pen.lineWidth = 2.6
          pen.beginPath(); pen.moveTo(-20, 1); pen.bezierCurveTo(-8, -6, 8, 7, 20, -1); pen.stroke()
          pen.restore()
        }
      }
    }),
    crema: canvas(256, 256, (pen, width) => {
      const c = width / 2
      pen.fillStyle = '#a85f22'
      pen.fillRect(0, 0, width, width)
      for (let i = 0; i < 260; i++) {
        const a = random() * Math.PI * 2, r = Math.sqrt(random()) * c
        pen.fillStyle = random() > .5 ? 'rgba(226,150,72,.16)' : 'rgba(96,42,12,.15)'
        pen.beginPath(); pen.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, 5 + random() * 22, 3 + random() * 9, a, 0, Math.PI * 2); pen.fill()
      }
      const ring = pen.createRadialGradient(c, c, c * .70, c, c, c)
      ring.addColorStop(0, 'rgba(70,28,8,0)'); ring.addColorStop(.7, 'rgba(70,28,8,.35)'); ring.addColorStop(1, 'rgba(238,176,98,.75)')
      pen.fillStyle = ring
      pen.fillRect(0, 0, width, width)
    }),
    poster: canvas(552, 744, (pen, width, height) => {
      pen.fillStyle = '#f2dfb8'
      pen.fillRect(0, 0, width, height)
      pen.fillStyle = '#e4591c'
      pen.beginPath(); pen.arc(width * .5, height * .40, 168, 0, Math.PI * 2); pen.fill()
      // A rider reduced to two wheels and a hill.
      pen.fillStyle = '#1e4a42'
      pen.beginPath(); pen.moveTo(0, height * .74); pen.lineTo(width, height * .50); pen.lineTo(width, height); pen.lineTo(0, height); pen.fill()
      pen.save()
      pen.translate(width * .47, height * .555)
      pen.rotate(-.305)
      pen.strokeStyle = '#2a170c'
      pen.lineWidth = 8
      pen.beginPath(); pen.arc(-74, 0, 47, 0, Math.PI * 2); pen.stroke()
      pen.beginPath(); pen.arc(74, 0, 47, 0, Math.PI * 2); pen.stroke()
      pen.lineWidth = 9
      pen.lineCap = pen.lineJoin = 'round'
      pen.beginPath()
      pen.moveTo(-74, 0); pen.lineTo(-14, 6); pen.lineTo(48, -66); pen.lineTo(-34, -66); pen.lineTo(-14, 6); pen.moveTo(-34, -66); pen.lineTo(-74, 0)
      pen.moveTo(74, 0); pen.lineTo(45, -82); pen.lineTo(72, -88); pen.moveTo(-54, -84); pen.lineTo(-22, -84)
      pen.stroke()
      pen.restore()
      pen.fillStyle = '#f2dfb8'
      text(pen, 'Pushing rocks', width / 2, height - 92, `690 66px ${fonts.display}`, { max: width - 60 })
      text(pen, 'up mountains', width / 2, height - 34, `690 66px ${fonts.display}`, { max: width - 60 })
    }),
    bridge: canvas(384, 384, (pen, width, height) => {
      pen.fillStyle = '#efe6d2'
      pen.fillRect(0, 0, width, height)
      pen.strokeStyle = '#23303a'
      pen.lineWidth = 4
      pen.lineCap = 'round'
      // The Stone Arch Bridge, from memory.
      pen.beginPath()
      pen.moveTo(24, 186); pen.lineTo(360, 160)
      pen.moveTo(24, 200); pen.lineTo(360, 175)
      for (let i = 0; i < 6; i++) {
        const x = 40 + i * 54, y = 206 - i * 4.4
        pen.moveTo(x, 268); pen.lineTo(x, y + 26)
        pen.bezierCurveTo(x + 4, y + 2, x + 42, y, x + 46, y + 22)
        pen.lineTo(x + 46, 266)
      }
      for (let i = 0; i < 5; i++) { pen.moveTo(40 + i * 22, 292 + i * 7); pen.bezierCurveTo(120 + i * 14, 284 + i * 7, 210 + i * 8, 302 + i * 7, 340 - i * 12, 290 + i * 7) }
      pen.stroke()
    }),
    setWeather: (weather: Weather) => aboard.redraw(drawAboard(fonts, weather)),
    setCoffee: (coffee: Coffee | null) => bag.redraw(drawBag(fonts, coffee)),
  }
}

type Made = Awaited<ReturnType<typeof createPrints>>
export type Prints = Omit<Made, 'setWeather' | 'setCoffee'>
export type PrintShop = Made
