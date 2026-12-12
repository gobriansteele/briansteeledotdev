import Image from 'next/image'
import profile from '../../public/brian_profile_bike.jpg'
import styles from './coffee/Notebook.module.css'

export function Avatar() {
  return (
    <figure className={styles.photo}>
      <Image
        src={profile}
        alt="Brian Steele out on his bike"
        sizes="(max-width: 600px) 120px, 164px"
      />
      <figcaption>Pushing Rocks Up Mountains</figcaption>
    </figure>
  )
}
