import Link from 'next/link'
import { notFound } from 'next/navigation'
import { serializeMDX, getReadingTime } from '@/lib/mdx'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import styles from '@/components/ReadingRoom.module.css'
import { format } from 'date-fns'
import Image from 'next/image'
import type { Metadata } from 'next'
import {
  getPostBySlug,
  getAllPublishedSlugs,
  getRelatedPosts,
} from '@/lib/queries/posts'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await getPostBySlug(slug)

  if (!post) {
    return {
      title: 'Post Not Found',
    }
  }

  return {
    title: post.title,
    description: post.excerpt,
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: 'article',
      publishedTime: post.published_at || '',
      authors: [post.author || ''],
      images: post.featured_image_url ? [post.featured_image_url] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.excerpt,
      images: post.featured_image_url ? [post.featured_image_url] : [],
    },
  }
}

export async function generateStaticParams() {
  const slugs = await getAllPublishedSlugs()

  return slugs.map((slug) => ({
    slug,
  }))
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params
  const post = await getPostBySlug(slug)

  if (!post) {
    notFound()
  }

  const mdxContent = await serializeMDX(post.content)
  const readingTime = getReadingTime(post.content)

  // Get related posts by tags
  const tagIds = post.post_tags.map((pt) => pt.tags.id)
  const relatedPosts = await getRelatedPosts(post.id, tagIds, 3)

  return (
    <article className={styles.article}>
      <Link href="/blog" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" /> All posts
      </Link>

      <header>
        <h1>{post.title}</h1>
        <div className={styles.byline}>
          <span>{post.author || 'Brian Steele'}</span>
          {post.published_at && (
            <time dateTime={post.published_at}>
              {format(new Date(post.published_at), 'MMMM d, yyyy')}
            </time>
          )}
          <span>{readingTime.text}</span>
        </div>
        {post.featured_image_url && (
          <Image
            src={post.featured_image_url}
            alt=""
            width={1200}
            height={600}
            className={styles.cover}
            sizes="(max-width: 840px) 90vw, 780px"
            loading="eager"
            fetchPriority="high"
          />
        )}
      </header>

      <div className={`prose-light ${styles.copy}`}>{mdxContent}</div>

      <nav aria-label="Post topics" className={styles.filters}>
        {post.post_tags.map(({tags}) => (
          <Link key={tags.id} href={`/blog?tag=${tags.slug}`}>{tags.name}</Link>
        ))}
      </nav>
      {relatedPosts.length > 0 && (
        <section className={styles.related}>
          <h2>Related posts</h2>
          {relatedPosts.map(related => (
            <Link key={related.id} href={`/blog/${related.slug}`}>
              <div>
                <h3>{related.title}</h3>
                <p>{related.excerpt}</p>
              </div>
              <ArrowUpRight size={19} aria-hidden="true" />
            </Link>
          ))}
        </section>
      )}
    </article>
  )
}

export const revalidate = 3600
