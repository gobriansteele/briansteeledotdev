'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Suspense, use, useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type MouseEvent, type PointerEvent, type Ref, type SyntheticEvent, type WheelEvent } from 'react'
import { preload } from 'react-dom'
import { chooseView, closeCafe, read, rememberArrival, type Entrance } from '@/lib/bar'
import { seasonNow } from '@/lib/season'
import type { Coffee } from '@/lib/queries/coffee'
import type { Weather } from '@/lib/weather'
import { controls, type Section } from '../coffee/controls'
import { BrewNote, Ticket, type Suggestions } from '../coffee/Machine'
import type { MachineSound, PlaySound } from '../coffee/useMachineSound'
import { useShot } from '../coffee/useShot'
import bar from '../coffee/CoffeeBar.module.css'
import type { Cafe as Handle, Placed, Spot } from './cafe'
import styles from './Cafe.module.css'

/** Where you're standing: outside, at the counter, or somewhere between. */
export type Standing = 'street' | 'room' | 'bar'
const SHOT_MS = 6400
const hovers = { about: 'left', experience: 'right', 'recent-posts': 'handle', contact: 'wand' } as const

function Beans({ coffee, pass }: { coffee: Promise<Coffee>, pass: (coffee: Coffee) => void }) {
  const beans = use(coffee)
  useEffect(() => pass(beans), [beans, pass])
  return null
}

interface CafeProps {
  entrance: Entrance
  evening: boolean
  weather: Weather
  coffee: Promise<Coffee>
  suggestions: Suggestions
  active: Section | null
  labels: 'shown' | 'dots' | 'hidden'
  standing: Standing
  play: PlaySound
  changeLight: () => void
  showSection: (event: MouseEvent<HTMLAnchorElement>, section: Section, effect?: MachineSound) => void
  onStand: (standing: Standing) => void
  onArrive: () => void
  ref: Ref<Guide>
}

/** What the menu and footer can ask of the café. */
export interface Guide {
  /** Go back outside and walk in again. */
  again(): void
  /** Step back into the room, or return to the counter. */
  step(): void
}

export function Cafe({ entrance, evening, weather, coffee, suggestions, active, labels, standing, play, changeLight, showSection, onStand, onArrive, ref }: CafeProps) {
  const [start] = useState(entrance)
  const holder = useRef<HTMLDivElement>(null)
  const cafe = useRef<Handle | null>(null)
  const marks = useRef(new Map<Spot, HTMLElement>())
  const [phase, setPhase] = useState<'loading' | 'walking' | 'in'>('loading')
  const [share, setShare] = useState(0)
  const [beans, setBeans] = useState<Coffee | null>(null)
  const [opened, setOpened] = useState(0)
  const [hint, setHint] = useState(false)
  const { shot, number, seconds, pulled, pour, reset } = useShot(play, 'pour', SHOT_MS)

  preload('/cafe/cafe.glb.gz', { as: 'fetch', crossOrigin: 'anonymous' })

  const place = useEffectEvent((spots: Record<Spot, Placed>, walk: { along: number, arrived: boolean, atBar: boolean, walking: boolean }) => {
    for (const [spot, mark] of marks.current) {
      const { x, y, scale, shown } = spots[spot]
      mark.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      const size = Math.round(scale / 4) * 4
      if (mark.dataset.size !== String(size)) {
        mark.dataset.size = String(size)
        mark.style.setProperty('--metre', `${size}px`)
      }
      if (mark.dataset.seen !== String(shown)) mark.dataset.seen = String(shown)
    }
    const now = walk.along > .86 ? 'bar' : walk.along > .3 ? 'room' : 'street'
    if (now !== standing) onStand(now)
    if (phase === 'walking' && !walk.walking && walk.along > .97) {
      setPhase('in')
      onArrive()
      setHint(true)
    }
  })

  const ready = useEffectEvent((handle: Handle) => {
    handle.setCoffee(beans)
    handle.setPlace(active, beside())
    handle.play()
    if (start === 'bar') {
      setPhase('in')
      onArrive()
    } else {
      setPhase('walking')
      handle.arrive()
    }
  })

  const begin = useEffectEvent(() => ({
    evening, weather, season: seasonNow(), start: start === 'bar' ? 1 as const : 0 as const,
    calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    // A machine drawing 3D in software would crawl. Only insist if asked to.
    insist: read('view') === 'cafe',
  }))

  useEffect(() => {
    // A canvas of its own per visit, because a WebGL context can't be handed on.
    const canvas = document.createElement('canvas')
    holder.current!.append(canvas)
    for (const mark of holder.current!.parentElement!.querySelectorAll<HTMLElement>('[data-spot]')) marks.current.set(mark.dataset.spot as Spot, mark)
    let gone = false, handle: Handle | null = null
    const lost = (event: Event) => { event.preventDefault(); if (!gone) closeCafe() }
    canvas.addEventListener('webglcontextlost', lost)
    void import('./cafe').then(({ openCafe }) => gone ? null : openCafe(canvas, {
      ...begin(),
      onProgress: value => { if (!gone) setShare(value) },
      onFrame: (spots, walk) => place(spots, walk),
    })).then(made => {
      if (!made) return
      if (gone) return made.dispose()
      handle = cafe.current = made
      // Lets scripts/cafe/posters.mjs pose the room for its stills.
      Object.assign(canvas, { cafe: made })
      setOpened(count => count + 1)
      canvas.dataset.live = 'true'
      ready(made)
    }).catch(error => {
      if (gone) return
      console.warn('The café couldn’t open, so here’s the painting.', error)
      closeCafe()
    })
    return () => {
      gone = true
      canvas.removeEventListener('webglcontextlost', lost)
      handle?.dispose()
      cafe.current = null
      canvas.remove()
    }
  }, [])

  // After the commit, so the still of the bar isn't fetched just to be thrown away.
  useEffect(() => { if (phase === 'in') rememberArrival() }, [phase])

  // Keep the room in step with the page. `opened` replays each once it exists.
  useEffect(() => cafe.current?.setEvening(evening), [evening, opened])
  useEffect(() => { if (weather) cafe.current?.setWeather(weather) }, [weather, opened])
  useEffect(() => cafe.current?.setCoffee(beans), [beans, opened])
  useEffect(() => cafe.current?.setPlace(active, beside()), [active, opened])
  useEffect(() => cafe.current?.setShot(shot), [shot, opened])

  useImperativeHandle(ref, () => ({
    again() {
      const handle = cafe.current
      if (!handle) return
      handle.walk.stand(0)
      setPhase('walking')
      handle.arrive()
    },
    step() {
      cafe.current?.walk.stroll(standing === 'bar' ? -1 : 1)
      setHint(false)
    },
  }), [standing])

  // Any impatience at all gets you straight to the counter.
  useEffect(() => {
    if (phase !== 'walking') return
    const hurry = () => cafe.current?.walk.hurry()
    window.addEventListener('wheel', hurry, { passive: true })
    window.addEventListener('keydown', hurry)
    window.addEventListener('pointerdown', hurry)
    return () => {
      window.removeEventListener('wheel', hurry)
      window.removeEventListener('keydown', hurry)
      window.removeEventListener('pointerdown', hurry)
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'in') return
    function step(event: KeyboardEvent) {
      const walk = cafe.current?.walk
      if (!walk || event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open], :popover-open')) return
      if (event.key === 'ArrowUp') walk.stroll(.12)
      else if (event.key === 'ArrowDown') walk.stroll(-.12)
      else if (event.key === 'ArrowLeft') walk.look(.09, 0)
      else if (event.key === 'ArrowRight') walk.look(-.09, 0)
      else return
      walk.release()
      setHint(false)
      event.preventDefault()
    }
    window.addEventListener('keydown', step)
    return () => window.removeEventListener('keydown', step)
  }, [phase])

  useEffect(() => {
    if (!hint) return
    const timer = window.setTimeout(() => setHint(false), 9000)
    return () => window.clearTimeout(timer)
  }, [hint])

  // --- Looking and strolling about --------------------------------------------------
  const drag = useRef<{ id: number, x: number, y: number, doing: 'nothing' | 'looking' | 'walking' } | null>(null)
  const dragged = useRef(false)
  function hold(event: PointerEvent<HTMLDivElement>) {
    dragged.current = false
    // Hotspots cover a lot of the view, so a drag may begin on one. Other controls keep theirs.
    const control = (event.target as Element).closest('a, button')
    if (phase !== 'in' || event.button || !event.isPrimary || (control && !control.matches('[data-spot]'))) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, doing: 'nothing' }
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const walk = cafe.current?.walk, stage = event.currentTarget, box = stage.getBoundingClientRect()
    if (!walk) return
    if (event.pointerType === 'mouse') walk.point((event.clientX - box.left) / box.width * 2 - 1, (event.clientY - box.top) / box.height * 2 - 1)
    const from = drag.current
    if (from?.id !== event.pointerId) return
    const dx = event.clientX - from.x, dy = event.clientY - from.y
    const mouse = event.pointerType === 'mouse'
    if (from.doing === 'nothing') {
      if (Math.hypot(dx, dy) < 6) return
      // A mouse has a wheel to walk with. A finger has to do both, so the way it sets
      // off decides: sideways looks around, up and down walks. Sitting down, it's all looking.
      from.doing = !mouse && !walk.place && Math.abs(dy) > Math.abs(dx) ? 'walking' : 'looking'
      dragged.current = true
      stage.setPointerCapture(event.pointerId)
      setHint(false)
    }
    if (from.doing === 'walking') {
      walk.wander(dy / box.height * .9)
      walk.look(dx / box.width * .3, 0)
    } else if (mouse) walk.look(dx / box.width, dy / box.height)
    // By the shorter side, so a swipe turns you as far on a phone held either way.
    else walk.look(dx / Math.min(box.width, box.height) * .62, dy / box.height * .7)
    from.x = event.clientX
    from.y = event.clientY
  }
  function drop() {
    drag.current = null
    cafe.current?.walk.release()
  }
  /** Letting go of a drag over a hotspot isn't a click on it. */
  function sift(event: MouseEvent) {
    if (!dragged.current) return
    dragged.current = false
    event.preventDefault()
    event.stopPropagation()
  }
  function roll(event: WheelEvent) {
    if (phase !== 'in' || event.ctrlKey) return
    cafe.current?.walk.stroll(-Math.max(-90, Math.min(90, event.deltaMode ? event.deltaY * 30 : event.deltaY)) * .0011)
    setHint(false)
  }

  function hover(event: SyntheticEvent) {
    cafe.current?.setHover((event.target as Element).closest<HTMLElement>('[data-hover]')?.dataset.hover ?? '')
  }
  function unhover() {
    cafe.current?.setHover('')
  }

  return (
    <div className={styles.stage} data-phase={phase} data-at={standing} data-labels={labels} data-visiting={active !== null}
      onPointerDown={hold} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onClickCapture={sift}
      onDragStart={event => event.preventDefault()} onWheel={roll}>
      <div className={styles.view} ref={holder} role="img"
        aria-label={`A corner coffee shop in Minneapolis, ${evening ? 'lamplit at evening' : 'full of daylight'}: leather booths along a brick wall, a bicycle on pegs, and a chrome Profitec espresso machine on the oak bar.`} />
      <Suspense fallback={null}><Beans coffee={coffee} pass={setBeans} /></Suspense>

      <div className={styles.marks} inert={phase !== 'in'}
        onPointerOver={hover} onPointerLeave={unhover} onFocus={hover} onBlur={unhover}>
        <nav aria-label="Explore the coffee shop">
          {controls.map(({ id, part, label, icon: Icon, effect }) => (
            <a className={`${styles.mark} ${styles[part]}`} href={'#' + id} key={id} data-spot={id} data-hover={hovers[id]} data-active={active === id}
              aria-haspopup="dialog" onClick={event => showSection(event, id, effect)}>
              <span className={bar.hotspot} data-dot />
              <span className={styles.line}>
                <span className={bar.tag}><Icon size={18} aria-hidden="true" />{label}</span>
              </span>
            </a>
          ))}
        </nav>

        <button className={`${styles.mark} ${styles.toggle}`} type="button" data-spot="toggle" onClick={changeLight}
          aria-label="Change the light" title="Change the light" tabIndex={-1} />
        <button className={`${styles.mark} ${styles.brew}`} type="button" data-spot="cup" onClick={pour}
          aria-disabled={shot === 'brewing'} aria-label={shot === 'ready' ? 'Pull another shot' : 'Pull a shot'}>
          <BrewNote shot={shot} seconds={seconds} />
        </button>
        <Link className={`${styles.mark} ${styles.journal}`} href="/blog" data-spot="journal" aria-label="Read the notebook: all writing">
          <span className={bar.scribble} data-hand aria-hidden="true">Read the notebook</span>
        </Link>
        <button className={`${styles.mark} ${styles.bag}`} type="button" data-spot="bag" popoverTarget="hopper" aria-label="What’s in the bag?">
          <span className={bar.scribble} data-hand aria-hidden="true">What’s in the bag?</span>
        </button>
        <button className={`${styles.mark} ${styles.window}`} type="button" data-spot="view" popoverTarget="outside" aria-label="How’s it look out there?">
          <span className={bar.scribble} data-hand aria-hidden="true">How’s it look out there?</span>
        </button>
      </div>

      <div role="status" className={styles.ticket}>
        {shot === 'ready' && standing === 'bar' && <Ticket suggestions={suggestions} number={number} pulled={pulled} seconds={seconds} reset={reset} />}
      </div>

      {phase === 'loading' && (
        <div className={styles.door} data-quiet={start === 'bar'}>
          <p>{share < .99 ? 'Warming up the machine…' : 'Getting the door…'}</p>
          <progress value={share} aria-label="Opening the café" />
          <button type="button" onClick={() => chooseView('painting')}>or just see the painting</button>
        </div>
      )}
      {phase === 'walking' && (
        <button type="button" className={`${bar.tool} ${styles.skip}`} onClick={() => cafe.current?.walk.hurry()}>
          Straight to the bar <ArrowRight size={17} aria-hidden="true" />
        </button>
      )}
      {phase === 'in' && (
        <p className={styles.hint} data-on={hint && !active}>
          <span>Scroll to step back. Drag to look around.</span>
          <span>Swipe sideways to look around, up or down to walk.</span>
        </p>
      )}
    </div>
  )
}

/** The view through a window that isn't live yet. Part of the first paint. */
export function Still() {
  return <div className={styles.still} aria-hidden="true" />
}

/** Wide screens keep the room in view next to the page you've opened. */
function beside() {
  return window.matchMedia('(min-width: 960px) and (min-aspect-ratio: 5/4)').matches
}
