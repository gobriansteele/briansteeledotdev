import Link from 'next/link'
import { ArrowUpRight, RotateCcw } from 'lucide-react'
import { Suspense, use, useEffect, useRef, useState } from 'react'
import type { PostPreview } from '@/types/blog'
import type { PlaySound } from './useMachineSound'
import { read, write } from '@/lib/bar'
import styles from './Machine.module.css'

function Gauge({ pump = false }: { pump?: boolean }) {
  const labels = pump ? [0, 4, 8, 12, 16] : [0, 0.5, 1, 1.5, 2, 2.5, 3]
  const ticks = (labels.length - 1) * 5
  return (
    <svg className={pump ? styles.pump : styles.steam} viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <radialGradient id={pump ? 'pump' : 'steam'} cy=".62" r=".66">
          <stop stopColor="#fff2cf" />
          <stop offset=".67" stopColor="#f8e2c0" />
          <stop offset="1" stopColor="#b98c65" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="49" fill={pump ? 'url(#pump)' : 'url(#steam)'} stroke="#4e321c" />
      {Array.from({length: ticks + 1}, (_, i) => {
        const angle = 260 * i / ticks - 130
        return (
          <g key={i} transform={`rotate(${angle} 50 50)`}>
            <path d={i % 5 === 0 ? 'M50 5V12' : 'M50 5V8'} stroke="currentColor" strokeWidth={i % 5 === 0 ? 1.7 : 1} />
            {i % 5 === 0 && <text x="50" y="20" textAnchor="middle" transform={`rotate(${-angle} 50 17)`}>{labels[i/5]}</text>}
          </g>
        )
      })}
      <text x="50" y="86" textAnchor="middle">bar</text>
      {/* The outer group warms the boiler up once; the needle keeps its own brewing animation. */}
      <g className={styles.warm}>
        <g className={styles.needle}>
          <path d="M49 53L50 7L52 53L54 61H46Z" />
          <circle cx="50" cy="50" r="5.5" />
          <circle cx="50" cy="50" r="2.8" fill="#b8a183" />
        </g>
      </g>
    </svg>
  )
}

export type Suggestions = Promise<Pick<PostPreview, 'title' | 'slug'>[]>

interface SuggestionProps {
  suggestions: Suggestions
  number: number
  label: string
}

function ReadingSuggestion({ suggestions, number, label }: SuggestionProps) {
  const posts = use(suggestions)
  const post = posts.length > 0 ? posts[(number - 1) % posts.length] : null
  return (
    <Link href={post ? `/blog/${post.slug}` : '/blog'}>
      <span>{label}</span>
      {post?.title ?? 'Browse the blog'} <ArrowUpRight size={18} aria-hidden="true" />
    </Link>
  )
}

interface MachineProps {
  play: PlaySound
  changeLight: () => void
  suggestions: Suggestions
}

export function Machine({ play, changeLight, suggestions }: MachineProps) {
  const [shot, setShot] = useState<'idle' | 'brewing' | 'ready'>('idle')
  const [number, setNumber] = useState(0)
  // The pour is three seconds of animation standing in for a real 25 to 30 second shot.
  const [seconds, setSeconds] = useState(0)
  const [pulled, setPulled] = useState(0)
  const timer = useRef<number | undefined>(undefined)
  const clock = useRef<number | undefined>(undefined)
  useEffect(() => () => {
    window.clearTimeout(timer.current)
    window.clearInterval(clock.current)
  }, [])

  function pour() {
    if (shot === 'brewing') return
    play('brew')
    setNumber(previous => previous + 1)
    setShot('brewing')

    const total = (Number(read('shots')) || 0) + 1
    write('shots', String(total))
    setPulled(total)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reduce ? 0 : 2950
    const shotTime = 25 + Math.floor(Math.random() * 6)
    const started = performance.now()
    window.clearInterval(clock.current)
    setSeconds(reduce ? shotTime : 0)
    if (!reduce) {
      clock.current = window.setInterval(() => {
        const progress = Math.min(1, (performance.now() - started) / duration)
        setSeconds(Math.round(shotTime * progress))
        if (progress === 1) window.clearInterval(clock.current)
      }, 90)
    }
    timer.current = window.setTimeout(() => setShot('ready'), duration)
  }

  return (
    <div className={styles.machine} data-shot={shot}>
      <button type="button" className={styles.toggle} onClick={changeLight} title="Change the light"
        aria-label="Change the light" tabIndex={-1} />
      <div aria-hidden="true">
        <Gauge />
        <Gauge pump />
        <span className={styles.lamp}><span className={styles.light} /></span>
        <svg className={styles.pour} viewBox="0 0 120 55" preserveAspectRatio="none">
          <defs>
            <linearGradient id="espresso">
              <stop stopColor="#482109" /><stop offset=".5" stopColor="#b95918" /><stop offset="1" stopColor="#59240a" />
            </linearGradient>
          </defs>
          <ellipse className={styles.crema} cx="60" cy="47" rx="54" ry="6" fill="#b85e24" stroke="#eba449" strokeWidth="2" />
          {[16,104].map(x => (
            <g key={x}>
              <path className={styles.stream} d={`M${x-3} 0h6l-2 10 1 36h-4l1-36Z`} fill="url(#espresso)" />
              <ellipse className={styles.drop} cx={x} cy="3" rx="2" ry="3" fill="#763311"/>
            </g>
          ))}
        </svg>
        <svg className={styles.vapor} viewBox="0 0 100 110" fill="none">
          {[20, 48, 76].map(x => (
            <path key={x} d={`M${x} 104c26 -36 -24 -41 -4 -72q12 -18 2 -30`} />
          ))}
        </svg>
      </div>
      <button type="button" className={styles.brew} onClick={pour}
        aria-disabled={shot === 'brewing'} aria-label={shot === 'ready' ? 'Pull another shot' : 'Pull a shot'}>
        {shot !== 'ready' && (
          <span className={styles.note}>
            {shot === 'brewing' ? `Brewing… ${seconds}s` : 'Pull a shot'}
            <svg viewBox="0 0 70 58" fill="none" aria-hidden="true">
              <path d="M65 53C54 56 31 42 35 29C38 17 54 25 44 34C33 43 10 32 6 6M2 17L6 5L17 13" />
            </svg>
          </span>
        )}
      </button>
      <div role="status" className={styles.result}>
        {shot === 'ready' && (
          <div className={styles.ticket}>
            <Suspense fallback={<Link href="/blog">All posts</Link>}>
              <ReadingSuggestion suggestions={suggestions} number={number}
                label={`To go with shot no. ${pulled} · ${seconds}s`} />
            </Suspense>
            <button type="button" onClick={() => setShot('idle')} aria-label="Reset espresso machine" title="Reset espresso machine">
              <RotateCcw size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
