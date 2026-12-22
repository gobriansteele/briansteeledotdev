import { useSyncExternalStore } from 'react'

// Small visitor-side state shared by the bar and the reading room:
// the light switch, the shot counter and the punch card.
const CHANGE = 'bar:change'

function subscribe(notify: () => void) {
  window.addEventListener(CHANGE, notify)
  window.addEventListener('storage', notify)
  return () => {
    window.removeEventListener(CHANGE, notify)
    window.removeEventListener('storage', notify)
  }
}

export function read(key: string) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // Private browsing or a full disk: the feature just doesn't persist.
  }
  window.dispatchEvent(new Event(CHANGE))
}

export function useStored(key: string) {
  return useSyncExternalStore(subscribe, () => read(key), () => null)
}

const hour = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23',
})

function eveningInMinneapolis() {
  const now = Number(hour.format(new Date()))
  return now >= 18 || now < 6
}

export function useEvening() {
  const evening = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.evening === 'true',
    () => false,
  )

  function toggle() {
    const next = !evening
    if (next) document.documentElement.dataset.evening = 'true'
    else delete document.documentElement.dataset.evening
    // Matching the clock again hands control back to the clock.
    write('light', next === eveningInMinneapolis() ? null : next ? 'evening' : 'day')
  }

  return [evening, toggle] as const
}

/** Whether the visitor has hidden the espresso machine's labels. */
export function useLabelsHidden() {
  const hidden = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.labels === 'hidden',
    () => false,
  )

  function setHidden(next: boolean) {
    if (next) document.documentElement.dataset.labels = 'hidden'
    else delete document.documentElement.dataset.labels
    write('labels', next ? 'hidden' : null)
  }

  return [hidden, setHidden] as const
}

/** Which bar to show: the café you walk into (from the street, or already at
 *  the counter), or null for the painting. Decided before first paint in
 *  light-script.ts. */
export type Entrance = 'street' | 'bar'

/** Undefined until the page is live: the server can't know which bar you'll get. */
export function useEntrance() {
  return useSyncExternalStore<Entrance | null | undefined>(
    subscribe,
    () => (document.documentElement.dataset.cafe as Entrance | undefined) ?? null,
    () => undefined,
  )
}

/** The visitor's own choice of bar. It outranks every automatic one. */
export function chooseView(view: 'cafe' | 'painting') {
  if (view === 'cafe') document.documentElement.dataset.cafe = 'street'
  else delete document.documentElement.dataset.cafe
  write('view', view)
}

/** The café couldn't open here, so fall back to the painting for this visit. */
export function closeCafe() {
  delete document.documentElement.dataset.cafe
  window.dispatchEvent(new Event(CHANGE))
}

/** You've walked in once this visit: next time you're already at the counter. */
export function rememberArrival() {
  document.documentElement.dataset.cafe = 'bar'
  try {
    window.sessionStorage.setItem('arrived', '1')
  } catch {
    // Private browsing: they'll get the walk again, which is no hardship.
  }
}

export const CARD_SIZE = 8

export function punches(stored: string | null): string[] {
  try {
    const slugs: unknown = JSON.parse(stored ?? '[]')
    return Array.isArray(slugs) ? slugs.filter(slug => typeof slug === 'string') : []
  } catch {
    return []
  }
}

/** Stamps the card for a finished post. Returns the new total, or null if it was already stamped. */
export function punch(slug: string) {
  const slugs = punches(read('punches'))
  if (slugs.includes(slug)) return null
  slugs.push(slug)
  write('punches', JSON.stringify(slugs))
  return slugs.length
}
