import Link from 'next/link'
import Image from 'next/image'
import { format } from 'date-fns'
import { ArrowUpRight } from 'lucide-react'
import type { PostPreview, PostWithTags } from '@/types/blog'
import styles from './PostList.module.css'

type Props = { posts: PostWithTags[], compact?: false } | { posts: PostPreview[], compact: true }

export function PostList({ posts, compact = false }: Props) {
  return (
    <ul className={styles.posts} data-compact={compact}>
      {posts.map(post => (
        <li key={post.id}>
          <Link href={`/blog/${post.slug}`}>
            {post.featured_image_url && (
              <Image src={post.featured_image_url} alt="" width={456} height={256}
                sizes={compact ? '120px' : '(max-width: 600px) 100vw, 225px'} />
            )}
            <div>
              {post.published_at && <time dateTime={post.published_at}>{format(new Date(post.published_at), 'MMM d, yyyy')}</time>}
              {compact ? <h3>{post.title}</h3> : <h2>{post.title}</h2>}
              {!compact && 'post_tags' in post && <>
                <p>{post.excerpt}</p>
                <div className={styles.topics}>{post.post_tags.map(({tags})=> tags.name).join('  ·  ')}</div>
              </>}
            </div>
            <ArrowUpRight aria-hidden="true" size={20} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
