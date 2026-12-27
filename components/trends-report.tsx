// components/trends-report.tsx
// Trends: what the sites added to the library in the last 30 days do
// differently from the ones before them. Three headline trends, open to
// everyone, each shown rather than said: the typeface set large, the colours
// as swatches, the shares as now-against-before bars, and the newest sites
// that show it. Pro members then get every typeface and accent colour as a
// row they can open. Every section is one card.
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CaretRight } from '@phosphor-icons/react'
import { BTN, CARD, ICON } from '@/components/member-card'
import { FadeImg } from '@/components/fade-img'
import { useAccount, openSignIn } from '@/lib/account-client'
import type { Trends, TrendRow, Example, Share } from '@/lib/trends/compute'
import type { Highlights, HueHighlight, Move } from '@/lib/trends/highlights'

type Report =
  | (Trends & { pro: true; highlights: Highlights })
  | { pro: false; highlights: Highlights; recentCount: number; earlierCount: number }

const pct = (x: number) => `${Math.round(x * 100)}%`
const FAMILY_SWATCH: Record<string, string> = { Red: '#d9412b', Orange: '#e8862a', Yellow: '#e2b52a', Green: '#3f9d5a', Teal: '#2a9d9a', Blue: '#2f6be0', Purple: '#7a4fd6', Pink: '#d65a9a' }

function Card({ title, aside, note, foot, i = 0, children }: { title: string; aside?: React.ReactNode; note?: string; foot?: React.ReactNode; i?: number; children: React.ReactNode }) {
  return (
    <section className={CARD.shell + ' card-enter'} style={{ '--i': i } as React.CSSProperties}>
      <div className={CARD.head}><span>{title}</span>{aside}</div>
      <div className={CARD.pad + ' py-2'}>{children}</div>
      {foot ?? (note && <div className={CARD.foot + ' px-4'}><span className={CARD.meta}>{note}</span></div>)}
    </section>
  )
}

/**
 * Now against before, as two thin bars on one scale with the shares beside
 * them. The bars are the picture; the numbers are what a screen reader hears.
 */
function Compare({ now, before, className = '' }: Move & { className?: string }) {
  const max = Math.max(now, before)
  const w = (x: number) => (max > 0 ? Math.max(0.02, x / max) : 0)
  return (
    <dl className={'grid grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-cols-[52px_minmax(0,1fr)_36px] items-center gap-x-2.5 sm:gap-x-3 gap-y-1.5 ' + className}>
      {([['Now', now, 'bg-foreground/75'], ['Before', before, 'bg-foreground/25']] as const).map(([k, v, fill]) => (
        <div key={k} className="contents">
          <dt className="text-[12px] text-ink-4">{k}</dt>
          <dd aria-hidden="true" className="h-1.5 rounded-full bg-foreground/[0.06] overflow-hidden">
            <span className={'block h-full rounded-full bar-grow ' + fill} style={{ transform: `scaleX(${w(v)})` }} />
          </dd>
          <dd className="text-right text-[13px] font-[560] text-ink tabular-nums">{pct(v)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The newest sites showing a trend, in the card's footer: thumbnail and domain, each opening the site. */
function SeenOn({ label = 'Seen on', examples }: { label?: string; examples: Example[] }) {
  if (!examples.length) return null
  return (
    <div className={CARD.foot + ' pl-4 gap-1'}>
      <span className={CARD.meta + ' mr-1 shrink-0'}>{label}</span>
      <ul className="flex items-center gap-0.5 min-w-0">
        {examples.map((e, i) => (
          <li key={e.slug} className={'min-w-0' + (i === 2 ? ' max-sm:hidden' : '')}>
            <Link href={`/site/${e.slug}`} title={e.slug} className={CARD.footBtn + ' max-w-[140px] sm:max-w-[200px] px-2 gap-2 text-ink-2'}>
              <span className="w-6 h-4 shrink-0 rounded-[3px] overflow-hidden bg-muted border border-black/[0.06] dark:border-white/[0.12]">
                {e.thumb && <FadeImg src={e.thumb} className="w-full h-full object-cover object-top" />}
              </span>
              <span className="truncate">{e.slug.replace(/\/.*$/, '')}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One accent family: its swatch, which way it moved, and the two shares. */
function HueColumn({ h, dir }: { h: HueHighlight; dir: string }) {
  return (
    <div className="min-w-0">
      <span aria-hidden="true" className="block h-14 rounded-[10px] border border-black/[0.06] dark:border-white/[0.12]" style={{ background: h.hex ?? FAMILY_SWATCH[h.name] }} />
      <p className="mt-3 flex items-baseline gap-2">
        <span className="text-[15px] font-[620] tracking-[-0.02em] text-ink">{h.name}</span>
        <span className="text-[12px] text-ink-4">{dir}</span>
      </p>
      <Compare now={h.now} before={h.before} className="mt-2.5" />
    </div>
  )
}

/** A share at a glance: the number now, what it says, and the two bars. */
function Glance({ label, v }: { label: string; v: Share }) {
  return (
    <div className="min-w-0">
      <p className="text-[26px] font-[640] tracking-[-0.03em] leading-none text-ink tabular-nums">{pct(v.recent)}</p>
      <p className="mt-2 text-[12.5px] text-ink-3">{label}</p>
      <Compare now={v.recent} before={v.earlier} className="mt-3" />
    </div>
  )
}

/** The three headline trends, open to everyone. */
function HighlightCards({ h }: { h: Highlights }) {
  return (
    <>
      {h.font && (
        <Card i={0} title="Typeface" aside={<span className="text-[12px] text-ink-4">{h.font.before > 0 ? 'Spreading' : 'New this month'}</span>} foot={<SeenOn examples={h.font.examples} />}>
          <div className="py-4">
            <p className="text-[34px] sm:text-[44px] font-[620] tracking-[-0.035em] leading-[1.05] text-ink break-words">{h.font.name}</p>
            <p className="mt-2 text-[13px] text-ink-3">Share of new sites using it</p>
            <Compare now={h.font.now} before={h.font.before} className="mt-3 sm:max-w-[360px]" />
          </div>
        </Card>
      )}
      {h.colour && (
        <Card i={1} title="Accent colour" aside={<span className="text-[12px] text-ink-4">Each site’s most vivid colour</span>} foot={<SeenOn label={`${h.colour.up.name} on`} examples={h.colour.up.examples} />}>
          <div className="py-4 grid grid-cols-2 gap-4 sm:gap-6">
            <HueColumn h={h.colour.up} dir="Up" />
            <HueColumn h={h.colour.down} dir={h.colour.down.now > 0 ? 'Down' : 'Faded out'} />
          </div>
        </Card>
      )}
      <Card i={2} title="At a glance" aside={<span className="text-[12px] text-ink-4">Share of new sites</span>} note="Only sites in the library, not the whole web.">
        <div className="py-4 grid grid-cols-2 gap-4 sm:gap-6">
          <Glance label="Set a serif" v={h.serif} />
          <Glance label="Are dark pages" v={h.dark} />
        </div>
      </Card>
    </>
  )
}

/** The legend, once per card: what the two bars mean. */
const Legend = () => (
  <span className="flex items-center gap-3 text-[11.5px] text-ink-4">
    <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 rounded-full bg-foreground/70" />Now</span>
    <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 rounded-full bg-foreground/20" />Before</span>
  </span>
)

/** One trend: its name, the change in words, two bars, three sites, and a way in. */
function Row({ href, label, swatch, now, before, max, examples }: {
  href: string; label: string; swatch?: string; now: number; before: number; max: number; examples: TrendRow['examples']
}) {
  const w = (x: number) => `${max > 0 ? Math.max(2, Math.round((x / max) * 100)) : 0}%`
  return (
    <li className="border-t border-edge-faint first:border-t-0">
      <Link href={href} className="group -mx-2 px-2 py-3 rounded-[10px] grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 hover:bg-foreground/[0.03] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-pro">
        <span className="min-w-0">
          <span className="flex items-center gap-2 text-[14px] font-[560] text-ink truncate">
            {swatch && <span aria-hidden="true" className="w-3 h-3 rounded-full shrink-0" style={{ background: swatch }} />}
            {label}
          </span>
          <span className="block mt-0.5 text-[12.5px] text-ink-3">{pct(now)} of new sites · was {pct(before)}</span>
          <span className="mt-2 flex flex-col gap-1 max-w-[240px]" aria-hidden="true">
            <span className="h-1.5 rounded-full bg-foreground/70" style={{ width: w(now) }} />
            <span className="h-1.5 rounded-full bg-foreground/20" style={{ width: w(before) }} />
          </span>
        </span>
        <span className="flex items-center gap-2">
          <span className="flex -space-x-2 max-sm:hidden">
            {examples.map(e => (
              <span key={e.slug} title={e.slug} className="w-9 h-9 rounded-full overflow-hidden border-2 border-popover bg-muted">
                {e.thumb && <FadeImg src={e.thumb} className="w-full h-full object-cover object-top" />}
              </span>
            ))}
          </span>
          <CaretRight className={ICON.inline + ' text-ink-4 group-hover:text-ink transition-colors'} weight="bold" />
        </span>
      </Link>
    </li>
  )
}

export function TrendsReport() {
  const { status, pro } = useAccount()
  const [r, setR] = useState<Report | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let off = false
    fetch('/api/trends').then(res => res.json()).then(b => { if (!off) { if (b.error) setFailed(true); else setR(b) } }).catch(() => { if (!off) setFailed(true) })
    return () => { off = true }
  }, [pro])

  const month = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div>
      <div className="mb-10">
        <p className={CARD.label}>{month}</p>
        <h1 className="mt-2 text-display text-foreground">Trends</h1>
        <p className="mt-2 text-bodytext text-ink-3 text-balance">
          {r
            ? <>What the {r.recentCount} sites added to the library in the last 30 days do differently from the {r.earlierCount} before them.</>
            : <>What the newest sites in the library do differently.</>}
        </p>
      </div>

      {failed && <p className="text-meta text-ink-4">Trends are unavailable right now.</p>}
      {!r && !failed && (
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading trends">
          {['h-[236px]', 'h-[246px]', 'h-[200px]'].map(h => <div key={h} className={h + ' rounded-[16px] bg-muted animate-pulse'} />)}
        </div>
      )}

      {r && (
        <div className="flex flex-col gap-4">
          <HighlightCards h={r.highlights} />

          {r.pro ? (
            <>
              {(() => {
                const rows = r.fonts.slice(0, 8).map(f => ({ ...f, now: r.recentCount ? f.recent / r.recentCount : 0, before: r.earlierCount ? f.earlier / r.earlierCount : 0 }))
                const max = Math.max(...rows.flatMap(x => [x.now, x.before]))
                return (
                  <Card title="Typefaces" aside={<Legend />} note="Open a typeface to see every site using it.">
                    <ul>{rows.map(x => <Row key={x.name} href={`/?font=${encodeURIComponent(x.name)}`} label={x.name} now={x.now} before={x.before} max={max} examples={x.examples} />)}</ul>
                  </Card>
                )
              })()}
              {(() => {
                const rows = r.hues.filter(h => h.name !== 'Neutral' && h.hex)
                const max = Math.max(...rows.flatMap(x => [x.recent, x.earlier]))
                return (
                  <Card title="Accent colours" aside={<Legend />} note="Each site’s most vivid colour, grouped by family. Open one to see sites near it.">
                    <ul>{rows.map(h => <Row key={h.name} href={`/?pal=${h.hex!.replace('#', '')}`} label={h.name} swatch={FAMILY_SWATCH[h.name]} now={h.recent} before={h.earlier} max={max} examples={h.examples} />)}</ul>
                  </Card>
                )
              })()}
            </>
          ) : (
            <section className={CARD.shell + ' card-enter'} style={{ '--i': 3 } as React.CSSProperties}>
              <div className={CARD.head}><span>The full report</span><span className={CARD.proPill}>Pro</span></div>
              <div className={CARD.pad + ' py-4'}>
                <p className={CARD.title}>See the sites behind every trend</p>
                <p className={CARD.body + ' mt-1'}>Each typeface and colour on the rise, with the newest sites using it, one tap from all of them. Updated daily, and emailed to you each month.</p>
              </div>
              <div className={CARD.foot + ' justify-end'}>
                {status === 'signed-in'
                  ? <Link href="/pro" className={BTN.primary}>Get Pro</Link>
                  : <button onClick={() => openSignIn('join')} className={BTN.primary}>Join to see it</button>}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
