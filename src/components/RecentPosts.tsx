import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { PostPreview } from '@/types/blog'
import { PostList } from './PostList'
import styles from './coffee/Notebook.module.css'

export async function RecentPosts({ previews }: { previews: Promise<PostPreview[]> }) {
  const posts = (await previews).slice(0, 3)
  return (
    <>
      <p>Notes on AI, engineering, leadership, and life away from the keyboard.</p>
      {posts.length > 0 ? <PostList posts={posts} compact /> : <p>No recent posts to show.</p>}
      <Link className={styles.more} href="/blog">
        All posts <ArrowRight size={19} aria-hidden="true" />
      </Link>
    </>
  )
}
