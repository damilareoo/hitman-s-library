// components/trends-report.tsx
// Trends as a monthly issue, made only of the library's own material: the
// colour census (every site this month and before as a sliver of its real
// colour), the headline colour and typeface with the sites behind them, a
// ledger of shares, and, for Pro, the index of everything else that moved.
// Nothing here is decoration: each mark is a site or a share. Colour comes
// only from sites; amber only on the Pro card.
'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CaretDown, CaretUp } from '@phosphor-icons/react'
import { BTN, CARD } from '@/components/member-card'
import { FadeImg } from '@/components/fade-img'
import { ChangelogMore } from '@/components/changelog-more'
import { ArrivePct, ArriveReveal } from '@/components/trends-arrive'
import { useAccount, openSignIn } from '@/lib/account-client'
import type { Example, Share, Sliver } from '@/lib/trends/compute'
import type { Highlights } from '@/lib/trends/highlights'
import type { MoverRow, MoverSet, Report as Movers } from '@/lib/trends/movers'

type Head = { highlights: Highlights; recentCount: number; earlierCount: number; census: { recent: Sliver[]; earlier: Sliver[] }; firstAt: string | null }
type Report =
  | (Head & { pro: true; report: Movers })
  | (Head & { pro: false; preview: { fonts: MoverRow[]; hues: MoverRow[] } })

const pct = (x: number) => `${Math.round(x * 100)}%`
const domain = (slug: string) => slug.replace(/\/.*$/, '')
const SWATCH_EDGE = 'border border-black/[0.06] dark:border-white/[0.14]'

/** Months since the library's first, counting that month as No. 1. */
function issueNo(firstAt: string | null, now = new Date()) {
  if (!firstAt) return null
  const f = new Date(firstAt)
  return (now.getUTCFullYear() - f.getUTCFullYear()) * 12 + (now.getUTCMonth() - f.getUTCMonth()) + 1
}

/** A section of the issue: a small kicker on a hairline, the content across the full width. */
function Section({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={'pt-5 pb-10 sm:pb-12 border-t border-edge ' + className}>
      <h2 className={CARD.label + ' mb-6'}>{label}</h2>
      {children}
    </section>
  )
}

/** Band labels sit in a narrow rail; everything aligned to the band uses the same columns. */
const RAIL = 'grid grid-cols-1 sm:grid-cols-[96px_minmax(0,1fr)] gap-x-5'

// ─── The colour census ────────────────────────────────────────────────────

type Active = { band: 'recent' | 'earlier'; i: number } | null

/**
 * One band of the census. One tab stop: arrow keys move along it, Enter opens
 * the site. The pointer is read from its x position, so slivers under a pixel
 * wide still answer. A mouse click opens the site; on touch the first tap
 * names it and a second tap on the same sliver opens it.
 */
function CensusBand({ id, label, slivers, tall, active, setActive, focus }: {
  id: 'recent' | 'earlier'; label: string; slivers: Sliver[]; tall?: boolean; active: Active; setActive: (a: Active) => void
  /** The headline family: its slivers stay full strength, the rest step back, until the census is explored. */
  focus: string | null
}) {
  const router = useRouter()
  const uid = useId()
  const ref = useRef<HTMLDivElement>(null)
  const pointer = useRef<string>('mouse')
  const n = slivers.length
  const mine = active?.band === id ? active.i : null
  const at = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect()
    return Math.max(0, Math.min(n - 1, Math.floor(((clientX - r.left) / r.width) * n)))
  }
  const open = (i: number) => router.push(`/site/${slivers[i].slug}`)
  if (!n) return null
  return (
    <div className={RAIL + ' gap-y-1.5 items-end'}>
      <p className="flex items-baseline justify-between sm:block text-[12.5px] text-ink-3">
        <span>{label}</span>
        <span className="sm:block sm:mt-0.5 text-[15px] font-[600] text-ink tabular-nums">{n}</span>
      </p>
      <div className="relative min-w-0">
        <ArriveReveal>
          <div
            ref={ref}
            role="listbox"
            tabIndex={0}
            aria-label={`${label}: ${n} sites, each one sliver of its colour`}
            aria-activedescendant={mine !== null ? `${uid}-${mine}` : undefined}
            onPointerMove={e => { if (e.pointerType === 'mouse') setActive({ band: id, i: at(e.clientX) }) }}
            onPointerLeave={e => { if (e.pointerType === 'mouse' && document.activeElement !== ref.current) setActive(null) }}
            onPointerDown={e => { pointer.current = e.pointerType }}
            onClick={e => {
              const i = at(e.clientX)
              if (pointer.current !== 'mouse' && mine !== i) { setActive({ band: id, i }); return }
              open(i)
            }}
            onFocus={e => { if (mine === null && e.currentTarget.matches(':focus-visible')) setActive({ band: id, i: 0 }) }}
            onBlur={() => { if (mine !== null) setActive(null) }}
            onKeyDown={e => {
              const cur = mine ?? 0
              const go = (i: number) => { e.preventDefault(); setActive({ band: id, i: Math.max(0, Math.min(n - 1, i)) }) }
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(cur + 1)
              else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(cur - 1)
              else if (e.key === 'Home') go(0)
              else if (e.key === 'End') go(n - 1)
              else if (e.key === 'Enter') { e.preventDefault(); open(cur) }
            }}
            className={'flex w-full cursor-pointer overflow-hidden rounded-[5px] ' + (tall ? 'h-20 sm:h-28 gap-px' : 'h-6 sm:h-8') + ' focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pro'}
          >
            {slivers.map((s, i) => (
              <span key={s.slug} id={`${uid}-${i}`} role="option" aria-selected={mine === i} aria-label={`${domain(s.slug)}, ${s.hex}`}
                className="flex-1 min-w-0 h-full transition-[filter] duration-200 ease-[var(--ease-sig)] motion-reduce:transition-none"
                style={{ background: s.hex, filter: focus && active === null && s.family !== focus ? 'grayscale(1) contrast(0.85)' : undefined }} />
            ))}
          </div>
        </ArriveReveal>
        {/* The active sliver, marked under the band rather than over the colour. */}
        <span aria-hidden="true" className="sm:hidden absolute -bottom-2.5 h-0.5 bg-foreground transition-opacity duration-100"
          style={{ left: `${((mine ?? 0) / n) * 100}%`, width: `max(3px, ${100 / n}%)`, opacity: mine === null ? 0 : 1 }} />
      </div>
    </div>
  )
}

function Census({ census, h }: { census: Head['census']; h: Highlights }) {
  const [active, setActive] = useState<Active>(null)
  const s = active ? census[active.band][active.i] : null
  const up = h.colour?.up ?? null
  const focus = up?.name ?? null
  return (
    <div>
      <div className="relative flex flex-col gap-3">
        {/* On wider screens the pointed-at sliver is marked by one line through both bands. */}
        {active && (
          <div aria-hidden="true" className={RAIL + ' max-sm:hidden absolute -inset-y-1.5 inset-x-0 pointer-events-none z-10'}>
            <div className="col-start-2 relative">
              <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground"
                style={{ left: `${((active.i + 0.5) / census[active.band].length) * 100}%` }} />
            </div>
          </div>
        )}
        <CensusBand id="earlier" label="Before" slivers={census.earlier} active={active} setActive={setActive} focus={focus} />
        <CensusBand id="recent" label="This month" slivers={census.recent} tall active={active} setActive={setActive} focus={focus} />
      </div>
      <div className={RAIL}>
        {/* A fixed height (two lines on phones), so naming a sliver never moves the page. */}
        <p className="sm:col-start-2 mt-4 min-h-10 sm:min-h-5 text-[12.5px] leading-5 text-ink-3" aria-live="polite">
          {s
            ? <><span className="text-ink font-[560]">{domain(s.slug)}</span> · <span className="uppercase tabular-nums">{s.hex}</span>{s.vivid ? '' : ' · no vivid colour'}</>
            : focus
              ? <>One sliver per site, in its most vivid colour. {focus} at full strength; point at the bands to see every site.</>
              : <>One sliver per site, in its most vivid colour.</>}
        </p>
      </div>
      {up && h.colour && <ColourLead h={h} />}
    </div>
  )
}

// ─── Pieces ───────────────────────────────────────────────────────────────

/** A big figure: the loudest thing in its section, counting up once when seen. */
function BigNumber({ value, className = '' }: { value: number; className?: string }) {
  return (
    <p className={'font-[650] tracking-[-0.05em] leading-[0.85] text-ink ' + className}>
      <ArrivePct value={value} />
    </p>
  )
}

/** A thumbnail of a site, captioned with its domain, opening its page. */
function SiteThumb({ e }: { e: Example }) {
  if (!e.thumb) return null
  return (
    <Link href={`/site/${e.slug}`} className="group block min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pro rounded-[5px]">
      <span className="block aspect-[16/10] overflow-hidden rounded-[5px] bg-muted border border-edge-faint">
        <FadeImg src={e.thumb} className="w-full h-full object-cover object-top" />
      </span>
      <span className="mt-1.5 block text-[12px] text-ink-3 group-hover:text-ink truncate transition-colors">{domain(e.slug)}</span>
    </Link>
  )
}

/** Now as a thin bar, with a tick where it stood before. One scale per list. */
function TickBar({ now, before, max, className = '' }: { now: number; before: number; max: number; className?: string }) {
  const w = (x: number) => `${max > 0 ? Math.min(100, (x / max) * 100) : 0}%`
  return (
    <span aria-hidden="true" className={'relative block h-1.5 rounded-full bg-foreground/[0.07] ' + className}>
      <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/75" style={{ width: w(now) }} />
      <span className="absolute -top-1 h-3.5 w-[3px] -translate-x-1/2 rounded-full bg-foreground ring-2 ring-background" style={{ left: w(before) }} />
    </span>
  )
}

// ─── Sections ─────────────────────────────────────────────────────────────

/** The headline colour, under the census and aligned to its bands: the number is the loudest thing. */
function ColourLead({ h }: { h: Highlights }) {
  if (!h.colour) return null
  const { up, down } = h.colour
  const sites = up.examples.filter(e => e.thumb).slice(0, 3)
  return (
    <div className={RAIL + ' mt-6'}>
      <div className="sm:col-start-2 min-w-0 flex flex-col lg:flex-row lg:items-end gap-x-10 gap-y-5">
        <BigNumber value={up.now} className="shrink-0 text-[88px] sm:text-[120px]" />
        <div className="min-w-0 flex-1 lg:pb-1.5">
          <p className="flex items-center gap-2.5 text-[22px] sm:text-[26px] font-[620] tracking-[-0.025em] leading-tight text-ink">
            <span aria-hidden="true" className={'size-4 shrink-0 rounded-[4px] ' + SWATCH_EDGE} style={{ background: up.hex ?? undefined }} />
            {up.name}, up from {pct(up.before)}
          </p>
          <p className="mt-1 text-[14px] text-ink-3">
            Of this month’s sites, by their most vivid colour. {down.name} {down.now > 0 ? <>fell to {pct(down.now)} from {pct(down.before)}.</> : <>faded out, from {pct(down.before)}.</>}
          </p>
        </div>
        {sites.length > 0 && <div className="grid grid-cols-3 gap-3 lg:w-[400px] shrink-0">{sites.map(e => <SiteThumb key={e.slug} e={e} />)}</div>}
      </div>
    </div>
  )
}

/**
 * The typeface as the headline, set large in the page's own face (the site
 * never loads Fragment Mono and the like). The library keeps no text
 * positions, so rather than a crop that may land on nothing, the evidence is
 * the sites themselves, small.
 */
function TypeSpecimen({ h }: { h: Highlights }) {
  const f = h.font
  if (!f) return null
  const sites = f.examples.filter(e => e.thumb).slice(0, 3)
  const src = f.specimen
  return (
    <Section label="Typeface">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
        <h3 className="min-w-0 text-[48px] sm:text-[88px] font-[650] tracking-[-0.05em] leading-[0.9] text-ink">{f.name}</h3>
        <BigNumber value={f.now} className="text-[88px] sm:text-[120px]" />
      </div>
      <div className="mt-5 pt-4 border-t border-edge-faint flex flex-col lg:flex-row lg:items-start justify-between gap-x-10 gap-y-5">
        <p className="text-[14px] text-ink-3 max-w-[56ch]">
          Of this month’s sites, {pct(f.now)} use {f.name}, {f.before > 0 ? <>up from {pct(f.before)}</> : 'new this month'}.
          {src && <> First seen here on <Link href={`/site/${src.slug}`} className="text-ink-2 underline underline-offset-2 hover:text-ink">{domain(src.slug)}</Link>, which {src.heading ? 'sets its headings in it' : 'uses it'}.</>}
        </p>
        {sites.length > 0 && <div className="grid grid-cols-3 gap-3 lg:w-[400px] shrink-0">{sites.map(e => <SiteThumb key={e.slug} e={e} />)}</div>}
      </div>
    </Section>
  )
}

function Ledger({ h }: { h: Highlights }) {
  const rows: [string, Share][] = [['Set a serif', h.serif], ['Are dark pages', h.dark]]
  const max = Math.max(...rows.flatMap(([, v]) => [v.recent, v.earlier]))
  const cols = 'grid grid-cols-[minmax(0,1fr)_56px_56px] sm:grid-cols-[160px_240px_minmax(0,1fr)_64px_64px] items-center gap-x-4'
  return (
    <Section label="At a glance">
      <div role="table" aria-label="Shares of new sites, now and before">
        <div role="row" className={cols + ' pb-2 text-[12px] text-ink-4'}>
          <span role="columnheader"><span className="sr-only">Share of new sites that</span></span>
          <span aria-hidden="true" className="max-sm:hidden" />
          <span aria-hidden="true" className="max-sm:hidden" />
          <span role="columnheader" className="text-right">Now</span>
          <span role="columnheader" className="text-right">Before</span>
        </div>
        {rows.map(([label, v]) => (
          <div role="row" key={label} className={cols + ' h-14 border-t border-edge-faint'}>
            <span role="rowheader" className="text-[15px] font-[500] text-ink whitespace-nowrap">{label}</span>
            <TickBar now={v.recent} before={v.earlier} max={max} className="max-sm:hidden" />
            <span aria-hidden="true" className="max-sm:hidden" />
            <span role="cell" className="text-right text-[20px] font-[620] tracking-[-0.02em] text-ink"><ArrivePct value={v.recent} /></span>
            <span role="cell" className="text-right text-[15px] text-ink-3 tabular-nums">{pct(v.earlier)}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 pt-3 border-t border-edge-faint text-[12px] text-ink-4">Shares of the sites added to the library, not the whole web.<span className="max-sm:hidden"> The bar is now; the tick marks before.</span></p>
    </Section>
  )
}

/** One line of the index: name, now, was, which way, and a tiny bar. */
function IndexLine({ m, kind, max }: { m: MoverRow; kind: 'font' | 'hue'; max: number }) {
  const href = kind === 'font' ? `/?font=${encodeURIComponent(m.name)}` : m.hex ? `/?pal=${m.hex.replace('#', '')}` : null
  const up = m.now >= m.before
  const Arrow = up ? CaretUp : CaretDown
  const body = (
    <>
      <span className="min-w-0 flex-1 flex items-center gap-2.5">
        {kind === 'hue' && <span aria-hidden="true" className={'size-3 shrink-0 rounded-[3px] ' + SWATCH_EDGE} style={{ background: m.hex ?? undefined }} />}
        <span className="truncate text-[14px] text-ink">{m.name}</span>
      </span>
      <span className="w-11 text-right text-[14px] font-[600] text-ink tabular-nums">{pct(m.now)}</span>
      <span className="w-11 text-right text-[13px] text-ink-4 tabular-nums">{pct(m.before)}</span>
      <Arrow aria-label={up ? 'up' : 'down'} weight="bold" className="w-3 h-3 shrink-0 text-ink-3" />
      <TickBar now={m.now} before={m.before} max={max} className="w-12 sm:w-16 shrink-0" />
    </>
  )
  const cls = 'flex items-center gap-3 h-11'
  return (
    <li className="border-t border-edge-faint">
      {href
        ? <Link href={href} className={cls + ' -mx-2 px-2 rounded-[6px] hover:bg-foreground/[0.03] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-pro'}>{body}</Link>
        : <div className={cls}>{body}</div>}
    </li>
  )
}

function IndexColumn({ title, kind, set, preview }: { title: string; kind: 'font' | 'hue'; set?: MoverSet; preview?: MoverRow[] }) {
  const all = set ? [...set.rising, ...set.falling, ...set.rest] : preview ?? []
  const max = Math.max(0, ...all.flatMap(m => [m.now, m.before]))
  // An empty group is left out rather than explained.
  const group = (label: string, rows: MoverRow[]) => rows.length > 0 && (
    <div className="mb-5">
      <p className={CARD.label + ' mb-1.5'}>{label}</p>
      <ul className="border-b border-edge-faint">{rows.map(m => <IndexLine key={m.name} m={m} kind={kind} max={max} />)}</ul>
    </div>
  )
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between pb-2.5 mb-4 border-b border-edge">
        <h3 className="text-[15px] font-[620] tracking-[-0.02em] text-ink">{title}</h3>
        <span className="flex gap-3 text-[12px] text-ink-4"><span className="w-11 text-right">Now</span><span className="w-11 text-right">Was</span><span className="w-[calc(12px+0.75rem+3rem)] sm:w-[calc(12px+0.75rem+4rem)]" /></span>
      </div>
      {set ? (
        <>
          {group('Rising', set.rising)}
          {group('Falling', set.falling)}
          {set.rest.length > 0 && (
            <ChangelogMore id={`trends-more-${kind}`} count={set.rest.length} lead="line">
              <ul className="border-b border-edge-faint">{set.rest.map(m => <IndexLine key={m.name} m={m} kind={kind} max={max} />)}</ul>
            </ChangelogMore>
          )}
        </>
      ) : (
        <ul className="border-b border-edge-faint">{all.map(m => <IndexLine key={m.name} m={m} kind={kind} max={max} />)}</ul>
      )}
    </div>
  )
}

function ProCard() {
  const { status } = useAccount()
  return (
    <section className={CARD.shell + ' mt-8 max-w-[480px]'}>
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
  )
}

function TheIndex({ r }: { r: Report }) {
  return (
    <Section label="The rest of the issue" className="pb-0">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
        {r.pro
          ? <><IndexColumn title="Typefaces" kind="font" set={r.report.fonts} /><IndexColumn title="Colours" kind="hue" set={r.report.hues} /></>
          : <><IndexColumn title="Typefaces" kind="font" preview={r.preview.fonts} /><IndexColumn title="Colours" kind="hue" preview={r.preview.hues} /></>}
      </div>
      {!r.pro && <ProCard />}
    </Section>
  )
}

// ─── The issue ────────────────────────────────────────────────────────────

export function TrendsReport() {
  const { pro } = useAccount()
  const [r, setR] = useState<Report | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let off = false
    fetch('/api/trends').then(res => res.json()).then(b => { if (!off) { if (b.error) setFailed(true); else setR(b) } }).catch(() => { if (!off) setFailed(true) })
    return () => { off = true }
  }, [pro])

  const month = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const no = r ? issueNo(r.firstAt) : null

  return (
    <div>
      <header className="pb-8 sm:pb-10">
        <p className="text-[12px] font-[600] tracking-[0.12em] uppercase text-ink-4 tabular-nums">
          {no ? `No. ${no} · ` : ''}{month}
        </p>
        <h1 className="mt-3 text-[52px] sm:text-[72px] font-[650] tracking-[-0.05em] leading-[0.9] text-ink">Trends</h1>
        <p className="mt-3 text-[16px] leading-[1.5] text-ink-3">
          {r
            ? <>What the {r.recentCount} sites added this month do differently from the {r.earlierCount} before them.</>
            : <>What the sites added this month do differently from the ones before them.</>}
        </p>
      </header>

      {failed && <p className="py-12 text-meta text-ink-4">Trends are unavailable right now.</p>}

      {!r && !failed && (
        <div className="pt-5 border-t border-edge" aria-busy="true" aria-label="Loading trends">
          <div className="h-3 w-14 mb-6 rounded bg-muted animate-pulse" />
          <div className={RAIL + ' gap-y-3'}>
            <div className="sm:col-start-2 h-6 sm:h-8 rounded-[5px] bg-muted animate-pulse" />
            <div className="sm:col-start-2 h-20 sm:h-28 rounded-[5px] bg-muted animate-pulse" />
          </div>
        </div>
      )}

      {r && (
        <>
          <Section label="Colour">
            <Census census={r.census} h={r.highlights} />
          </Section>
          <TypeSpecimen h={r.highlights} />
          <Ledger h={r.highlights} />
          <TheIndex r={r} />
        </>
      )}
    </div>
  )
}
