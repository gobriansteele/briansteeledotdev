import { useEffect, useRef, useState } from 'react'
import { read, write } from '@/lib/bar'
import type { MachineSound, PlaySound } from './useMachineSound'

/** One espresso at a time. The pour is a few seconds of animation standing in
 *  for a real 25 to 30 second shot, so the clock on it runs fast. */
export function useShot(play: PlaySound, effect: MachineSound, length: number) {
  const [shot, setShot] = useState<'idle' | 'brewing' | 'ready'>('idle')
  const [number, setNumber] = useState(0)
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
    play(effect)
    setNumber(previous => previous + 1)
    setShot('brewing')

    const total = (Number(read('shots')) || 0) + 1
    write('shots', String(total))
    setPulled(total)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reduce ? 0 : length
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

  return { shot, number, seconds, pulled, pour, reset: () => setShot('idle') }
}
