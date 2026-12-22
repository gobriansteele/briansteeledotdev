'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Coffee as Cup, DoorOpen, Eye, EyeOff, Footprints,
  Image as Picture, MapPin, Menu, Moon, Sun, Volume2, VolumeX, X,
} from 'lucide-react'
import { Suspense, use, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Cafe, Still, type Guide, type Standing } from '../cafe/Cafe'
import { Header } from '../Header'
import { controls, type Section } from './controls'
import { Machine, type Suggestions } from './Machine'
import { useMachineSound, type MachineSound } from './useMachineSound'
import { chooseView, useEntrance, useEvening, useLabelsHidden } from '@/lib/bar'
import type { Coffee } from '@/lib/queries/coffee'
import { leafless, outlook, pretendWeather, type Weather } from '@/lib/weather'
import styles from './CoffeeBar.module.css'
import paper from './Notebook.module.css'

type Sections = Record<Section, ReactNode>

const minneapolis = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit',
})

const LOOK_EVERY = 15 * 60_000

function useWeather() {
  const [weather, setWeather] = useState<Weather>(null)
  useEffect(() => {
    let current = true, asked = 0
    async function look() {
      if (document.hidden || Date.now() - asked < LOOK_EVERY) return
      asked = Date.now()
      const latest = pretendWeather(window.location.search)
        ?? await fetch('/api/weather').then(response => (response.ok ? response.json() as Promise<Weather> : null)).catch(() => null)
      // If nobody answers, the last thing we saw out there is the best guess,
      // and it's worth asking again in a minute.
      if (!latest) asked = 0
      else if (current) setWeather(latest)
    }
    void look()
    // Left open all afternoon, the window keeps up. So does a tab you come back to.
    const timer = window.setInterval(look, 60_000)
    document.addEventListener('visibilitychange', look)
    return () => {
      current = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])
  return weather
}

function LocalTime({ weather }: { weather: Weather }) {
  const [time, setTime] = useState('')
  useEffect(() => {
    const tick = () => setTime(minneapolis.format(new Date()))
    tick()
    const timer = window.setInterval(tick, 15000)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <p className={styles.location}>
      <MapPin size={16} aria-hidden="true" /> Minneapolis, MN
      {time && <><span aria-hidden="true">·</span> {time}</>}
      {weather && <><span aria-hidden="true">·</span> {weather.temp}°</>}
    </p>
  )
}

function Hopper({ coffee }: { coffee: Promise<Coffee> }) {
  const { name, roaster, note } = use(coffee)
  if (!name) return <p>{note || 'The bag’s between roasts. Ask Brian what’s next.'}</p>
  return (
    <>
      <strong>{name}</strong>
      {roaster && <p className={styles.roaster}>{roaster}</p>}
      {note && <p>{note}</p>}
    </>
  )
}

interface CoffeeBarProps {
  sections: Sections
  suggestions: Suggestions
  coffee: Promise<Coffee>
}

const SETTLE_AFTER = 5000

export function CoffeeBar({ sections, suggestions, coffee }: CoffeeBarProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [active, setActive] = useState<Section | null>(null)
  const [hidden, setHidden] = useLabelsHidden()
  const [settled, setSettled] = useState(false)
  const pinned = useRef(false)
  const labels = hidden ? 'hidden' : settled ? 'dots' : 'shown'
  const [evening, toggleEvening] = useEvening()
  const [eveningSeen, setEveningSeen] = useState(false)
  if (evening && !eveningSeen) setEveningSeen(true)
  const { sound, toggleSound, play } = useMachineSound()
  const weather = useWeather()

  // The café you walk into, or the painting when there's no walking into one.
  const entrance = useEntrance()
  const [standing, setStanding] = useState<Standing | null>(null)
  const [arrived, setArrived] = useState(false)
  const guide = useRef<Guide>(null)
  if (!entrance && (standing || arrived)) { setStanding(null); setArrived(false) }
  const settling = entrance === null || (arrived && standing === 'bar')

  function changeLight() {
    play('switch')
    toggleEvening()
  }

  // Labels introduce the machine, then step back to their dots so the painting
  // can breathe. Touch screens keep them: there is no hover to bring one back.
  function settle() {
    if (!pinned.current && window.matchMedia('(hover: hover)').matches) setSettled(true)
  }

  useEffect(() => {
    if (hidden || settled || !settling) return
    const timer = window.setTimeout(settle, SETTLE_AFTER)
    return () => window.clearTimeout(timer)
  }, [hidden, settled, settling])

  function toggleLabels() {
    if (labels === 'shown') {
      setHidden(true)
      return
    }
    // Asked for by name, so they stay for the rest of the visit.
    pinned.current = true
    setSettled(false)
    setHidden(false)
  }

  // Preserve old section links, including incoming links and Back/Forward.
  useEffect(() => {
    function readLocation() {
      const hash = window.location.hash.slice(1)
      setActive(hash === 'what-i-do' ? 'about' : controls.find(item => item.id === hash)?.id ?? null)
    }
    readLocation()
    window.addEventListener('hashchange', readLocation)
    return () => window.removeEventListener('hashchange', readLocation)
  }, [])

  useEffect(() => {
    const sheet = dialog.current
    if (!sheet) return
    if (!active) {
      sheet.close()
      return
    }
    if (!sheet.open) sheet.showModal()
    sheet.scrollTop = 0
    const target = window.location.hash === '#what-i-do' ? 'what-i-do' : active
    sheet.querySelector<HTMLElement>(`#${active} h2`)?.focus({preventScroll: true})
    if (target !== active) sheet.querySelector('#what-i-do')?.scrollIntoView()
  }, [active])

  function showSection(event: MouseEvent<HTMLAnchorElement>, section: Section, effect?: MachineSound) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    event.preventDefault()
    event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
    if (active) {
      window.history.replaceState({ fromBar: window.history.state?.fromBar }, '', '#' + section)
    } else {
      window.history.pushState({ fromBar: true }, '', '#' + section)
    }
    if (effect) play(effect)
    setActive(section)
    settle()
  }

  function dismiss() {
    if (window.history.state?.fromBar) {
      window.history.back()
    } else {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      setActive(null)
    }
  }

  const current = controls.findIndex(control => control.id === active)
  const previous = controls[(current + controls.length - 1) % controls.length]
  const next = controls[(current + 1) % controls.length]

  return (
    <main className={styles.bar} data-at={standing ?? undefined}>
      <Header />
      <div className={styles.tools}>
        <button className={styles.tool} type="button" onClick={changeLight}
          aria-label="Evening light" aria-pressed={evening} title={evening ? 'Switch to daylight' : 'Switch to evening'}>
          {evening ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <button className={styles.tool} type="button" onClick={toggleSound}
          aria-label="Machine sounds" aria-pressed={sound} title={sound ? 'Mute machine' : 'Enable machine sounds'}>
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>
        <button className={styles.tool} type="button" popoverTarget="menu">
          <Menu size={18} aria-hidden="true" /> Menu
        </button>
        <nav id="menu" className={styles.menu} popover="auto" aria-label="Main menu">
          {controls.map(({id, label, icon: Icon}) => (
            <a href={'#' + id} key={id} onClick={event => showSection(event, id)}>
              <Icon size={18} aria-hidden="true" /> {label}
            </a>
          ))}
          <Link href="/blog">All blog posts <ArrowUpRight size={17} aria-hidden="true" /></Link>
          {entrance && arrived && (
            <button type="button" popoverTarget="menu" onClick={() => guide.current?.again()}>
              <DoorOpen size={18} aria-hidden="true" /> Walk in again
            </button>
          )}
          <button type="button" popoverTarget="menu" onClick={() => chooseView(entrance ? 'painting' : 'cafe')}>
            {entrance ? <Picture size={18} aria-hidden="true" /> : <DoorOpen size={18} aria-hidden="true" />}
            {entrance ? 'See the painting' : 'Walk into the café'}
          </button>
        </nav>
      </div>

      {!arrived && <Still />}
      {entrance ? (
        <Cafe entrance={entrance} evening={evening} weather={weather} coffee={coffee} suggestions={suggestions}
          active={active} labels={labels} standing={standing ?? entrance} play={play} changeLight={changeLight} showSection={showSection}
          onStand={setStanding} onArrive={() => { setStanding('bar'); setArrived(true) }} ref={guide} />
      ) : (
        <div className={styles.scene} data-labels={labels}>
          <picture>
            <source media="(max-aspect-ratio: 11/10)" srcSet="/coffee-bar-portrait.webp" />
            <Image className={styles.art} width={1672} height={941}
              src="/coffee-bar.webp" unoptimized loading="lazy" fetchPriority="high" draggable={false}
              alt="A chrome Profitec espresso machine with walnut knobs and a red cup on a sunlit counter in Minneapolis." />
          </picture>
          <picture>
            <source media="(max-aspect-ratio: 11/10)" srcSet="/coffee-bar-portrait-evening.webp" />
            <Image className={`${styles.art} ${styles.evening}`} width={1671} height={941}
              src="/coffee-bar-evening.webp" unoptimized loading="lazy" draggable={false} alt=""
              data-seen={eveningSeen} />
          </picture>

          <div className={styles.season} data-late-snow={weather !== null && leafless('summer', weather)} aria-hidden="true" />
          {weather && (
            <div className={styles.weather} data-sky={weather.sky} aria-hidden="true" />
          )}

          <nav aria-label="Explore the espresso machine">
            {controls.map(({id, part, label, icon: Icon, effect}) => (
              <a className={`${styles.control} ${styles[part]}`} href={'#' + id}
                aria-haspopup="dialog" data-active={active === id} onClick={event => showSection(event, id, effect)} key={id}>
                <span className={styles.hotspot} />
                <span className={styles.line}>
                  <span className={styles.tag}><Icon size={18} aria-hidden="true" />{label}</span>
                </span>
              </a>
            ))}
          </nav>
          <Machine play={play} changeLight={changeLight} suggestions={suggestions} />

          {/* The rest of the counter: quiet discoveries, labelled only on hover. */}
          <Link className={`${styles.prop} ${styles.journal}`} href="/blog" aria-label="Read the notebook: all writing">
            <span className={styles.scribble} aria-hidden="true">Read the notebook</span>
          </Link>
          <button className={`${styles.prop} ${styles.beans}`} type="button" popoverTarget="hopper" aria-label="What’s in the bag?">
            <span className={styles.scribble} aria-hidden="true">What’s in the bag?</span>
          </button>
          <button className={`${styles.prop} ${styles.view}`} type="button" popoverTarget="outside" aria-label="How’s it look out there?">
            <span className={styles.scribble} aria-hidden="true">How’s it look out there?</span>
          </button>
        </div>
      )}

      <aside id="hopper" popover="auto" className={`${styles.slip} ${styles.hopper}`} aria-label="In the hopper">
        <span>In the hopper</span>
        <Suspense fallback={<p>Checking the bag…</p>}>
          <Hopper coffee={coffee} />
        </Suspense>
      </aside>
      <aside id="outside" popover="auto" className={`${styles.slip} ${styles.outside}`} aria-label="Out the window">
        <span>Out the window</span>
        {weather ? <>
          <strong>{weather.temp}°F and {weather.sky}</strong>
          <p>Minneapolis, right now. {outlook(weather)}</p>
        </> : <p>Too much glare on the glass to tell. Try again in a bit.</p>}
      </aside>

      <footer className={styles.base}>
        <LocalTime weather={weather} />
        {entrance && arrived && (
          <button className={styles.hints} type="button" onClick={() => guide.current?.step()}>
            {standing === 'bar' ? <Footprints size={17} aria-hidden="true" /> : <Cup size={17} aria-hidden="true" />}
            {standing === 'bar' ? 'Step back' : 'Back to the bar'}
          </button>
        )}
        <button className={styles.hints} type="button" onClick={toggleLabels}>
          {labels === 'shown' ? <EyeOff size={17} /> : <Eye size={17} />}<span>{labels === 'shown' ? 'Hide labels' : 'Show labels'}</span>
        </button>
      </footer>

      <dialog className={paper.book} ref={dialog} aria-labelledby={active ? active + '-heading' : undefined}
        onCancel={event => {event.preventDefault(); dismiss()}}
        onClick={event => {if (event.target === event.currentTarget) dismiss()}}>
        <div className={paper.page}>
          <button className={paper.close} type="button" aria-label="Close" onClick={dismiss}>
            <X size={22} />
          </button>
          {controls.map(({ id, label, icon: Icon }) => (
            <section id={id} key={id} data-open={id === active} className={paper.section}>
              <h2 id={id + '-heading'} tabIndex={-1}>
                <Icon size={25} aria-hidden="true" /> {label}
              </h2>
              {sections[id]}
            </section>
          ))}
          <nav className={paper.turn} aria-label="Other sections">
            <a href={'#' + previous.id} onClick={event => showSection(event, previous.id)}>
              <ArrowLeft size={17} aria-hidden="true" />{previous.label}
            </a>
            <a href={'#' + next.id} onClick={event => showSection(event, next.id)}>
              {next.label}<ArrowRight size={17} aria-hidden="true" />
            </a>
          </nav>
        </div>
      </dialog>
    </main>
  )
}
