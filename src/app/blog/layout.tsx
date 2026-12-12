import Link from 'next/link'
import { ArrowLeft, Rss } from 'lucide-react'
import { Navigation } from '@/components/Navigation'
import styles from '@/components/ReadingRoom.module.css'

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.room}>
      <Navigation />
      <main className={styles.reading}>{children}</main>
      <footer className={styles.colophon}>
        <Link href="/"><ArrowLeft size={17} aria-hidden="true" /> Back to the espresso bar</Link>
        <a href="/feed.xml"><Rss size={16} aria-hidden="true" /> RSS</a>
      </footer>
    </div>
  )
}
