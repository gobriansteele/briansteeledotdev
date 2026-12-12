'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { CARD_SIZE, punches, useStored } from '@/lib/bar'
import { Cup } from './Cup'
import styles from './ReadingRoom.module.css'

/** A café loyalty card, stamped each time the visitor reads a post to the end. */
export function PunchCard() {
  const read = punches(useStored('punches')).length
  const stamps = read === 0 ? 0 : ((read - 1) % CARD_SIZE) + 1
  const card = Math.floor(Math.max(0, read - 1) / CARD_SIZE) + 1
  const full = stamps === CARD_SIZE

  return (
    <aside className={styles.punchCard} aria-label="Reading card">
      <div>
        <h2>Reading card{card > 1 && <small> no. {card}</small>}</h2>
        <p>
          {read === 0 && 'Finish a post and I’ll stamp your card.'}
          {read > 0 && !full && `${stamps} of ${CARD_SIZE} stamped. ${CARD_SIZE - stamps} to go.`}
          {full && <>Full card. You’re a regular now. <Link href="/#contact">Come say hi <ArrowRight size={15} aria-hidden="true" /></Link></>}
        </p>
      </div>
      <ol aria-hidden="true">
        {Array.from({ length: CARD_SIZE }, (_, index) => (
          <li key={index} data-stamped={index < stamps}>
            {index < stamps && <Cup level={1} />}
          </li>
        ))}
      </ol>
    </aside>
  )
}
