'use client'

import { useEffect, useRef, useState } from 'react'
import { CARD_SIZE, punch } from '@/lib/bar'
import { Cup } from './Cup'
import styles from './ReadingRoom.module.css'

// A stamp is for reading, not for flicking to the bottom.
const MIN_VISIT = 10_000

/** A cup that drains as the post is read, and stamps the punch card once it's empty. */
export function ReadingCup({ slug, target }: { slug: string, target: string }) {
  const cup = useRef<HTMLDivElement>(null)
  const [stamp, setStamp] = useState<number | null>(null)

  useEffect(() => {
    const copy = document.getElementById(target)
    if (!copy) return
    const arrived = performance.now()
    let frame = 0
    let later = 0
    let done = false

    function finish() {
      if (done) return
      const wait = arrived + MIN_VISIT - performance.now()
      if (wait > 0) {
        window.clearTimeout(later)
        later = window.setTimeout(measure, wait)
        return
      }
      done = true
      const total = punch(slug)
      if (total) setStamp(total)
    }

    function measure() {
      const { top, height } = copy!.getBoundingClientRect()
      const read = Math.min(1, Math.max(0, (window.innerHeight - top) / height))
      cup.current?.style.setProperty('--level', String(1 - read))
      if (read >= .98) finish()
    }

    function schedule() {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(measure)
    }

    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.cancelAnimationFrame(frame)
      window.clearTimeout(later)
    }
  }, [slug, target])

  useEffect(() => {
    if (stamp === null) return
    const timer = window.setTimeout(() => setStamp(null), 6000)
    return () => window.clearTimeout(timer)
  }, [stamp])

  const onCard = stamp === null ? 0 : ((stamp - 1) % CARD_SIZE) + 1
  return (
    <div className={styles.readingCup} ref={cup}>
      <p role="status">
        {stamp !== null && (
          <span>{onCard === CARD_SIZE ? 'Card full!' : `Stamped! ${onCard} of ${CARD_SIZE}`}</span>
        )}
      </p>
      <Cup />
    </div>
  )
}
