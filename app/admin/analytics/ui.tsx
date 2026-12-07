'use client'

// The analytics page's building blocks. One look for every panel: a tinted
// header whose tabs are its title, ranked rows with a quiet bar behind each,
// a tinted footer for the one action. Every number reads the same way
// everywhere: the main figure in ink, the second in grey.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Funnel } from '@phosphor-icons/react'
import { CARD } from '@/components/member-card'
import type { Analytics, Dim } from '@/lib/read/analytics'

export const fmt = (v: number) => v.toLocaleString('en')
export const pct = (v: number) => `${Math.round(v * 100)}%`
export const compact = (v: number) => v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(Math.round(v * 10) / 10)
export const plural = (v: number, one: string, many = one + 's') => `${fmt(v)} ${v === 1 ? one : many}`
export const minutes = (m: number) => !m ? '0s' : m < 1 ? `${Math.round(m * 60)}s` : `${m.toFixed(1).replace(/\.0$/, '')}m`

export const countryName = (() => {
  let names: Intl.DisplayNames | null = null
  try { names = new Intl.DisplayNames(['en'], { type: 'region' }) } catch { /* old browser */ }
  return (code: string) => {
    if (!code || code === '??' || code === 'XX' || code === 'T1') return 'Unknown'
    try { return names?.of(code) ?? code } catch { return code }
  }
})()

export const KIND_LABEL: Record<string, string> = {
  open: 'Opened a site',
  outbound: 'Visited the real site',
  copy: 'Copied colours',
  export: 'Exported a theme',
  design_favorite_toggled: 'Saved a site',
  collection_membership_updated: 'Added to a collection',
  color_filter_applied: 'Filtered by colour',
  pro_search_used: 'Used Pro search',
  site_request_submitted: 'Requested a site',
  digest_subscribed: 'Subscribed to the digest',
  digest_unsubscribed: 'Unsubscribed',
  pricing_viewed: 'Saw Pro pricing',
  pro_lock_seen: 'Hit a Pro lock',
  pro_try_used: 'Used a free try',
  pro_offer_opened: 'Opened the Pro offer',
  save_ask_shown: 'Asked to sign in after saving',
  save_ask_clicked: 'Signed in after saving',
  checkout_opened: 'Opened checkout',
  upgraded: 'Upgraded to Pro',
}
export const kindName = (k: string) => KIND_LABEL[k] ?? k.replace(/_/g, ' ')

export const DIM_LABEL: Record<Dim, string> = {
  path: 'Page', entry: 'Entry page', exit: 'Exit page',
  source: 'Source', referrer: 'Referrer',
  tag: 'UTM source', medium: 'UTM medium', campaign: 'UTM campaign', content: 'UTM content',
  country: 'Country', device: 'Device', browser: 'Browser', os: 'System',
  event: 'Event', site: 'Site',
}

/** The values a filter on `dim` can take this period, biggest first, for the + Filter menu. */
export function listOf(a: Analytics, dim: Dim): { key: string; label: string; count: number }[] {
  const rows = (r: { key: string; name: string; value: number }[]) => r.map(x => ({ key: x.key, label: x.name, count: x.value }))
  switch (dim) {
    case 'path': return rows(a.pages)
    case 'entry': return rows(a.entries)
    case 'exit': return rows(a.exits)
    case 'source': return a.sources.map(s => ({ key: s.name, label: s.name, count: s.visitors }))
    case 'referrer': return rows(a.referrers)
    case 'tag': case 'medium': case 'campaign': case 'content': return rows(a.utm[dim])
    case 'country': return a.dims.country.map(d => ({ key: d.name, label: countryName(d.name), count: d.visitors }))
    case 'device': case 'browser': case 'os': return a.dims[dim].map(d => ({ key: d.name, label: d.name, count: d.visitors }))
    case 'event': return a.events.map(e => ({ key: e.kind, label: kindName(e.kind), count: e.count }))
    case 'site': return a.sites.map(s => ({ key: s.key, label: s.name, count: Math.max(s.views, s.opens) }))
  }
}

/** Change on the period before, and whether that change is good news. */
export function Delta({ now, before, upIsGood = true, className = '' }: { now: number; before: number; upIsGood?: boolean; className?: string }) {
  if (!before) return <span className={`text-[12px] text-ink-4 ${className}`}>{now ? 'New' : ''}</span>
  const c = (now - before) / before
  if (Math.abs(c) < 0.005) return <span className={`text-[12px] text-ink-4 ${className}`}>No change</span>
  const bad = (c > 0) !== upIsGood
  return (
    <span className={`text-[12px] font-[560] ${bad ? 'text-error-ink' : 'text-ink-3'} ${className}`}>
      {c > 0 ? '↑' : '↓'} {Math.round(Math.abs(c) * 100)}%
    </span>
  )
}

/** One track, one thumb (DESIGN.md › Segmented controls). Cells size to their labels. */
export function Segmented({ label, value, onChange, options, size = 'md' }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; size?: 'md' | 'sm'
}) {
  const track = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null)
  useLayoutEffect(() => {
    const el = track.current?.querySelector<HTMLElement>(`[data-v="${CSS.escape(value)}"]`)
    if (el) setThumb({ x: el.offsetLeft, w: el.offsetWidth })
  }, [value, options])
  const h = size === 'sm' ? 'h-7' : 'h-8', cell = size === 'sm' ? 'h-[22px] px-2.5 text-[11.5px]' : 'h-[26px] px-3 text-[12px]'
  return (
    <div ref={track} role="radiogroup" aria-label={label}
      className={`relative inline-flex ${h} p-[3px] rounded-[10px] bg-foreground/[0.05] dark:bg-foreground/[0.07] max-w-full overflow-x-auto shrink-0`}>
      {thumb && (
        <span aria-hidden className={[
          `absolute top-[3px] left-0 ${size === 'sm' ? 'h-[22px]' : 'h-[26px]'} rounded-[7px] bg-card pointer-events-none`,
          'shadow-[0_1px_2px_rgba(0,0,0,0.06),0_0_0_1px_rgba(0,0,0,0.03)]',
          'dark:bg-[rgba(var(--foreground-rgb),0.12)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4)]',
          'transition-[transform,width] duration-[var(--dur-2)] ease-[var(--ease-sig)] motion-reduce:transition-none',
        ].join(' ')} style={{ width: thumb.w, transform: `translateX(${thumb.x}px)` }} />
      )}
      {options.map(o => (
        <button key={o.value} data-v={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`relative z-[1] ${cell} rounded-[7px] font-medium leading-none whitespace-nowrap transition-colors duration-[var(--dur-2)] focus-visible:outline-2 focus-visible:outline-pro ${value === o.value ? 'text-ink' : 'text-ink-3 hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A panel whose header tabs are its title. One tab reads as a plain title. */
export function Panel<T extends string>({ tabs, tab, onTab, right, children, foot, className = '' }: {
  tabs: { id: T; label: string }[]; tab: T; onTab?: (t: T) => void
  right?: React.ReactNode; children: React.ReactNode; foot?: React.ReactNode; className?: string
}) {
  return (
    <section className={`${CARD.shell} flex flex-col ${className}`}>
      <div className={`${CARD.head} pl-2`}>
        <div role="tablist" className="flex items-center gap-0.5 min-w-0 overflow-x-auto -my-1">
          {tabs.map(t => (
            tabs.length === 1 || !onTab
              ? <span key={t.id} className="px-2 text-[12.5px] font-[560] text-ink">{t.label}</span>
              : (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => onTab(t.id)}
                  className={`h-7 px-2 rounded-[10px] text-[12.5px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-pro ${tab === t.id ? 'font-[560] text-ink bg-foreground/[0.06]' : 'font-[500] text-ink-4 hover:text-ink'}`}>
                  {t.label}
                </button>
              )
          ))}
        </div>
        {right && <div className="flex items-center gap-3 shrink-0 text-[11.5px] text-ink-4">{right}</div>}
      </div>
      <div className="flex-1 flex flex-col">{children}</div>
      {foot && <div className={`${CARD.foot} px-2 justify-between`}>{foot}</div>}
    </section>
  )
}

export interface ListRow {
  key: string
  label: React.ReactNode
  /** The figure the bar is drawn from. */
  value: number
  /** Text for the main figure, when it isn't the value as a count. */
  valueText?: string
  /** The grey second figure. */
  sub?: string
}

/**
 * Ranked rows. The bar behind each row is its share of the top row, so the
 * eye reads the order without reading numbers. Clicking a row filters the
 * page (when `onPick` is set); the active filter's row is marked in the accent.
 */
export function RankList({ rows, empty, onPick, active, limit = 8, cols }: {
  rows: ListRow[]; empty: string; onPick?: (key: string) => void; active?: string; limit?: number
  /** Column headings, main figure first. */
  cols?: [string, string?]
}) {
  const [all, setAll] = useState(false)
  useEffect(() => setAll(false), [rows.length])
  if (!rows.length) return <p className={`${CARD.body} px-4 py-6 text-ink-4`}>{empty}</p>
  const max = Math.max(1, ...rows.map(r => r.value))
  const shown = all ? rows : rows.slice(0, limit)
  return (
    <div className="flex-1 flex flex-col">
      {cols && (
        <div className="flex items-center h-8 px-4 text-[11px] text-ink-4">
          <span className="flex-1" />
          {cols[1] && <span className="w-[56px] text-right">{cols[1]}</span>}
          <span className="w-[64px] text-right">{cols[0]}</span>
        </div>
      )}
      <ul className={`px-2 ${cols ? 'pb-2' : 'py-2'} ${all ? 'max-h-[432px] overflow-y-auto' : ''}`}>
        {shown.map(r => {
          const on = active === r.key
          const Tag = onPick ? 'button' : 'div'
          return (
            <li key={r.key}>
              <Tag {...(onPick ? { type: 'button' as const, onClick: () => onPick(r.key), title: 'Filter the page to this' } : {})}
                className={`group relative w-full flex items-center h-9 px-2 rounded-[10px] text-left text-[13px] ${onPick ? 'cursor-pointer focus-visible:outline-2 focus-visible:outline-pro' : ''}`}>
                <span aria-hidden className={`absolute inset-y-[3px] left-0 rounded-[6px] transition-colors ${on ? 'bg-[rgba(var(--pro-rgb),0.22)]' : 'bg-foreground/[0.045] dark:bg-foreground/[0.06]'} ${onPick && !on ? 'group-hover:bg-foreground/[0.08] dark:group-hover:bg-foreground/[0.1]' : ''}`}
                  style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }} />
                <span className="relative flex-1 min-w-0 flex items-center gap-1.5 pr-3">
                  <span className="truncate text-ink-2">{r.label}</span>
                  {onPick && <Funnel aria-hidden weight="bold" className="w-3 h-3 shrink-0 text-ink-4 opacity-0 group-hover:opacity-100 transition-opacity" />}
                </span>
                {r.sub != null && <span className="relative w-[56px] text-right tabular-nums text-[12px] text-ink-4">{r.sub}</span>}
                <span className="relative w-[64px] text-right tabular-nums font-[560] text-ink">{r.valueText ?? fmt(r.value)}</span>
              </Tag>
            </li>
          )
        })}
      </ul>
      {rows.length > limit && (
        <button type="button" onClick={() => setAll(v => !v)}
          className="mt-auto h-9 mx-2 mb-2 rounded-[10px] text-[12px] font-[500] text-ink-4 hover:text-ink hover:bg-foreground/[0.04] transition-colors focus-visible:outline-2 focus-visible:outline-pro">
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  )
}

/** Tooltip shell shared by every chart. */
export function Tip({ x, y, children, below = false }: { x: number; y: number; children: React.ReactNode; below?: boolean }) {
  return (
    <div className={`pointer-events-none absolute z-10 -translate-x-1/2 ${below ? '' : '-translate-y-full'} rounded-[10px] border border-edge-strong bg-popover shadow-[0_4px_16px_rgba(0,0,0,0.08)] px-3 py-2 text-[12.5px] whitespace-nowrap tabular-nums`}
      style={{ left: x, top: below ? y + 12 : y - 8 }}>
      {children}
    </div>
  )
}

export function Notice({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <section className={CARD.shell}>
      <div className={CARD.head}>{title}</div>
      <p className={`${CARD.body} px-4 py-4`}>{body}</p>
    </section>
  )
}

/** Close on outside press and Escape (DESIGN.md › Popovers: the dismissal contract). */
export function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('mousedown', onDown); window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open, close, ref])
}

/** Width of an element, kept current. */
export function useWidth<T extends HTMLElement>(initial = 720): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(initial)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}
