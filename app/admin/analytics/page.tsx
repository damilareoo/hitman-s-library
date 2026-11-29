'use client'

// /admin/analytics: our own visit counter (lib/read/analytics.ts).
//
// Read top to bottom: who and when (the filter row), how much (four figures
// over one chart), then where, what and how fast (the panels). Every row in
// every panel filters the whole page when clicked; filters show as chips
// and live in the address, so a view can be bookmarked. Private: the data
// route needs the admin session, so without it this page only points to sign-in.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, CaretRight, MagnifyingGlass, Plus, X } from '@phosphor-icons/react'
import { CARD } from '@/components/member-card'
import { MENU } from '@/lib/motion'
import { DIMS, type Analytics, type Dim, type Filters, type Range } from '@/lib/read/analytics'
import { HourGrid, TrendChart, periodSlots } from './charts'
import { AudiencePanel, BotsPanel, EventsPanel, FunnelPanel, PagesPanel, RetentionPanel, SitesPanel, SourcesPanel, SpeedPanel, TeamPanel } from './panels'
import { DIM_LABEL, Delta, Notice, Segmented, compact, countryName, fmt, kindName, listOf, minutes, pct, useDismiss } from './ui'

const RANGE_LABEL: Record<Range, string> = { 1: '24 hours', 7: '7 days', 30: '30 days', 90: '90 days' }
const RANGE_SHORT: Record<Range, string> = { 1: '24h', 7: '7d', 30: '30d', 90: '90d' }

/** The page's state in the address: ?days=7&who=people&f.country=NG */
function readUrl(): { days: Range; who: string; filters: Filters } {
  if (typeof window === 'undefined') return { days: 7, who: 'people', filters: {} }
  const q = new URLSearchParams(location.search)
  const d = Number(q.get('days'))
  const filters: Filters = {}
  for (const k of DIMS) { const v = q.get(`f.${k}`); if (v) filters[k] = v }
  return { days: ([1, 7, 30, 90] as number[]).includes(d) ? (d as Range) : 7, who: q.get('who') || 'people', filters }
}
function query(days: Range, who: string, filters: Filters): string {
  const q = new URLSearchParams({ days: String(days), who })
  for (const [k, v] of Object.entries(filters)) if (v) q.set(`f.${k}`, v)
  return q.toString()
}

export default function AnalyticsPage() {
  const [days, setDays] = useState<Range>(7)
  const [who, setWho] = useState('people')
  const [filters, setFilters] = useState<Filters>({})
  const [members, setMembers] = useState<string[]>([])
  const [data, setData] = useState<Analytics | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'signin' | 'error'>('loading')
  const [busy, setBusy] = useState(false)
  const ready = useRef(false)

  useEffect(() => {
    const u = readUrl()
    setDays(u.days); setWho(u.who); setFilters(u.filters)
    ready.current = true
  }, [])

  const load = useCallback(async (d: Range, w: string, f: Filters) => {
    setBusy(true)
    try {
      const res = await fetch(`/api/admin/analytics?${query(d, w, f)}`, { cache: 'no-store' })
      if (res.status === 401 || res.status === 503) return setState('signin')
      if (!res.ok) return setState('error')
      const body: Analytics = await res.json()
      setData(body)
      setMembers(body.members)
      setState('ready')
    } catch { setState('error') } finally { setBusy(false) }
  }, [])

  useEffect(() => {
    if (!ready.current) return
    history.replaceState(null, '', `?${query(days, who, filters)}`)
    load(days, who, filters)
  }, [days, who, filters, load])

  const pick = useCallback((dim: Dim, value: string) => {
    setFilters(f => (f[dim] === value ? (({ [dim]: _, ...rest }) => rest)(f) : { ...f, [dim]: value }))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const whoOptions = useMemo(() => [
    { value: 'people', label: 'Visitors' },
    ...members.map(m => ({ value: m, label: m })),
    { value: 'all', label: 'Everyone' },
  ], [members])

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-edge-strong bg-background/95 backdrop-blur-sm">
        <div className="h-14 px-4 md:px-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-titletext truncate">Hitman&apos;s Library</h1>
            <span className="text-micro text-ink-3 border border-edge-strong px-1.5 py-0.5 rounded-[5px]">Analytics</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {state === 'ready' && <Live />}
            <Link href="/admin" className="flex items-center gap-1.5 text-meta text-ink-3 hover:text-foreground transition-colors">
              <ArrowLeft className="w-3.5 h-3.5" weight="bold" />
              Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-[1120px] mx-auto px-4 md:px-7 py-5 md:py-7 space-y-4">
        {/* One row scopes everything below it. */}
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Whose visits" value={who} onChange={setWho} options={whoOptions} />
          <div className="flex-1 min-w-0 flex items-center gap-1.5 max-sm:order-last max-sm:basis-full">
            <AddFilter a={data} onAdd={pick} />
            <div className="min-w-0 flex items-center gap-1.5 overflow-x-auto">
            {(Object.entries(filters) as [Dim, string][]).map(([dim, v]) => (
              <span key={dim} className="shrink-0 inline-flex items-center h-8 pl-2.5 pr-1 gap-1 rounded-[10px] border border-edge-strong text-[12.5px]">
                <span className="text-ink-4">{DIM_LABEL[dim]}</span>
                <span className="text-ink font-[560] max-w-[180px] truncate">{valueName(dim, v, data)}</span>
                <button type="button" aria-label={`Remove ${DIM_LABEL[dim]} filter`} onClick={() => pick(dim, v)}
                  className="w-6 h-6 grid place-items-center rounded-[10px] text-ink-4 hover:text-ink hover:bg-foreground/[0.06] focus-visible:outline-2 focus-visible:outline-pro">
                  <X className="w-3 h-3" weight="bold" />
                </button>
              </span>
            ))}
            {Object.keys(filters).length > 1 && (
              <button type="button" onClick={() => setFilters({})} className="shrink-0 h-8 px-2 text-[12px] text-ink-4 hover:text-ink">Clear all</button>
            )}
          </div>
          </div>
          <Segmented label="Period" value={String(days)} onChange={v => setDays(Number(v) as Range)}
            options={([1, 7, 30, 90] as Range[]).map(r => ({ value: String(r), label: RANGE_SHORT[r] }))} />
        </div>

        {state === 'ready' && members.length === 0 && (
          <p className={`${CARD.meta} text-pretty`}>
            To see your visits and Florence&apos;s apart, make a link for each of you in Team below, then open it once in every browser and phone you use.
          </p>
        )}
        {state === 'signin' && <Notice title="Sign in first" body={<>Open <Link href="/admin" className="underline underline-offset-2">Admin</Link>, enter the passcode, then come back.</>} />}
        {state === 'error' && <Notice title="Couldn't load" body="The numbers didn't come back. Try again in a moment." />}
        {state === 'loading' && !data && <Notice title="Loading" body="Counting…" />}
        {/* A refetch holds the last numbers, faded, instead of flashing a loader. */}
        {data && (
          <div className={`space-y-4 transition-opacity duration-200 ${busy ? 'opacity-60' : ''}`}>
            <Dashboard a={data} pick={pick} reload={() => load(days, who, filters)} />
          </div>
        )}
      </main>
    </div>
  )
}

/** How a filter value reads in its chip. */
function valueName(dim: Dim, v: string, a: Analytics | null): string {
  if (dim === 'country') return countryName(v)
  if (dim === 'event') return kindName(v)
  if (dim === 'referrer' && v === '(none)') return 'No referrer'
  if (dim === 'site') return a?.sites.find(s => s.key === v)?.name ?? v
  return v
}

/* ------------------------------------------------------------------ */
/* + Filter: pick a dimension, then a value                             */
/* ------------------------------------------------------------------ */

const GROUPS: { title: string; dims: Dim[] }[] = [
  { title: 'Pages', dims: ['path', 'entry', 'exit'] },
  { title: 'Where from', dims: ['source', 'referrer', 'tag', 'medium', 'campaign', 'content'] },
  { title: 'Who', dims: ['country', 'device', 'browser', 'os'] },
  { title: 'What they did', dims: ['event', 'site'] },
]

function AddFilter({ a, onAdd }: { a: Analytics | null; onAdd: (dim: Dim, v: string) => void }) {
  const [open, setOpen] = useState(false)
  const [dim, setDim] = useState<Dim | null>(null)
  const [q, setQ] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const close = useCallback(() => { setOpen(false); setDim(null); setQ('') }, [])
  useDismiss(open, close, box)
  const values = dim && a ? listOf(a, dim) : []
  const shown = values.filter(v => !q || v.label.toLowerCase().includes(q.toLowerCase())).slice(0, 40)

  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))} disabled={!a}
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[10px] border border-dashed border-edge-strong text-[12.5px] font-[500] text-ink-3 hover:text-ink hover:border-foreground/30 transition-colors focus-visible:outline-2 focus-visible:outline-pro disabled:opacity-40">
        <Plus className="w-3 h-3" weight="bold" />Filter
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...MENU} style={{ transformOrigin: 'top left' }} role="menu"
            className={`${CARD.shell} absolute left-0 top-10 z-40 w-[288px] shadow-[0_8px_32px_rgba(0,0,0,0.12)] max-sm:fixed max-sm:inset-x-3 max-sm:top-[112px] max-sm:w-auto`}>
            {!dim ? (
              <div className="py-1.5 max-h-[420px] overflow-y-auto">
                {GROUPS.map(g => (
                  <div key={g.title} className="px-1.5 pb-1">
                    <p className={`${CARD.label} px-2.5 pt-2.5 pb-1.5`}>{g.title}</p>
                    {g.dims.map(d => {
                      const n = a ? listOf(a, d).length : 0
                      return (
                        <button key={d} type="button" role="menuitem" onClick={() => setDim(d)} disabled={!n}
                          className="w-full flex items-center h-9 px-2.5 rounded-[10px] text-[13.5px] font-[500] text-ink-2 hover:bg-foreground/[0.045] disabled:opacity-40 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-pro">
                          <span className="flex-1 text-left">{DIM_LABEL[d]}</span>
                          <span className="text-[11.5px] text-ink-4 tabular-nums mr-1.5">{n || ''}</span>
                          <CaretRight className="w-3 h-3 text-ink-4" weight="bold" />
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="h-11 px-2 flex items-center gap-1 border-b border-edge">
                  <button type="button" aria-label="Back" onClick={() => { setDim(null); setQ('') }}
                    className="w-8 h-8 grid place-items-center rounded-[10px] text-ink-4 hover:text-ink hover:bg-foreground/[0.05]"><ArrowLeft className="w-3.5 h-3.5" weight="bold" /></button>
                  <MagnifyingGlass className="w-3.5 h-3.5 text-ink-4 shrink-0" weight="bold" />
                  <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={`Find a ${DIM_LABEL[dim].toLowerCase()}`}
                    className="flex-1 min-w-0 h-8 px-1.5 bg-transparent text-[13px] outline-none placeholder:text-ink-4"
                    onKeyDown={e => { if (e.key === 'Enter' && shown[0]) { onAdd(dim, shown[0].key); close() } }} />
                </div>
                <ul className="p-1.5 max-h-[360px] overflow-y-auto">
                  {shown.map(v => (
                    <li key={v.key}>
                      <button type="button" role="menuitem" onClick={() => { onAdd(dim, v.key); close() }}
                        className="w-full flex items-center gap-3 h-9 px-2.5 rounded-[10px] text-[13px] text-ink-2 hover:bg-foreground/[0.045] focus-visible:outline-2 focus-visible:outline-pro">
                        <span className="flex-1 min-w-0 truncate text-left">{v.label}</span>
                        <span className="text-[12px] text-ink-4 tabular-nums">{fmt(v.count)}</span>
                      </button>
                    </li>
                  ))}
                  {!shown.length && <li className="px-2.5 py-3 text-[13px] text-ink-4">Nothing matches.</li>}
                </ul>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Live: people on the site in the last five minutes                    */
/* ------------------------------------------------------------------ */

function Live() {
  const [live, setLive] = useState<{ online: number; pages: { path: string; visitors: number }[] } | null>(null)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, box)
  useEffect(() => {
    let stop = false
    const tick = async () => {
      if (document.hidden) return
      try {
        const r = await fetch('/api/admin/analytics/live', { cache: 'no-store' })
        if (r.ok && !stop) setLive(await r.json())
      } catch { /* try again next tick */ }
    }
    tick()
    const id = setInterval(tick, 30_000)
    const onVis = () => { if (!document.hidden) tick() }
    document.addEventListener('visibilitychange', onVis)
    return () => { stop = true; clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [])
  if (!live) return null
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(o => !o)}
        className="inline-flex items-center gap-2 h-8 px-2.5 rounded-[10px] text-[12.5px] font-[500] text-ink-3 hover:text-ink hover:bg-foreground/[0.05] transition-colors focus-visible:outline-2 focus-visible:outline-pro">
        <span className="relative flex w-2 h-2">
          {live.online > 0 && <span className="absolute inset-0 rounded-full bg-[var(--color-success)] opacity-60 animate-ping motion-reduce:hidden" />}
          <span className={`relative w-2 h-2 rounded-full ${live.online ? 'bg-[var(--color-success)]' : 'bg-foreground/25'}`} />
        </span>
        <span className="tabular-nums">{live.online} online</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...MENU} style={{ transformOrigin: 'top right' }} role="dialog" aria-label="On the site now"
            className={`${CARD.shell} absolute right-0 top-10 z-50 w-[264px] shadow-[0_8px_32px_rgba(0,0,0,0.12)]`}>
            <div className={CARD.head}><span>On the site now</span><span className="text-[11.5px] text-ink-4">Last 5 minutes</span></div>
            {live.pages.length ? (
              <ul className="p-1.5">
                {live.pages.map(p => (
                  <li key={p.path} className="flex items-center h-9 px-2.5 text-[13px]">
                    <span className="flex-1 min-w-0 truncate text-ink-2">{p.path}</span>
                    <span className="tabular-nums font-[560] text-ink">{p.visitors}</span>
                  </li>
                ))}
              </ul>
            ) : <p className={`${CARD.body} px-4 py-4 text-ink-4`}>Nobody right now. Updates every 30 seconds.</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* The four figures over one chart                                      */
/* ------------------------------------------------------------------ */

type Metric = 'visitors' | 'views' | 'bounce' | 'duration'
const METRICS: { id: Metric; label: string; upIsGood: boolean; whole: boolean; show: (v: number) => string; axis: (v: number) => string }[] = [
  { id: 'visitors', label: 'Visitors', upIsGood: true, whole: true, show: fmt, axis: compact },
  { id: 'views', label: 'Page views', upIsGood: true, whole: true, show: fmt, axis: compact },
  { id: 'bounce', label: 'Bounce rate', upIsGood: false, whole: false, show: pct, axis: pct },
  { id: 'duration', label: 'Visit duration', upIsGood: true, whole: false, show: minutes, axis: minutes },
]
const PREV: Record<Metric, 'prevVisitors' | 'prevViews' | 'prevBounce' | 'prevDuration'> = { visitors: 'prevVisitors', views: 'prevViews', bounce: 'prevBounce', duration: 'prevDuration' }

function Dashboard({ a, pick, reload }: { a: Analytics; pick: (d: Dim, v: string) => void; reload: () => void }) {
  const t = a.totals
  const [metric, setMetric] = useState<Metric>('visitors')
  const [view, setView] = useState<'trend' | 'hour'>('trend')
  const m = METRICS.find(x => x.id === metric)!
  const points = useMemo(() => {
    const { key, slots } = periodSlots(a)
    const by = new Map(a.series.map(s => [key(s.at), s]))
    return slots.map(at => { const s = by.get(key(at.toISOString())); return { at, now: s?.[metric] ?? 0, before: s?.[PREV[metric]] ?? 0 } })
  }, [a, metric])
  const scope = a.who === 'people' ? 'Visitors only, your team left out'
    : a.who === 'all' ? 'Everyone, your team included'
    : `Only ${a.who}'s own visits`
  const filtered = Object.keys(a.filters).length > 0
  const empty = !t.views.now && !t.clicks.now

  return (
    <>
      <section className={CARD.shell} aria-label="Totals and chart">
        <div role="tablist" aria-label="Figure" className="grid grid-cols-2 md:grid-cols-4 border-b border-edge">
          {METRICS.map((x, i) => {
            const on = metric === x.id
            const v = t[x.id]
            return (
              <button key={x.id} role="tab" aria-selected={on} type="button" onClick={() => setMetric(x.id)}
                className={`relative text-left px-4 py-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-pro border-edge
                  ${i % 2 ? 'border-l' : ''} ${i === 2 ? 'md:border-l' : ''} ${i > 1 ? 'max-md:border-t' : ''} ${on ? '' : 'bg-foreground/[0.02] hover:bg-foreground/[0.035]'}`}>
                <span className={`block text-[12px] font-[500] ${on ? 'text-ink-2' : 'text-ink-4'}`}>{x.label}</span>
                <span className="mt-2 flex items-baseline gap-2 flex-wrap">
                  <span className={`text-[26px] max-sm:text-[22px] leading-none font-[640] tracking-[-0.03em] ${on ? 'text-ink' : 'text-ink-3'}`}>{x.show(v.now)}</span>
                  <Delta now={v.now} before={v.before} upIsGood={x.upIsGood} />
                </span>
                {x.id === 'visitors' && a.lookalikes.visitors > 0 && (
                  <span className="mt-1.5 block text-[11.5px] text-ink-4 tabular-nums">
                    {fmt(a.lookalikes.visitors)} may be the team
                  </span>
                )}
                {on && <span aria-hidden className="absolute left-0 right-0 bottom-[-1px] h-[2px] bg-foreground" />}
              </button>
            )
          })}
        </div>
        <div className="flex items-center justify-between gap-3 px-4 pt-3">
          <span className="text-[12px] text-ink-4 truncate">
            {view === 'trend' ? `${m.label} per ${a.bucket}` : 'Visitors by hour of the week, your time'}
          </span>
          {view === 'trend' && (
            <span className="flex items-center gap-3 shrink-0 text-[11.5px] text-ink-4">
              <span className="flex items-center gap-1.5"><i className="w-3 h-[2px] rounded bg-foreground" />Last {RANGE_LABEL[a.days]}</span>
              <span className="flex items-center gap-1.5"><i className="w-3 h-[2px] rounded bg-foreground/25" />Before</span>
            </span>
          )}
        </div>
        {view === 'trend'
          ? <div className="px-1 pt-1 pb-1"><TrendChart bucket={a.bucket} days={a.days} points={points} format={m.axis} label={m.label} whole={m.whole} /></div>
          : <HourGrid hours={a.hours} />}
        <div className={`${CARD.foot} px-2 justify-between`}>
          <Segmented size="sm" label="Chart" value={view} onChange={v => setView(v as 'trend' | 'hour')}
            options={[{ value: 'trend', label: 'Over time' }, { value: 'hour', label: 'By hour' }]} />
          <span className={`${CARD.meta} truncate px-2`}>{scope}{filtered ? ', filtered' : ''}</span>
        </div>
      </section>

      {empty && (
        <Notice title="Nothing counted yet" body={filtered ? 'No visits match these filters in this period.'
          : a.who === 'people' ? 'No visitor activity in this period. Open your team link on each of your browsers so your own visits stay out of these numbers.'
          : 'Nothing counted for this filter in this period.'} />
      )}

      {a.insights.length > 0 && (
        <section className={CARD.shell}>
          <div className={CARD.head}><span className="text-ink font-[560]">What stands out</span><span className="text-[11.5px] text-ink-4">{a.insights.length}</span></div>
          <ul className="px-4 py-1 md:columns-2 md:gap-8">
            {a.insights.map(line => (
              <li key={line} className={`${CARD.body} text-ink-2 py-2.5 border-b border-edge-faint last:border-0 text-pretty break-inside-avoid`}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Where they went · where they came from; who they are · what they did; what they opened · how far they got. */}
      <div className="grid gap-4 md:grid-cols-2 items-stretch">
        <PagesPanel a={a} pick={pick} />
        <SourcesPanel a={a} pick={pick} />
        <AudiencePanel a={a} pick={pick} />
        <EventsPanel a={a} pick={pick} />
        <SitesPanel a={a} pick={pick} />
        <FunnelPanel a={a} />
      </div>

      <SpeedPanel a={a} pick={pick} />

      <div className="grid gap-4 md:grid-cols-2 items-stretch">
        <RetentionPanel a={a} />
        <BotsPanel a={a} />
      </div>

      <TeamPanel a={a} reload={reload} />
    </>
  )
}
