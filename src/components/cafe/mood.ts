import { Color, MathUtils } from 'three'
import type { Season } from '@/lib/season'
import { snowCover, type Weather } from '@/lib/weather'
import type { Light } from './light'
import type { Outside } from './outdoors'

/** One set of numbers for how the whole place is lit. */
interface Mood {
  skyIn: Color, skyOut: Color, bounce: Color, lamp: Color
  zenith: Color, horizon: Color, cloud: Color, daylight: Color
  sun: number, beam: number, cover: number, haze: number, lit: number, glow: number, evening: number
  rain: number, snow: number, wet: number, white: number, ice: number, exposure: number
}

const tone = (hex: string, power = 1) => new Color(hex).multiplyScalar(power)

const day: Mood = {
  skyIn: tone('#fff8f0', 6.3), skyOut: tone('#f4f6ff', 1.12), bounce: tone('#fff0dc', 5.4), lamp: tone('#ffffff', .10),
  zenith: tone('#2f7fd0', 1.25), horizon: tone('#c4e2f4', 1.45), cloud: tone('#ffffff', 1.75), daylight: tone('#eef4ff', 1.35),
  sun: 1, beam: 1, cover: .34, haze: 0, lit: 0, glow: 0, evening: 0, rain: 0, snow: 0, wet: 0, white: 0, ice: 0, exposure: 1.07,
}
const night: Mood = {
  skyIn: tone('#6d7cf0', .62), skyOut: tone('#9a8fe0', 1.15), bounce: tone('#000000'), lamp: tone('#ffffff', .86),
  zenith: tone('#141c5c', .55), horizon: tone('#f0846f', .82), cloud: tone('#c25d86', .52), daylight: tone('#7a78d8', .22),
  sun: 0, beam: 0, cover: .30, haze: 0, lit: 1, glow: 1, evening: 1, rain: 0, snow: 0, wet: 0, white: 0, ice: 0, exposure: 1.08,
}

export function moodFor(evening: boolean, weather: Weather, season: Season): Mood {
  const mood: Mood = { ...(evening ? night : day) }
  const sky = weather?.sky ?? 'clear'
  const grey = ['overcast', 'foggy', 'drizzling', 'raining', 'snowing', 'storming'].includes(sky)
  if (sky === 'partly cloudy') {
    mood.cover = .74
    mood.sun *= .72
    mood.beam *= .5
  }
  if (grey) {
    mood.cover = 1
    mood.sun = 0
    mood.beam = 0
    const dark = sky === 'storming' ? .40 : sky === 'raining' ? .68 : sky === 'snowing' ? 1 : .92
    if (evening) {
      mood.horizon = tone(sky === 'snowing' ? '#8f86b8' : '#6a6494', .50)
      mood.zenith = tone('#23264f', .42)
      mood.cloud = tone('#4a4a78', .42)
    } else {
      mood.skyIn = tone('#eaf1fb', 6.6 * dark)
      mood.skyOut = tone('#e3ebf6', 1.12 * dark)
      mood.bounce = tone('#e8eef8', 1.2 * dark)
      mood.lamp = tone('#ffffff', .30)
      mood.glow = .35
      mood.zenith = tone('#9fb0c2', dark)
      mood.horizon = tone('#d5dee6', 1.12 * dark)
      mood.cloud = tone('#c9d2db', 1.05 * dark)
      mood.daylight = tone('#dfe8f2', 1.05 * dark)
      mood.lit = sky === 'storming' ? .7 : .28
      if (sky === 'snowing') {
        // A deeper sky, so there's something for white flakes to show against.
        mood.zenith = tone('#8597ab', .78)
        mood.horizon = tone('#b9c5d1', .88)
        mood.cloud = tone('#a3b1c0', .82)
      }
    }
    if (!evening) mood.exposure = 1.16
    mood.haze = ({ foggy: 1, snowing: .045, storming: .10, raining: .055, drizzling: .045 } as Record<string, number>)[sky] ?? .05
  }
  if (sky === 'snowing') mood.snow = 1
  if (sky === 'raining' || sky === 'storming') mood.rain = mood.wet = 1
  if (sky === 'drizzling') { mood.rain = .45; mood.wet = .7 }
  mood.white = snowCover(season, weather)
  // Snow on the ground throws the light back up, which is why a grey winter
  // street is brighter than a grey summer one.
  if (!evening && grey) mood.skyOut.multiplyScalar(1.25 + mood.white * .75)
  // Frost creeps in from the corners of the glass when it's properly cold.
  if (weather) mood.ice = MathUtils.smoothstep(24 - weather.temp, 0, 18)
  return mood
}

interface Palette {
  /** The planters' leaves and flowers. */
  leaf: string, light: string, petal: string
  /** Trees across the river, dark to light, and the grass under them. */
  far: string, farLight: string, grass: string, grassLight: string
}

export const palettes: Record<Season, Palette> = {
  spring: { leaf: '#6aa02c', light: '#cfe07a', petal: '#f2a7b4', far: '#4d7a26', farLight: '#9dbb4c', grass: '#4d7a26', grassLight: '#8fb845' },
  summer: { leaf: '#5a8f22', light: '#cbdc6c', petal: '#f0a48e', far: '#2f5a1c', farLight: '#7f9d30', grass: '#2f5a1c', grassLight: '#76962f' },
  // Chrysanthemums, and whatever the first frost has left of the lawn.
  fall: { leaf: '#5c7a2a', light: '#b9b04a', petal: '#e8902a', far: '#8f3f14', farLight: '#dd9a30', grass: '#5a6a26', grassLight: '#99973f' },
  winter: { leaf: '#3d5f33', light: '#86955a', petal: '#c5281c', far: '#4d4a35', farLight: '#7d7456', grass: '#5d5539', grassLight: '#8e825e' },
}

export function blend(now: Mood, to: Mood, amount: number) {
  let left = 0
  for (const key of Object.keys(to) as (keyof Mood)[]) {
    const a = now[key], b = to[key]
    if (a instanceof Color && b instanceof Color) {
      left = Math.max(left, Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b))
      a.lerp(b, amount)
    } else if (typeof a === 'number' && typeof b === 'number') {
      left = Math.max(left, Math.abs(a - b));
      (now[key] as number) = MathUtils.lerp(a, b, amount)
    }
  }
  return left
}

export const copyMood = (mood: Mood) => Object.fromEntries(Object.entries(mood).map(([k, v]) => [k, v instanceof Color ? v.clone() : v])) as unknown as Mood

export function applyMood(mood: Mood, light: Light, outside: Outside, palette: Palette) {
  light.uSkyIn.value.copy(mood.skyIn)
  light.uSkyOut.value.copy(mood.skyOut)
  light.uBounce.value.copy(mood.bounce)
  light.uLamp.value.copy(mood.lamp)
  light.uEvening.value = mood.evening
  light.uSnow.value = mood.white
  light.uWet.value = mood.wet
  light.uIce.value = mood.ice
  outside.uZenith.value.copy(mood.zenith)
  outside.uHorizon.value.copy(mood.horizon)
  outside.uCloud.value.copy(mood.cloud)
  outside.uDaylight.value.copy(mood.daylight)
  outside.uCover.value = mood.cover
  outside.uSunShare.value = mood.sun
  outside.uLit.value = mood.lit
  outside.uHaze.value = mood.haze
  outside.uFoliage.value.set(palette.far)
  outside.uFoliageLight.value.set(palette.farLight)
  outside.uGrass.value.set(palette.grass)
  outside.uGrassLight.value.set(palette.grassLight)
  outside.uFrost.value = mood.white
}
