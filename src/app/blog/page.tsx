import Link from 'next/link'
import type { Metadata } from 'next'
import { getPublishedPosts, getAllTags } from '@/lib/queries/posts'
import { PostList } from '@/components/PostList'
import { PunchCard } from '@/components/PunchCard'
import styles from '@/components/ReadingRoom.module.css'

export const metadata: Metadata = {
  title: 'Writing',
  description: 'Notes from Brian Steele on AI, engineering, leadership, and life away from the keyboard.',
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<{tag?: string}> }) {
  const { tag } = await searchParams
  const [posts, tags] = await Promise.all([
    getPublishedPosts({ tagSlug: tag }),
    getAllTags(),
  ])

  return (
    <>
      <header className={styles.intro}>
        <h1>Writing<span>.</span></h1>
        <p>Notes on AI, engineering, leadership, and life away from the keyboard.</p>
      </header>
      <nav aria-label="Filter posts by topic" className={styles.filters}>
        <Link href="/blog" aria-current={!tag ? 'page' : undefined}>All</Link>
        {tags.map(({id, slug, name}) => (
          <Link key={id} href={`/blog?tag=${slug}`} aria-current={tag === slug ? 'page' : undefined}>
            {name}
          </Link>
        ))}
      </nav>

      {posts.length > 0 ? <PostList posts={posts} /> : (
        <p className={styles.empty}>No posts found. {tag && <Link href="/blog">See all posts</Link>}</p>
      )}
      <PunchCard />
    </>
  )
}
