import Image from 'next/image'
import Link from 'next/link'
import cup from '@/app/icon.svg'
import { LightSwitch } from './LightSwitch'
import styles from './ReadingRoom.module.css'

export function Navigation() {
  return (
    <header className={styles.masthead}>
      <Link className={styles.brand} href="/" aria-label="Brian Steele, home">
        <Image src={cup} width={38} height={38} alt="" unoptimized />
        Brian Steele<span>.</span>
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/#about">About</Link>
        <Link href="/#experience">Work</Link>
        <Link href="/blog" aria-current="page">Writing</Link>
        <Link href="/#contact">Contact</Link>
        <LightSwitch />
      </nav>
    </header>
  )
}
