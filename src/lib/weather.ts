export type Weather = { temp: number, sky: string } | null

export function outlook({ temp, sky }: { temp: number, sky: string }) {
  if (['raining', 'snowing', 'storming'].includes(sky)) return 'Good day to stay in for another cup.'
  if (temp <= 20) return 'Fat-bike weather.'
  if (temp >= 85) return 'Iced-latte weather.'
  return 'Good day for a ride.'
}
