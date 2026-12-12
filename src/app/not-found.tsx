import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Navigation } from '@/components/Navigation'
import styles from '@/components/ReadingRoom.module.css'

export default function NotFound() {
  return (
    <div className={styles.room}>
      <Navigation />
      <main className={styles.reading}>
        <div className={styles.intro}>
          <h1>404<span>.</span></h1>
          <p>I couldn’t find that page.</p>
        </div>
        <Link className={styles.back} href="/"><ArrowLeft size={18} aria-hidden="true" />Back to the espresso bar</Link>
      </main>
    </div>
  )
}
