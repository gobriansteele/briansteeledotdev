export const seasons = ['spring', 'summer', 'fall', 'winter'] as const
export type Season = (typeof seasons)[number]

/** When each season starts here, as month × 100 + day. These follow the trees in
 *  Minneapolis rather than the equinox: buds in mid-April, bare by mid-November. */
export const turns: [number, Season][] = [[415, 'spring'], [601, 'summer'], [920, 'fall'], [1110, 'winter']]

/** The season outside, chosen before first paint in light-script.ts. */
export function seasonNow(): Season {
  const set = document.documentElement.dataset.season as Season | undefined
  return set && seasons.includes(set) ? set : 'summer'
}
