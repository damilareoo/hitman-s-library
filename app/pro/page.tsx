import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr'
import { Brand } from '@/components/brand'
import { SiteLinks } from '@/components/site-links'
import { ProCard } from '@/components/pro-card'
import { ProExtras } from '@/components/pro-extras'
import { loadProSample } from '@/lib/read/pro-sample'
import { lifetimeSeatsLeft } from '@/lib/pro/lifetime'
import { getSql } from '@/lib/db'

export const metadata: Metadata = {
  alternates: { canonical: '/pro' },
  title: 'Pro',
  description: "Search by palette and font, redesign alerts, site history, monthly trends, and the library inside your AI tools.",
}

// Live library data (trends, the colour-search demo), rendered per request.
export const dynamic = 'force-dynamic'

export default async function ProPage() {
  const [sample, seatsLeft] = await Promise.all([
    loadProSample().catch(() => ({ trends: [] as string[], demo: [], redesign: null })),
    // Founding lifetime seats, refreshed with the page; unknown (null) if the read fails.
    lifetimeSeatsLeft(getSql()).catch(() => null),
  ])
  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 border-b border-edge bg-background/90 backdrop-blur-md">
        {/* The same column as the cards below, so the bar lines up with them. */}
        <div className="max-w-[380px] mx-auto px-4 sm:px-0 h-12 flex items-center justify-between box-content">
          <Brand />
          <Link href="/" className="inline-flex items-center gap-1.5 h-8 -mr-2.5 px-2.5 rounded-[10px] text-meta text-ink-3 hover:text-ink hover:bg-foreground/[0.05] transition-colors focus-visible:outline-2 focus-visible:outline-pro">
            <ArrowLeft className="w-3.5 h-3.5" weight="bold" aria-hidden /> Library
          </Link>
        </div>
      </nav>
      <SiteLinks />
      <main id="top" className="px-4 pt-8 sm:pt-12 pb-32 flex flex-col items-center gap-8">
        <ProCard seatsLeft={seatsLeft} />
        <ProExtras sample={sample} />
      </main>
    </div>
  )
}
