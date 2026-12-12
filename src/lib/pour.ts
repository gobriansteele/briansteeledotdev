/** Reading time, measured in coffee. */
export function pourFor(minutes: number) {
  if (minutes < 2) return 'a ristretto'
  if (minutes < 4) return 'a single shot'
  if (minutes < 8) return 'a double shot'
  if (minutes < 14) return 'a pour-over'
  return 'a full pot'
}
