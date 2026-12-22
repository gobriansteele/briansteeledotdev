import type { Season } from './season'

export const skies = ['clear', 'partly cloudy', 'overcast', 'foggy', 'drizzling', 'raining', 'snowing', 'storming'] as const
export type Sky = (typeof skies)[number]

/** `snow` is centimetres lying on the ground, or null when nobody has measured. */
export type Weather = { temp: number, sky: Sky, snow: number | null } | null

export function outlook({ temp, sky }: { temp: number, sky: string }) {
  if (['raining', 'snowing', 'storming'].includes(sky)) return 'Good day to stay in for another cup.'
  if (temp <= 20) return 'Fat-bike weather.'
  if (temp >= 85) return 'Iced-latte weather.'
  return 'Good day for a ride.'
}

/** Lets you look at any day of the year: /?season=fall&sky=raining&temp=48&snow=0 */
export function pretendWeather(search: string): Weather {
  const asked = new URLSearchParams(search), sky = asked.get('sky') as Sky
  if (!skies.includes(sky)) return null
  const temp = Number(asked.get('temp') ?? (sky === 'snowing' ? 24 : 55)), snow = asked.get('snow')
  return { sky, temp: Number.isFinite(temp) ? temp : 55, snow: snow === null || !Number.isFinite(Number(snow)) ? null : Number(snow) }
}

/** How white it is out: measured if we can, a fair guess for the time of year if not. */
export function snowCover(season: Season, weather: Weather) {
  const measured = weather?.snow
  const settled = typeof measured === 'number' ? Math.min(1, measured / 6)
    : season === 'winter' ? (weather && weather.temp > 40 ? .35 : .85)
    : weather && weather.temp <= 27 ? .5 : 0
  return weather?.sky === 'snowing' ? Math.max(settled, .8) : settled
}

/** Trees with nothing on them. The weather can overrule the calendar: a late
 *  snow should never land on green leaves, though it can land on red ones. */
export const leafless = (season: Season, weather: Weather) =>
  season === 'winter' || (season !== 'fall' && snowCover(season, weather) > .3)
