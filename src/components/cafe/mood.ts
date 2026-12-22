import { Color, MathUtils } from 'three'
import type { Weather } from '@/lib/weather'
import type { Light } from './light'
import type { Outside } from './outdoors'

/** One set of numbers for how the whole place is lit. */
interface Mood {
  skyIn: Color, skyOut: Color, bounce: Color, lamp: Color
  zenith: Color, horizon: Color, cloud: Color, daylight: Color
  sun: number, beam: number, cover: number, haze: number, lit: number, glow: number, evening: number
  rain: number, snow: number, wet: number, white: number, exposure: number
}

const tone = (hex: string, power = 1) => new Color(hex).multiplyScalar(power)

const day: Mood = {
  skyIn: tone('#fff8f0', 6.3), skyOut: tone('#f4f6ff', 1.12), bounce: tone('#fff0dc', 5.4), lamp: tone('#ffffff', .10),
  zenith: tone('#2f7fd0', 1.25), horizon: tone('#c4e2f4', 1.45), cloud: tone('#ffffff', 1.75), daylight: tone('#eef4ff', 1.35),
  sun: 1, beam: 1, cover: .34, haze: 0, lit: 0, glow: 0, evening: 0, rain: 0, snow: 0, wet: 0, white: 0, exposure: 1.07,
}
const night: Mood = {
  skyIn: tone('#6d7cf0', .62), skyOut: tone('#9a8fe0', 1.15), bounce: tone('#000000'), lamp: tone('#ffffff', .86),
  zenith: tone('#141c5c', .55), horizon: tone('#f0846f', .82), cloud: tone('#c25d86', .52), daylight: tone('#7a78d8', .22),
  sun: 0, beam: 0, cover: .30, haze: 0, lit: 1, glow: 1, evening: 1, rain: 0, snow: 0, wet: 0, white: 0, exposure: 1.08,
}

export function moodFor(evening: boolean, weather: Weather): Mood {
  const mood: Mood = { ...(evening ? night : day) }
  const sky = weather?.sky ?? 'clear'
  const grey = ['overcast', 'foggy', 'drizzling', 'raining', 'snowing', 'storming'].includes(sky)
  if (sky === 'partly cloudy') mood.cover = .56
  if (grey) {
    mood.cover = 1
    mood.sun = 0
    mood.beam = 0
    const dark = sky === 'storming' ? .55 : sky === 'raining' ? .74 : sky === 'snowing' ? 1.08 : .92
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
    }
    if (!evening) mood.exposure = 1.16
    mood.haze = { foggy: 1, snowing: .32, storming: .28, raining: .22, drizzling: .16 }[sky] ?? .05
  }
  if (sky === 'snowing') mood.snow = mood.white = 1
  if (sky === 'raining' || sky === 'storming') mood.rain = mood.wet = 1
  if (sky === 'drizzling') { mood.rain = .45; mood.wet = .7 }
  // Frozen and clear still means snow on the ground around here.
  if (weather && weather.temp <= 27 && sky !== 'snowing') mood.white = .62
  return mood
}

/** Leaves by the calendar. Minneapolis takes its seasons seriously. */
export function seasonFor(month: number) {
  if (month >= 11 || month <= 2) return { leaf: '#3d5f33', light: '#86955a', petal: '#c5281c', far: '#4d4a35', farLight: '#7d7456', frost: .55, bare: true }
  if (month >= 9) return { leaf: '#6b7a24', light: '#d6a83a', petal: '#d9762a', far: '#9a4a14', farLight: '#e39a2c', frost: 0, bare: false }
  if (month <= 4) return { leaf: '#6aa02c', light: '#cfe07a', petal: '#f2a7b4', far: '#4d7a26', farLight: '#9dbb4c', frost: 0, bare: false }
  return { leaf: '#5a8f22', light: '#cbdc6c', petal: '#f0a48e', far: '#2f5a1c', farLight: '#7f9d30', frost: 0, bare: false }
}

export type Season = ReturnType<typeof seasonFor>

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

export function applyMood(mood: Mood, light: Light, outside: Outside, season: Season) {
  light.uSkyIn.value.copy(mood.skyIn)
  light.uSkyOut.value.copy(mood.skyOut)
  light.uBounce.value.copy(mood.bounce)
  light.uLamp.value.copy(mood.lamp)
  light.uEvening.value = mood.evening
  light.uSnow.value = mood.white
  light.uWet.value = mood.wet
  outside.uZenith.value.copy(mood.zenith)
  outside.uHorizon.value.copy(mood.horizon)
  outside.uCloud.value.copy(mood.cloud)
  outside.uDaylight.value.copy(mood.daylight)
  outside.uCover.value = mood.cover
  outside.uSunShare.value = mood.sun
  outside.uLit.value = mood.lit
  outside.uHaze.value = mood.haze
  outside.uFoliage.value.set(season.far)
  outside.uFoliageLight.value.set(season.farLight)
  outside.uFrost.value = Math.max(mood.white, season.frost * .35)
}
