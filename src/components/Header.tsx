import styles from './coffee/CoffeeBar.module.css'

export function Header() {
  return (
    <header className={styles.intro}>
      <p className={styles.hello}>
        Hey, I’m
        <svg viewBox="0 0 38 28" aria-hidden="true">
          <path d="M4 17Q5 11 7 4 M13 20L24 7 M19 26L34 21" />
        </svg>
      </p>
      <h1>Brian Steele<span>.</span></h1>
      <p>Head of Engineering at <a href="https://honor.education">Honor Education</a></p>
    </header>
  )
}
