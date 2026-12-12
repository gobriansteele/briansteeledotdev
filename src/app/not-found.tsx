import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Navigation } from '@/components/Navigation'
import { Cup } from '@/components/Cup'
import styles from '@/components/ReadingRoom.module.css'

export default function NotFound() {
  return (
    <div className={styles.room}>
      <Navigation />
      <main className={`${styles.reading} ${styles.soldOut}`}>
        <Cup level={0} />
        <div className={styles.intro}>
          <p className={styles.kicker}>404</p>
          <h1>We’re out of that one<span>.</span></h1>
          <p>Nothing left but the ring on the counter. That page isn’t on the menu any more, or never was.</p>
        </div>
        <p className={styles.orders}>
          <Link className={styles.back} href="/"><ArrowLeft size={18} aria-hidden="true" />Back to the espresso bar</Link>
          <Link className={styles.back} href="/blog">Browse the writing<ArrowRight size={18} aria-hidden="true" /></Link>
        </p>
      </main>
    </div>
  )
}
