import { Cup } from '@/components/Cup'
import styles from '@/components/ReadingRoom.module.css'

export default function Loading() {
  return (
    <div className={styles.loading} role="status">
      <p><Cup /> Brewing…</p>
      <div />
      <div />
      <div />
    </div>
  )
}
