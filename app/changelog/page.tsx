import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import changelog, { AUTHORS, groupByMonth, releaseAuthors, type Author, type ChangeItem } from '@/data/changelog'
import { Brand } from '@/components/brand'
import { SiteLinks } from '@/components/site-links'
import { ChangelogRail } from '@/components/changelog-rail'
import { ChangelogMore } from '@/components/changelog-more'
import { ChangelogSiteHistory } from '@/components/changelog-site-history'
import { DRIFT_ENABLED } from '@/lib/drift'

export const metadata: Metadata = {
  alternates: { canonical: '/changelog' },
  title: 'Changelog',
  description: "What's new in Hitman's Library.",
}

const DOT_COLOR: Record<ChangeItem['type'], string> = {
  new:      'bg-[var(--color-success)]',
  improved: 'bg-[var(--color-running)]',
  fixed:    'bg-ink-4',
  // Shipped but not working as claimed: a hollow dot, the fixed dot's
  // outline. Same register as Fixed so the page's colour grammar stays
  // three words, not four.
  open:     'bg-transparent border border-ink-4',
}

const TYPE_LABEL: Record<ChangeItem['type'], string> = {
  new:      'New',
  improved: 'Improved',
  fixed:    'Fixed',
  open:     'Open',
}

const TYPE_TEXT: Record<ChangeItem['type'], string> = {
  // Full strength, never dimmed: the /70 versions measured 2.28–4.19:1 and
  // failed readable (work order 2). All three clear 4.5:1 at full opacity.
  new:      'text-[var(--color-success)]',
  improved: 'text-[var(--color-running)]',
  fixed:    'text-ink-4',
  open:     'text-ink-4',
}

/**
 * A person, as one disc — used per change line, where eight photographs down
 * a single column would shout over the text they are annotating.
 *
 * Monochrome on purpose: green and blue already mean New and Improved on this
 * page, and a second colour system competing with that one would make both
 * harder to read rather than either easier.
 */
function Monogram({ author }: { author: Author }) {
  return (
    <span
      className={[
        'shrink-0 inline-flex items-center justify-center select-none',
        'w-[18px] h-[18px] rounded-full border border-edge-strong bg-muted',
        // text-micro carries 0.08em of tracking, which on a single centred
        // glyph is half a letter of drift to the right. Set flat here.
        'font-mono text-[11px] leading-none tracking-normal text-ink-2',
      ].join(' ')}
    >
      <span aria-hidden="true">{AUTHORS[author].name.charAt(0)}</span>
      <span className="sr-only">{AUTHORS[author].name}</span>
    </span>
  )
}

/**
 * A person, as their face. Only the byline gets one — seen once per release,
 * at the top, where there is room to read it as a face rather than a speck.
 *
 * The ring is the page ground drawn back around each disc: the pair overlap,
 * and without it the one behind reads as a dent in the one in front.
 */
function Avatar({ author }: { author: Author }) {
  const person = AUTHORS[author]
  return (
    <Image
      src={person.avatar}
      alt={person.name}
      width={20}
      height={20}
      className="w-5 h-5 rounded-full object-cover ring-[2.5px] ring-background border border-edge-strong"
    />
  )
}

/** Lines a release shows before the rest fold away. */
const VISIBLE_ITEMS = 3

/**
 * One change. The type leads, above the sentence, at every width: it used to
 * hold a column of its own at the far right on desktop, away from the line it
 * labels, and at 393px a trailing label left the text 200px wide.
 */
function ChangeLine({ item, attribute }: { item: ChangeItem; attribute: boolean }) {
  return (
    <div className="grid grid-cols-[6px_auto_minmax(0,1fr)] gap-x-[9px] gap-y-0.5 items-start">
      <div className="col-start-1 row-start-1 self-center">
        <div className={`w-1.5 h-1.5 rounded-full ${DOT_COLOR[item.type]}`} />
      </div>
      {attribute && item.author && (
        <div className="col-start-2 row-start-1">
          <Monogram author={item.author} />
        </div>
      )}
      <span className={`col-start-3 row-start-1 self-center text-micro max-sm:text-[11px] max-sm:leading-none ${TYPE_TEXT[item.type]}`}>
        {TYPE_LABEL[item.type]}
      </span>
      <div className="col-start-3 row-start-2 min-w-0">
        <p className="text-reading text-ink-2 max-sm:text-[15px] max-sm:leading-[1.5] [overflow-wrap:anywhere]">
          {item.text}
        </p>
      </div>
    </div>
  )
}

function formatDate(iso: string) {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

export default async function ChangelogPage(
  { searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> },
) {
  const months = groupByMonth(changelog)
  // Per-site filter (Phase 1): /changelog?site=<id> reads extraction_history
  // events for one site. Invalid values render the plain page.
  let siteId: number | null = null
  if (DRIFT_ENABLED && searchParams) {
    const params = await searchParams
    const raw = Array.isArray(params.site) ? params.site[0] : params.site
    const n = parseInt(raw ?? '', 10)
    if (Number.isFinite(n)) siteId = n
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-edge bg-background/90 backdrop-blur-md">
        <div className="max-w-[640px] mx-auto px-6 h-12 flex items-center justify-between">
          <Brand />
          <span className="text-meta text-ink-4">Changelog</span>
        </div>
      </nav>

      {/* Below the nav in the document as well as on screen, so the sticky
          offset has something to sit under rather than push down. */}
      <ChangelogRail months={months} />

      <SiteLinks />

      <main className="max-w-[640px] mx-auto px-6 pt-7 xl:pt-14 pb-32">

        {/* Page header */}
        <div className="mb-8 xl:mb-14">
          <h1 className="text-display text-foreground mb-2">
            Changelog
          </h1>
          <p className="text-bodytext text-ink-3">
            What's new in Hitman's Library
          </p>
        </div>

        {/* Per-site extraction history, when ?site= names a site. */}
        {siteId != null && <ChangelogSiteHistory siteId={siteId} />}

        {/* Releases */}
        <div className="space-y-0">
          {months.map((month, mi) => (
            <section key={month.id} id={month.id} className="scroll-mt-16">

              {/* Where a month turns over. The first needs no marker — the
                  page header has just said what you are looking at. */}
              {mi > 0 && (
                <div className="relative flex gap-8 pb-8 max-sm:gap-5 max-sm:pb-6">
                  <div className="absolute left-[5px] top-0 bottom-0 w-px bg-edge" />
                  <div className="shrink-0 w-[11px]" />
                  <span className="text-micro text-ink-4">
                    {month.label} {month.year}
                  </span>
                </div>
              )}

              {month.releases.map(({ index: i }) => {
            const release = changelog[i]
            const authors = releaseAuthors(release)
            // One person's release says so once, beside the date. Only a
            // release with more than one hand in it needs each line named.
            const attributeItems = authors.length > 1
            return (
            <div
              key={i}
              id={`rel-${i}`}
              data-release-index={i}
              className="relative flex gap-8 pb-14 last:pb-0 max-sm:gap-5 max-sm:pb-11 scroll-mt-16"
            >

              {/* Timeline line */}
              {i < changelog.length - 1 && (
                <div className="absolute left-[5px] top-[11px] -bottom-8 w-px bg-edge" />
              )}

              {/* Timeline dot */}
              <div className="relative shrink-0 mt-[4px]">
                <div className={[
                  'w-[11px] h-[11px] rounded-full border-2',
                  i === 0
                    ? 'bg-foreground border-foreground'
                    : 'bg-background border-edge-strong',
                ].join(' ')} />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">

                {/* Date + byline + latest badge */}
                <div className="flex items-center gap-2 mb-1">
                  <time className="text-meta text-ink-3">
                    {formatDate(release.date)}
                  </time>
                  {authors.length > 0 && (
                    <span className="flex items-center -space-x-1 ml-0.5">
                      {authors.map(a => (
                        <Avatar key={a} author={a} />
                      ))}
                    </span>
                  )}
                  {i === 0 && (
                    <span className="h-5 px-2 inline-flex items-center rounded-full bg-foreground text-background text-[11px] font-[600] tracking-[0.02em]">
                      Latest
                    </span>
                  )}
                </div>

                {/* Release title */}
                <h2 className="text-heading text-foreground mb-1.5">
                  {release.title}
                </h2>

                {/* Optional description */}
                {release.description && (
                  <p className="text-reading text-ink-2 mb-4">
                    {release.description}
                  </p>
                )}

                {/* Change items. A long release shows its first three;
                    the rest fold behind one button. The newest opens. */}
                {(() => {
                  const shown = release.items.slice(0, VISIBLE_ITEMS)
                  const rest = release.items.slice(VISIBLE_ITEMS)
                  const line = (item: ChangeItem, j: number) => (
                    <ChangeLine key={j} item={item} attribute={attributeItems} />
                  )
                  return (
                    <div className="mt-4">
                      <div className="space-y-3">{shown.map(line)}</div>
                      {rest.length > 0 && (
                        <ChangelogMore id={`rel-${i}-more`} count={rest.length} defaultOpen={i === 0}>
                          {rest.map((item, j) => line(item, j + VISIBLE_ITEMS))}
                        </ChangelogMore>
                      )}
                    </div>
                  )
                })()}
              </div>
            </div>
            )
              })}
            </section>
          ))}
        </div>

        <p className="text-meta text-ink-4 mt-10">
          Feb 23, 2026 — first commit
        </p>
      </main>
    </div>
  )
}
