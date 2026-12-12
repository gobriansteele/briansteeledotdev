import { Plus } from 'lucide-react'
import type { experience } from '@/data'
import styles from './coffee/Notebook.module.css'

type Props = (typeof experience)[number] & { expanded: boolean }

export function ExperienceCard({ startDate, endDate, company, role, tags, description, expanded }: Props) {
  return (
    <details open={expanded} className={styles.job}>
      <summary>
        <span>
          <span className={styles.date}>{startDate} – {endDate}</span>
          <strong>{role}</strong>
          {company}
        </span>
        <Plus size={20} aria-hidden="true" />
      </summary>
      <p>{description}</p>
      <ul aria-label="Skills">
        {tags.map((tag) => <li key={tag}>{tag}</li>)}
      </ul>
    </details>
  )
}
