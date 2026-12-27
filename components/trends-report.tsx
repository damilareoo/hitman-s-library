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
import type { Example, Share, Sliver, Specimen } from '@/lib/trends/compute'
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

/** A section of the issue: its label in the left columns, the content across the rest. */
function Section({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={'py-12 sm:py-16 border-b border-edge grid grid-cols-1 lg:grid-cols-12 gap-x-6 gap-y-6 ' + className}>
      <h2 className={CARD.label + ' lg:col-span-2 lg:pt-1.5'}>{label}</h2>
      <div className="lg:col-span-10 min-w-0">{children}</div>
    </section>
  )
}

// ─── The colour census ────────────────────────────────────────────────────

type Active = { band: 'recent' | 'earlier'; i: number } | null

/**
 * One band of the census. One tab stop: arrow keys move along it, Enter opens
 * the site. The pointer is read from its x position, so slivers under a pixel
 * wide still answer. A mouse click opens the site; on touch the first tap
 * names it and a second tap on the same sliver opens it.
 */
function CensusBand({ id, label, slivers, tall, active, setActive }: {
  id: 'recent' | 'earlier'; label: string; slivers: Sliver[]; tall?: boolean; active: Active; setActive: (a: Active) => void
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-6 gap-y-2 items-end">
      <p className="lg:col-span-2 flex items-baseline justify-between lg:block text-[12.5px] text-ink-3">
        <span>{label}</span>
        <span className="lg:block lg:mt-0.5 text-[15px] font-[600] text-ink tabular-nums">{n}</span>
      </p>
      <div className="lg:col-span-10 relative">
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
                className="flex-1 min-w-0 h-full" style={{ background: s.hex }} />
            ))}
          </div>
        </ArriveReveal>
        {/* The active sliver, marked under the band rather than over the colour. */}
        <span aria-hidden="true" className="absolute -bottom-2.5 h-0.5 bg-foreground transition-opacity duration-100"
          style={{ left: `${((mine ?? 0) / n) * 100}%`, width: `max(3px, ${100 / n}%)`, opacity: mine === null ? 0 : 1 }} />
      </div>
    </div>
  )
}

function Census({ census }: { census: Head['census'] }) {
  const [active, setActive] = useState<Active>(null)
  const s = active ? census[active.band][active.i] : null
  return (
    <div>
      <div className="flex flex-col gap-4">
        <CensusBand id="recent" label="This month" slivers={census.recent} tall active={active} setActive={setActive} />
        <CensusBand id="earlier" label="Before" slivers={census.earlier} active={active} setActive={setActive} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-6">
        {/* One fixed line, so naming a sliver never moves the page. */}
        <p className="lg:col-start-3 lg:col-span-10 mt-4 h-5 text-[12.5px] text-ink-3 truncate" aria-live="polite">
          {s
            ? <><span className="text-ink font-[560]">{domain(s.slug)}</span> · <span className="uppercase">{s.hex}</span>{s.vivid ? '' : ' · no vivid colour'}</>
            : <>One sliver per site, in its most vivid colour.</>}
        </p>
      </div>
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

/**
 * The top of a real capture of a site using the typeface, zoomed in on its
 * hero. The library keeps no text positions, so this is the site, not a
 * proven sample of the face; the caption says so. Fixed aspect, lazy, async.
 */
function Crop({ s, zoom = 1.5, className = '' }: { s: Specimen; zoom?: number; className?: string }) {
  const [gone, setGone] = useState(false)
  return (
    <span className={'relative block overflow-hidden bg-muted ' + className}>
      {!gone && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.image} alt="" loading="lazy" decoding="async" onError={() => setGone(true)}
          className="absolute top-0 max-w-none h-auto" style={{ width: `${zoom * 100}%`, left: `${(1 - zoom) * 50}%` }} />
      )}
    </span>
  )
}

/** Now as a thin bar, with a tick where it stood before. One scale per list. */
function TickBar({ now, before, max, className = '' }: { now: number; before: number; max: number; className?: string }) {
  const w = (x: number) => `${max > 0 ? Math.min(100, (x / max) * 100) : 0}%`
  return (
    <span aria-hidden="true" className={'relative block h-1.5 rounded-full bg-foreground/[0.07] ' + className}>
      <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/75" style={{ width: w(now) }} />
      <span className="absolute -top-[3px] h-3 w-0.5 -translate-x-1/2 bg-foreground/45" style={{ left: w(before) }} />
    </span>
  )
}

// ─── Sections ─────────────────────────────────────────────────────────────

function ColourLead({ h }: { h: Highlights }) {
  if (!h.colour) return null
  const { up, down } = h.colour
  const sites = up.examples.filter(e => e.thumb).slice(0, 3)
  return (
    <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-x-6 gap-y-6 items-start">
      <BigNumber value={up.now} className="lg:col-start-3 lg:col-span-4 text-[88px] sm:text-[128px] lg:text-[148px]" />
      <div className="lg:col-span-6 min-w-0">
        <p className="flex items-center gap-2.5 text-[22px] sm:text-[26px] font-[620] tracking-[-0.025em] text-ink">
          <span aria-hidden="true" className={'size-4 shrink-0 rounded-[4px] ' + SWATCH_EDGE} style={{ background: up.hex ?? undefined }} />
          {up.name}, up from {pct(up.before)}
        </p>
        <p className="mt-1.5 text-[14px] text-ink-3">
          Of this month’s sites, by their most vivid colour. {down.name} {down.now > 0 ? <>fell to {pct(down.now)} from {pct(down.before)}.</> : <>faded out, from {pct(down.before)}.</>}
        </p>
        {sites.length > 0 && <div className="mt-5 grid grid-cols-3 gap-3">{sites.map(e => <SiteThumb key={e.slug} e={e} />)}</div>}
      </div>
    </div>
  )
}

function TypeSpecimen({ h }: { h: Highlights }) {
  const f = h.font
  if (!f) return null
  const source = f.specimen
    ? <>From <Link href={`/site/${f.specimen.slug}`} className="text-ink-2 underline underline-offset-2 hover:text-ink">{domain(f.specimen.slug)}</Link>, which {f.specimen.heading ? 'sets its headings in it' : 'uses it'}</>
    : <>No capture of a site using it yet</>
  return (
    <Section label="Typeface">
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-x-6 gap-y-6 items-end">
        <figure className="lg:col-span-7 min-w-0">
          {f.specimen
            ? <Crop s={f.specimen} className={'aspect-[16/9] rounded-[5px] ' + SWATCH_EDGE} />
            : <p className="text-[48px] sm:text-[72px] font-[650] tracking-[-0.04em] leading-none text-ink">{f.name}</p>}
          <figcaption className="mt-3 pt-3 border-t border-edge flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px] text-ink-3">
            <span className="text-[14px] font-[600] text-ink">{f.name}</span>
            <span>{source}</span>
          </figcaption>
        </figure>
        <div className="lg:col-span-3">
          <BigNumber value={f.now} className="text-[88px] sm:text-[112px]" />
          <p className="mt-3 text-[14px] text-ink-3">
            of new sites use {f.name}, {f.before > 0 ? <>up from {pct(f.before)}</> : 'new this month'}.
          </p>
        </div>
      </div>
    </Section>
  )
}

function Ledger({ h }: { h: Highlights }) {
  const rows: [string, Share][] = [['Set a serif', h.serif], ['Are dark pages', h.dark]]
  const max = Math.max(...rows.flatMap(([, v]) => [v.recent, v.earlier]))
  return (
    <Section label="At a glance">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="text-[12px] text-ink-4">
            <th className="pb-2 font-[400]"><span className="sr-only">Share of new sites that</span></th>
            <th className="pb-2 font-[400] max-sm:hidden"><span className="sr-only">Bar</span></th>
            <th className="pb-2 pl-4 font-[400] text-right whitespace-nowrap">Now</th>
            <th className="pb-2 pl-4 font-[400] text-right whitespace-nowrap">Before</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, v]) => (
            <tr key={label} className="border-t border-edge-faint">
              <th scope="row" className="py-4 pr-4 text-[15px] font-[500] text-ink whitespace-nowrap">{label}</th>
              <td className="py-4 pr-6 w-full max-sm:hidden"><TickBar now={v.recent} before={v.earlier} max={max} /></td>
              <td className="py-4 pl-4 text-right text-[20px] font-[620] tracking-[-0.02em] text-ink"><ArrivePct value={v.recent} /></td>
              <td className="py-4 pl-4 text-right text-[15px] text-ink-3 tabular-nums whitespace-nowrap">{pct(v.earlier)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-[12px] text-ink-4">Shares of the sites added to the library, not the whole web. The tick marks before.</p>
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
  const group = (label: string, rows: MoverRow[], empty: string) => (
    <div className="mt-6 first:mt-0">
      <p className={CARD.label + ' mb-2'}>{label}</p>
      {rows.length
        ? <ul className="border-b border-edge-faint">{rows.map(m => <IndexLine key={m.name} m={m} kind={kind} max={max} />)}</ul>
        : <p className="py-3 border-t border-edge-faint text-[13px] text-ink-4">{empty}</p>}
    </div>
  )
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between pb-3 mb-6 border-b border-edge">
        <h3 className="text-[15px] font-[620] tracking-[-0.02em] text-ink">{title}</h3>
        <span className="flex gap-3 text-[12px] text-ink-4"><span className="w-11 text-right">Now</span><span className="w-11 text-right">Was</span><span className="w-[calc(12px+0.75rem+3rem)] sm:w-[calc(12px+0.75rem+4rem)]" /></span>
      </div>
      {set ? (
        <>
          {group('Rising', set.rising, kind === 'font' ? 'No other typeface reached two new sites.' : 'No other colour rose.')}
          {group('Falling', set.falling, 'Nothing else fell.')}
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
    <section className={CARD.shell + ' mt-10 max-w-[480px]'}>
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
    <section className="pt-12 sm:pt-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-6 gap-y-6">
        <h2 className={CARD.label + ' lg:col-span-2 lg:pt-1.5'}>The rest of the issue</h2>
        <div className="lg:col-span-10 min-w-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-12">
            {r.pro
              ? <><IndexColumn title="Typefaces" kind="font" set={r.report.fonts} /><IndexColumn title="Colours" kind="hue" set={r.report.hues} /></>
              : <><IndexColumn title="Typefaces" kind="font" preview={r.preview.fonts} /><IndexColumn title="Colours" kind="hue" preview={r.preview.hues} /></>}
          </div>
          {!r.pro && <ProCard />}
        </div>
      </div>
    </section>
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
      <header className="pb-10 sm:pb-14 border-b border-edge">
        <p className="text-[12px] font-[600] tracking-[0.12em] uppercase text-ink-4 tabular-nums">
          {no ? `No. ${no} · ` : ''}{month}
        </p>
        <h1 className="mt-4 text-[64px] sm:text-[96px] font-[650] tracking-[-0.05em] leading-[0.9] text-ink">Trends</h1>
        <p className="mt-5 max-w-[52ch] text-[16px] leading-[1.5] text-ink-3">
          {r
            ? <>What the {r.recentCount} sites added this month do differently from the {r.earlierCount} before them.</>
            : <>What the sites added this month do differently from the ones before them.</>}
        </p>
      </header>

      {failed && <p className="py-12 text-meta text-ink-4">Trends are unavailable right now.</p>}

      {!r && !failed && (
        <div className="py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-x-6 gap-y-4" aria-busy="true" aria-label="Loading trends">
          <div className="lg:col-start-3 lg:col-span-10 h-20 sm:h-28 rounded-[5px] bg-muted animate-pulse" />
          <div className="lg:col-start-3 lg:col-span-10 h-6 sm:h-8 rounded-[5px] bg-muted animate-pulse" />
        </div>
      )}

      {r && (
        <>
          {/* The census runs the full grid: its own labels take the left columns. */}
          <section className="py-12 sm:py-16 border-b border-edge">
            <h2 className={CARD.label + ' mb-6'}>Colour</h2>
            <Census census={r.census} />
            <ColourLead h={r.highlights} />
          </section>
          <TypeSpecimen h={r.highlights} />
          <Ledger h={r.highlights} />
          <TheIndex r={r} />
        </>
      )}
    </div>
  )
}
