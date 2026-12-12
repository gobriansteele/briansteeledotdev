import styles from './coffee/Notebook.module.css'

const areas = [
  ['Engineering leadership', 'Building teams where people take pride in their work and learn from each other.'],
  ['AI and learning', 'Figuring out where AI helps us learn and where we need to do the hard work ourselves.'],
  ['Full-stack development', 'Working across native clients, TypeScript, Java backends, and Python.'],
  ['Research', 'Trying out new ideas and turning the ones that hold up into tools people can use.'],
  ['Riding bikes', 'Getting away from screens and doing what I love with the person I love.'],
]

export function WhatIDo() {
  return (
    <section id="what-i-do" className={styles.areas}>
      <h3>What I do</h3>
      <dl>
        {areas.map(([title, description]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{description}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
