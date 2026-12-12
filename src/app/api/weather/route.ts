// Minneapolis weather for the window on the bar. Proxied so visitors'
// browsers never talk to the weather service, and cached for 15 minutes.
const source = 'https://api.open-meteo.com/v1/forecast?latitude=44.98&longitude=-93.27'
  + '&current=temperature_2m,weather_code&temperature_unit=fahrenheit'

function describe(code: number) {
  if (code === 0) return 'clear'
  if (code <= 2) return 'partly cloudy'
  if (code === 3) return 'overcast'
  if (code <= 48) return 'foggy'
  if (code <= 57) return 'drizzling'
  if (code <= 67) return 'raining'
  if (code <= 77) return 'snowing'
  if (code <= 82) return 'raining'
  if (code <= 86) return 'snowing'
  return 'storming'
}

export async function GET() {
  try {
    const response = await fetch(source, { next: { revalidate: 900 } })
    if (!response.ok) throw new Error(`Weather service answered ${response.status}`)
    const { current } = await response.json()
    if (typeof current?.temperature_2m !== 'number' || typeof current?.weather_code !== 'number') {
      throw new Error('Weather service sent no current conditions')
    }
    return Response.json(
      { temp: Math.round(current.temperature_2m), sky: describe(current.weather_code) },
      { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=900' } },
    )
  } catch {
    // Cached briefly so an outage isn't retried on every visit.
    return Response.json(null, { status: 502, headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' } })
  }
}
