import styles from '@/components/ReadingRoom.module.css'

export default function Loading() {
  return (
    <div className={styles.loading} role="status">
      <span className="sr-only">Loading posts…</span>
      <div />
      <div />
      <div />
    </div>
  )
}
