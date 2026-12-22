import type { Sky, Weather } from '@/lib/weather'

// Minneapolis weather for the window on the bar. Proxied so visitors'
// browsers never talk to a weather service, and cached for 15 minutes.
const next = { revalidate: 900 }

function describe(code: number): Sky {
  if (code <= 1) return 'clear'
  if (code === 2) return 'partly cloudy'
  if (code === 3) return 'overcast'
  if (code <= 48) return 'foggy'
  if (code <= 57) return 'drizzling'
  if (code <= 67) return 'raining'
  if (code <= 77) return 'snowing'
  if (code <= 82) return 'raining'
  if (code <= 86) return 'snowing'
  return 'storming'
}

async function openMeteo(): Promise<Weather> {
  const response = await fetch('https://api.open-meteo.com/v1/forecast?latitude=44.98&longitude=-93.27'
    + '&current=temperature_2m,weather_code&hourly=snow_depth&forecast_hours=1&temperature_unit=fahrenheit',
  { next, signal: AbortSignal.timeout(3000) })
  if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`)
  const { current, hourly } = await response.json()
  if (typeof current?.temperature_2m !== 'number' || typeof current?.weather_code !== 'number') {
    throw new Error('Open-Meteo sent no current conditions')
  }
  const depth = hourly?.snow_depth?.[0]
  return {
    temp: Math.round(current.temperature_2m), sky: describe(current.weather_code),
    snow: typeof depth === 'number' ? Math.round(depth * 1000) / 10 : null,
  }
}

/** Reads the way an airport writes: "Light Snow and Fog/Mist", "Mostly Cloudy". */
function overheard(words: string, temp: number): Sky {
  if (/thunder/i.test(words)) return 'storming'
  if (/snow|flurr|sleet|ice pellets/i.test(words)) return 'snowing'
  if (/drizzle/i.test(words)) return 'drizzling'
  if (/rain|showers/i.test(words)) return 'raining'
  if (/precipitation/i.test(words)) return temp <= 34 ? 'snowing' : 'raining'
  if (/fog|mist|haze|smoke/i.test(words)) return 'foggy'
  if (/partly|a few|scattered/i.test(words)) return 'partly cloudy'
  if (/cloud|overcast/i.test(words)) return 'overcast'
  return 'clear'
}

// Open-Meteo limits calls per address, and hosts like Vercel share theirs, so it
// can refuse through no fault of ours. The National Weather Service stands in.
async function airport(): Promise<Weather> {
  const response = await fetch('https://api.weather.gov/stations/KMSP/observations?limit=12', {
    next, signal: AbortSignal.timeout(3000), headers: { 'User-Agent': 'cafe-window/1.0', Accept: 'application/geo+json' },
  })
  if (!response.ok) throw new Error(`The weather service answered ${response.status}`)
  const { features } = await response.json() as { features?: { properties: { temperature?: { value: number | null }, textDescription?: string } }[] }
  // The five-minute reports in between can be missing either half.
  for (const { properties: { temperature, textDescription } } of features ?? []) {
    if (typeof temperature?.value === 'number' && textDescription) {
      const temp = Math.round(temperature.value * 1.8 + 32)
      return { temp, sky: overheard(textDescription, temp), snow: null }
    }
  }
  throw new Error('The weather service sent no current conditions')
}

export async function GET() {
  for (const ask of [openMeteo, airport]) {
    try {
      return Response.json(await ask(), { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=900' } })
    } catch (error) {
      console.warn('No weather from that one.', error)
    }
  }
  // Cached briefly so an outage isn't retried on every visit.
  return Response.json(null, { status: 502, headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' } })
}
