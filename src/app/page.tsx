import { Suspense } from 'react'
import Link from 'next/link'
import { About, Experience, SocialContacts } from '@/components'
import { RecentPosts } from '@/components/RecentPosts'
import { CoffeeBar } from '@/components/coffee/CoffeeBar'
import { getPostPreviews } from '@/lib/queries/posts'
import { getCurrentCoffee } from '@/lib/queries/coffee'

export default function Home() {
  const previews = getPostPreviews()
  const suggestions = previews.then(posts => {
    const links = posts.map(({ title, slug }) => ({ title, slug }))
    const first = links.findIndex(link => link.slug === 'coffee-ai-and-taste')
    if (first > 0) links.unshift(...links.splice(first, 1))
    return links
  })

  return (
    <CoffeeBar
      suggestions={suggestions}
      coffee={getCurrentCoffee()}
      sections={{
        about: <About />,
        experience: <Experience />,
        'recent-posts': (
          <Suspense fallback={<Link href="/blog">Read all posts</Link>}>
            <RecentPosts previews={previews} />
          </Suspense>
        ),
        contact: <SocialContacts />,
      }}
    />
  )
}
