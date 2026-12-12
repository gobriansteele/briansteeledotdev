import { ImageResponse } from 'next/og'
import { getPostBySlug } from '@/lib/queries/posts'

// The social card for posts without a cover image, in the bar's colours.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await getPostBySlug(slug)
  if (!post) return new Response('Not found', { status: 404 })

  return new ImageResponse(
    (
      <div style={{
        width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
        justifyContent: 'space-between', padding: '64px 72px',
        backgroundColor: '#fff7e2', backgroundImage: 'linear-gradient(135deg, #fff7e2 55%, #f4cf96)',
        color: '#302016',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 30, letterSpacing: '0.08em', color: '#963916' }}>
          <svg width="76" height="66" viewBox="0 0 64 56" fill="none" style={{ marginRight: 20 }}>
            <path d="M10 14h36v14a18 18 0 0 1-36 0z" fill="#6f3413" />
            <path d="M10 14h36v5h-36z" fill="#c98342" />
            <path d="M10 14h36v14a18 18 0 0 1-36 0zM46 19h3a7.5 7.5 0 0 1 0 15h-4M9 52h38"
              stroke="#302016" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          FROM THE NOTEBOOK
        </div>
        <div style={{
          display: 'flex', fontSize: post.title.length > 60 ? 64 : 82,
          lineHeight: 1.08, letterSpacing: '-0.02em',
        }}>
          {post.title}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 32, borderTop: '3px solid #302016', paddingTop: 26 }}>
          <span>Brian Steele</span>
          <span style={{ color: '#963916' }}>briansteele.dev</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } },
  )
}
