import { Avatar } from './Avatar'
import { WhatIDo } from './WhatIDo'
import styles from './coffee/Notebook.module.css'

export function About() {
  return (
    <div className={styles.bio}>
      <Avatar />
      <p>
        I’m Brian, Head of Engineering at <a href="https://honor.education">Honor Education</a>.
        I live in Minneapolis, Minnesota, where I ride bikes and spend a lot of
        time in coffee shops.
      </p>
      <p>
        I got into engineering in 2009 when I clicked “View Page Source”
        and realized I could build the things I loved about the web. That
        curiosity took me to <a href="https://ameriprise.com">Ameriprise Financial</a>,{' '}
        <a href="https://vsco.co">VSCO</a>, <a href="https://docusign.com">DocuSign</a>,
        and now Honor.
      </p>
      <p>
        These days I’m building an engineering team and thinking about how
        AI fits into learning. The question I keep coming back to is whether
        the tools we ship help people get better at thinking for themselves.
      </p>
      <p>
        Away from the keyboard, you’ll find me <a href="https://www.strava.com/athletes/33433580">on my bike</a>,
        at a local brewery, or chasing a really great cup of coffee.
      </p>
      <WhatIDo />
    </div>
  )
}
