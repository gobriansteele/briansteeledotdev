import { experience } from '@/data'
import { ExperienceCard } from './ExperienceCard'
import styles from './coffee/Notebook.module.css'

export function Experience() {
  return (
    <div className={styles.jobs}>
      {experience.map((job, index) => (
        <ExperienceCard {...job} key={job.startDate} expanded={index === 0} />
      ))}
    </div>
  )
}
