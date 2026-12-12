'use client'

import { Moon, Sun } from 'lucide-react'
import { useEvening } from '@/lib/bar'
import styles from './ReadingRoom.module.css'

export function LightSwitch() {
  const [evening, toggle] = useEvening()
  return (
    <button className={styles.lightSwitch} type="button" onClick={toggle}
      aria-label="Evening light" aria-pressed={evening} title={evening ? 'Switch to daylight' : 'Switch to evening'}>
      {evening ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
