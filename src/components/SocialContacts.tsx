import { ArrowUpRight, Mail } from 'lucide-react'
import { GitHubIcon } from './GitHubIcon'
import { LinkedInIcon } from './LinkedInIcon'
import styles from './coffee/Notebook.module.css'

const socials = [
  { name: 'Email', label: 'hello@briansteele.dev', href: 'mailto:hello@briansteele.dev', icon: Mail },
  { name: 'GitHub', label: 'gobriansteele', href: 'https://github.com/gobriansteele', icon: GitHubIcon },
  { name: 'LinkedIn', label: 'Brian Steele', href: 'https://www.linkedin.com/in/gobriansteele/', icon: LinkedInIcon },
]

export function SocialContacts() {
  return (
    <>
      <p>Want to talk engineering, compare notes on AI, or tell me where to find a great espresso in Minneapolis? I’d love to hear from you.</p>
      <nav aria-label="Contact Brian" className={styles.contacts}>
        {socials.map(({ name, label, href, icon: Icon }) => (
          <a key={name} href={href}>
            <Icon aria-hidden="true" />
            <span><strong>{name}</strong>{label}</span>
            <ArrowUpRight size={20} aria-hidden="true" />
          </a>
        ))}
      </nav>
    </>
  )
}
