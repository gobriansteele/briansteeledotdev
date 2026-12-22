import './globals.css'
import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { Analytics } from '@vercel/analytics/next'
import { InlineScript } from '@/components/InlineScript'
import { lightScript } from '@/lib/light-script'

const display = localFont({
  src: './fonts/fraunces.woff2',
  variable: '--font-display',
  weight: '100 900',
})
const sans = localFont({
  src: './fonts/dm-sans.woff2',
  variable: '--font-body',
  weight: '100 900',
})
const handwriting = localFont({
  src: './fonts/caveat.woff2',
  variable: '--font-hand',
  weight: '400 700',
})

export const metadata: Metadata = {
  metadataBase: new URL('https://briansteele.dev'),
  title: {
    default: 'Brian Steele - Head of Engineering at Honor Education',
    template: '%s | Brian Steele',
  },
  description: 'Head of Engineering at Honor Education. Writing about AI, leadership, and software engineering.',
  keywords: ['AI', 'Leadership', 'Software Engineering', 'Full Stack', 'Machine Learning'],
  authors: [{ name: 'Brian Steele' }],
  creator: 'Brian Steele',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://briansteele.dev',
    siteName: 'Brian Steele',
    title: 'Brian Steele - Head of Engineering at Honor Education',
    description: 'Head of Engineering at Honor Education. Writing about AI, leadership, and software engineering.',
    images: [{ url: 'https://briansteele.dev/cafe/card.jpg', width: 1200, height: 630, alt: 'A green corner coffee shop in Minneapolis with “Brian Steele” over the door' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Brian Steele',
    description: 'Head of Engineering at Honor Education',
    images: ['https://briansteele.dev/cafe/card.jpg'],
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning
      className={`${display.variable} ${sans.variable} ${handwriting.variable}`}>
      <body className="antialiased">
        <InlineScript html={lightScript} />
        <div className="min-h-dvh">
          {children}
        </div>
        <Analytics />
      </body>
    </html>
  )
}
