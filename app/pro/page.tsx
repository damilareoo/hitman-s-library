import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr'
import { Brand } from '@/components/brand'
import { SiteLinks } from '@/components/site-links'
import { ProCard } from '@/components/pro-card'
import { ProExtras } from '@/components/pro-extras'
import { loadProSample, EMPTY_SAMPLE } from '@/lib/read/pro-sample'
import { lifetimeSeatsLeft } from '@/lib/pro/lifetime'
import { getSql } from '@/lib/db'

export const metadata: Metadata = {
  alternates: { canonical: '/pro' },
  title: 'Pro',
  description: "Search by palette and font, redesign alerts, site history, monthly trends, and the library inside your AI tools.",
}

/** One column on phones (up to 480 wide), two from lg, aligned with the bar. */
const WIDTH = 'w-full max-w-[480px] lg:max-w-[1000px] mx-auto px-4 lg:px-6'

// Live library data (trends, the colour-search demo), rendered per request.
export const dynamic = 'force-dynamic'

export default async function ProPage() {
  const [sample, seatsLeft] = await Promise.all([
    loadProSample().catch(() => EMPTY_SAMPLE),
    // Founding lifetime seats, refreshed with the page; unknown (null) if the read fails.
    lifetimeSeatsLeft(getSql()).catch(() => null),
  ])
  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 border-b border-edge bg-background/90 backdrop-blur-md">
        {/* The same width as the columns below, so the bar lines up with them. */}
        <div className={WIDTH + ' h-12 flex items-center justify-between'}>
          <Brand />
          <Link href="/" className="inline-flex items-center gap-1.5 h-8 -mr-2.5 px-2.5 rounded-[10px] text-meta text-ink-3 hover:text-ink hover:bg-foreground/[0.05] transition-colors focus-visible:outline-2 focus-visible:outline-pro">
            <ArrowLeft className="w-3.5 h-3.5" weight="bold" aria-hidden /> Library
          </Link>
        </div>
      </nav>
      <SiteLinks />
      {/* Desktop: the membership card stays pinned on the left, so the price is
          always one glance away, while the proof scrolls on the right. Phones
          and tablets: one column, the card first. */}
      <main id="top" className={WIDTH + ' pt-6 sm:pt-10 pb-32 grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-12 lg:items-start'}>
        <div className="lg:sticky lg:top-[76px]">
          <ProCard seatsLeft={seatsLeft} />
        </div>
        <ProExtras sample={sample} />
      </main>
    </div>
  )
}
