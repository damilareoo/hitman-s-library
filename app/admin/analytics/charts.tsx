'use client'

// The analytics page's charts, drawn to one spec so they read as one system
// (dataviz skill): ink lines 2px, area washes at 8%, the period before as a
// faint solid line (never dashed), hairline solid grid, values labelled
// sparingly, and one tooltip look. Magnitude is ink at rising opacity; colour
// appears only where it means something (speed ratings, crawler families).
import { useMemo, useState } from 'react'
import type { Analytics } from '@/lib/read/analytics'
import WORLD from '@/lib/admin/world-dots.json'
import { Tip, fmt, pct, plural, useWidth } from './ui'

/** Every slot of the period, oldest first, so a quiet day reads as zero, not as a gap. Buckets are UTC. */
export function periodSlots(a: Pick<Analytics, 'bucket' | 'days'>) {
  const step = a.bucket === 'hour' ? 3600e3 : 86400e3
  const count = a.bucket === 'hour' ? 24 : a.days
  const end = new Date()
  if (a.bucket === 'hour') end.setUTCMinutes(0, 0, 0); else end.setUTCHours(0, 0, 0, 0)
  const key = (iso: string) => a.bucket === 'hour' ? iso.slice(0, 13) : iso.slice(0, 10)
  return { key, slots: Array.from({ length: count }, (_, i) => new Date(end.getTime() - (count - 1 - i) * step)) }
}

export const slotLabel = (bucket: 'hour' | 'day', d: Date, long = false) => bucket === 'hour'
  ? d.toLocaleTimeString('en', { hour: 'numeric', timeZone: 'UTC' }) + (long ? ' UTC' : '')
  : d.toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC', ...(long ? { weekday: 'short' } : {}) })

/** Ink at an opacity for a sequential value: never fully invisible, sqrt so small counts still read. */
const inkFor = (v: number, max: number) => v <= 0 ? 'rgba(var(--foreground-rgb),0.05)' : `rgba(var(--foreground-rgb),${(0.16 + 0.74 * Math.sqrt(v / Math.max(1, max))).toFixed(3)})`

/** A smooth line through the points that never overshoots (monotone cubic). */
function smoothPath(pts: [number, number][]): string {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : ''
  const n = pts.length, d: number[] = [], m: number[] = []
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]))
  m[0] = d[0]; m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i] }
  }
  let p = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = (x1 - x0) / 3
    p += `C${x0 + h},${y0 + m[i] * h} ${x1 - h},${y1 - m[i + 1] * h} ${x1},${y1}`
  }
  return p
}

/** A round axis top and a clean step, for three gridlines. */
function niceScale(max: number, whole = true): { top: number; step: number } {
  const raw = Math.max(max, whole ? 1 : 0.01) / 3, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag
  let step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag
  if (whole) step = Math.max(1, Math.ceil(step))
  return { top: Math.max(step, Math.ceil(max / step - 1e-9) * step), step }
}

/* ------------------------------------------------------------------ */
/* Trend: this period against the one before                            */
/* ------------------------------------------------------------------ */

export function TrendChart({ bucket, days, points, format, label, whole = true }: {
  bucket: 'hour' | 'day'; days: number
  /** One per slot: this period's value and the same slot one period earlier. */
  points: { at: Date; now: number; before: number }[]
  format: (v: number) => string
  label: string
  /** Counts take whole-number steps; rates and minutes don't. */
  whole?: boolean
}) {
  const [box, W] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const H = 232, padL = 40, padR = 12, padT = 16, padB = 28
  const iw = Math.max(1, W - padL - padR), ih = H - padT - padB
  const { top, step } = niceScale(Math.max(...points.map(p => Math.max(p.now, p.before)), 0), whole)
  const x = (i: number) => padL + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => padT + ih - (v / top) * ih
  const line = smoothPath(points.map((p, i) => [x(i), y(p.now)]))
  const before = smoothPath(points.map((p, i) => [x(i), y(p.before)]))
  const area = line ? `${line}L${x(points.length - 1)},${padT + ih}L${x(0)},${padT + ih}Z` : ''
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const xTicks = (() => {
    const want = W < 480 ? 3 : 6
    const every = Math.max(1, Math.ceil((points.length - 1) / (want - 1)))
    const out: number[] = []
    for (let i = 0; i < points.length; i += every) out.push(i)
    if (out[out.length - 1] !== points.length - 1) {
      if (points.length - 1 - out[out.length - 1] < every / 2) out.pop()
      out.push(points.length - 1)
    }
    return out
  })()
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left - padL) / iw) * (points.length - 1))
    setHover(Math.max(0, Math.min(points.length - 1, i)))
  }
  const h = hover != null ? points[hover] : null
  const tipLeft = hover != null ? Math.min(Math.max(x(hover), padL + 80), W - 90) : 0
  const last = points.length - 1

  return (
    <div ref={box} className="relative select-none">
      <svg width={W} height={H} className="block touch-none" role="img"
        aria-label={`${label} per ${bucket}, last ${days === 1 ? '24 hours' : `${days} days`}, with the period before`}
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="an-wash" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.09" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="text-foreground">
          {ticks.map(v => (
            <g key={v}>
              <line x1={padL} x2={W - padR} y1={Math.round(y(v)) + 0.5} y2={Math.round(y(v)) + 0.5} stroke="currentColor" strokeOpacity={v ? 0.06 : 0.14} />
              <text x={padL - 10} y={y(v)} dy="0.32em" textAnchor="end" fill="currentColor" fillOpacity="0.42" fontSize="11" className="tabular-nums">{format(v)}</text>
            </g>
          ))}
          {xTicks.map(i => (
            <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'} fill="currentColor" fillOpacity="0.42" fontSize="11" className="tabular-nums">{slotLabel(bucket, points[i].at)}</text>
          ))}
          <path d={before} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
          <path d={area} fill="url(#an-wash)" />
          <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {hover == null && last >= 0 && <circle cx={x(last)} cy={y(points[last].now)} r="4" fill="currentColor" stroke="var(--popover)" strokeWidth="2" />}
          {hover != null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + ih} stroke="currentColor" strokeOpacity="0.2" />
              <circle cx={x(hover)} cy={y(points[hover].before)} r="3.5" fill="var(--popover)" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
              <circle cx={x(hover)} cy={y(points[hover].now)} r="4.5" fill="currentColor" stroke="var(--popover)" strokeWidth="2" />
            </>
          )}
        </g>
      </svg>
      {h && (
        <div className="pointer-events-none absolute top-0 -translate-x-1/2 min-w-[168px] rounded-[10px] border border-edge-strong bg-popover shadow-[0_4px_16px_rgba(0,0,0,0.08)] px-3 py-2"
          style={{ left: tipLeft }} aria-live="polite">
          <p className="text-[11.5px] text-ink-4 tabular-nums">{slotLabel(bucket, h.at, true)}</p>
          <p className="mt-1 flex items-center justify-between gap-4 text-[13px] tabular-nums">
            <span className="flex items-center gap-1.5 text-ink-3"><i className="w-2.5 h-[2px] rounded bg-foreground" />{label}</span>
            <span className="font-[620] text-ink">{format(h.now)}</span>
          </p>
          <p className="mt-0.5 flex items-center justify-between gap-4 text-[12px] tabular-nums text-ink-4">
            <span className="flex items-center gap-1.5"><i className="w-2.5 h-[2px] rounded bg-foreground/25" />Period before</span><span>{format(h.before)}</span>
          </p>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* By hour: 7 × 24, in the viewer's own time zone                       */
/* ------------------------------------------------------------------ */

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const hourName = (h: number) => new Date(2026, 0, 5, h).toLocaleTimeString('en', { hour: 'numeric' })

export function HourGrid({ hours }: { hours: Analytics['hours'] }) {
  const [hover, setHover] = useState<{ d: number; h: number; x: number; y: number } | null>(null)
  const { grid, max, best, total } = useMemo(() => {
    const grid = Array.from({ length: 7 }, () => new Array(24).fill(0))
    for (const r of hours) {
      const t = new Date(r.at)
      grid[(t.getDay() + 6) % 7][t.getHours()] += r.visitors
    }
    let max = 0, best = { d: 0, h: 0, v: 0 }, total = 0
    grid.forEach((row, d) => row.forEach((v, h) => { total += v; if (v > max) max = v; if (v > best.v) best = { d, h, v } }))
    return { grid, max, best, total }
  }, [hours])

  if (!total) return <p className="px-4 py-16 text-center text-[13px] text-ink-4">No visits in this period.</p>
  return (
    <div className="px-4 pt-4 pb-3">
      <div className="relative overflow-x-auto" onPointerLeave={() => setHover(null)}>
        <div className="grid gap-[3px] min-w-[560px]" style={{ gridTemplateColumns: '32px repeat(24, minmax(0, 1fr))' }}>
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="text-[10.5px] text-ink-4 tabular-nums leading-none pb-1.5">{h % 6 === 0 ? hourName(h).replace(' ', '').toLowerCase() : ''}</span>
          ))}
          {grid.map((row, d) => (
            <div key={d} className="contents">
              <span className="text-[11px] text-ink-4 self-center">{DAYS[d]}</span>
              {row.map((v, h) => (
                <span key={h} role="img" aria-label={`${DAYS[d]} ${hourName(h)}: ${plural(v, 'visitor')}`}
                  className={`h-[22px] rounded-[4px] ${hover?.d === d && hover?.h === h ? 'outline outline-2 outline-offset-1 outline-foreground/50' : ''}`}
                  style={{ background: inkFor(v, max) }}
                  onPointerEnter={e => {
                    const box = (e.currentTarget.offsetParent as HTMLElement).getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect()
                    setHover({ d, h, x: r.left - box.left + r.width / 2, y: r.top - box.top })
                  }} />
              ))}
            </div>
          ))}
        </div>
        {hover && (
          <Tip x={hover.x} y={hover.y}>
            <span className="text-ink-4">{DAYS[hover.d]} {hourName(hover.h)}</span>
            <span className="ml-3 font-[620] text-ink">{plural(grid[hover.d][hover.h], 'visitor')}</span>
          </Tip>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-[12px] text-ink-4">
        <span className="truncate">Busiest: <span className="text-ink-2">{DAYS[best.d]} around {hourName(best.h)}</span></span>
        <span className="flex items-center gap-1.5 shrink-0 max-sm:hidden">
          Fewer{[0.05, 0.3, 0.55, 0.75, 0.9].map(o => <i key={o} className="w-2.5 h-2.5 rounded-[3px]" style={{ background: `rgba(var(--foreground-rgb),${o})` }} />)}More
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Sources over time: one small line per source (small multiples)       */
/* ------------------------------------------------------------------ */

/** No colour to decode: each source gets its own row, same scale, total on the right. */
export function SourceSparks({ a, onPick }: { a: Analytics; onPick: (source: string) => void }) {
  const model = useMemo(() => {
    const { key, slots } = periodSlots(a)
    const totals = new Map<string, number>()
    for (const r of a.sourceSeries) totals.set(r.source, (totals.get(r.source) ?? 0) + r.visitors)
    const top = [...totals.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6)
    const rows = top.map(([name, total]) => {
      const by = new Map<string, number>()
      for (const r of a.sourceSeries) if (r.source === name) by.set(key(r.at), (by.get(key(r.at)) ?? 0) + r.visitors)
      return { name, total, values: slots.map(s => by.get(key(s.toISOString())) ?? 0) }
    })
    return { rows, slots, max: Math.max(1, ...rows.flatMap(r => r.values)) }
  }, [a])
  const [hover, setHover] = useState<number | null>(null)
  if (!model.rows.length) return <p className="px-4 py-6 text-[13px] text-ink-4">No visits yet.</p>
  const n = model.slots.length
  return (
    <div className="px-2 py-2" onPointerLeave={() => setHover(null)}>
      <p className="px-2 pb-1 flex justify-between text-[11px] text-ink-4">
        <span>{hover != null ? slotLabel(a.bucket, model.slots[hover], true) : 'New visitors, same scale for every source'}</span>
        <span>{hover != null ? 'That day' : 'Total'}</span>
      </p>
      <ul>
        {model.rows.map(r => {
          const pts = r.values.map((v, i) => [n === 1 ? 50 : (i / (n - 1)) * 100, 26 - (v / model.max) * 22] as [number, number])
          return (
            <li key={r.name}>
              <button type="button" onClick={() => onPick(r.name)} title="Filter the page to this"
                className="group w-full flex items-center gap-3 h-10 px-2 rounded-[8px] hover:bg-foreground/[0.04] focus-visible:outline-2 focus-visible:outline-pro">
                <span className="w-[92px] shrink-0 truncate text-left text-[13px] text-ink-2">{r.name}</span>
                <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="flex-1 h-7 text-foreground overflow-visible"
                  onPointerMove={e => { const b = e.currentTarget.getBoundingClientRect(); setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1))))) }}>
                  <line x1="0" x2="100" y1="26.5" y2="26.5" stroke="currentColor" strokeOpacity="0.1" vectorEffect="non-scaling-stroke" />
                  <path d={`${smoothPath(pts)}L100,26L0,26Z`} fill="currentColor" fillOpacity="0.07" />
                  <path d={smoothPath(pts)} fill="none" stroke="currentColor" strokeOpacity="0.8" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                  {hover != null && <line x1={pts[hover][0]} x2={pts[hover][0]} y1="0" y2="28" stroke="currentColor" strokeOpacity="0.25" vectorEffect="non-scaling-stroke" />}
                </svg>
                <span className="w-[48px] shrink-0 text-right tabular-nums text-[13px] font-[560] text-ink">{fmt(hover != null ? r.values[hover] : r.total)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* World: dot map, one dot per land cell, shaded by visitors            */
/* ------------------------------------------------------------------ */

const world = WORLD as { w: number; h: number; step: number; codes: string[]; dots: number[] }

export function WorldMap({ countries, name, onPick }: { countries: { name: string; visitors: number }[]; name: (code: string) => string; onPick: (code: string) => void }) {
  const [hover, setHover] = useState<{ code: string; x: number; y: number } | null>(null)
  const by = useMemo(() => new Map(countries.map(c => [c.name, c.visitors])), [countries])
  const max = Math.max(1, ...countries.map(c => c.visitors))
  const dots = useMemo(() => {
    const out: { x: number; y: number; code: string }[] = []
    for (let i = 0; i < world.dots.length; i += 3) out.push({ x: world.dots[i], y: world.dots[i + 1], code: world.codes[world.dots[i + 2]] })
    return out
  }, [])
  const near = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const sx = world.w / r.width, px = (e.clientX - r.left) * sx, py = (e.clientY - r.top) * sx
    let best: (typeof dots)[number] | null = null, bd = (world.step * 1.2) ** 2
    for (const d of dots) { const dd = (d.x - px) ** 2 + (d.y - py) ** 2; if (dd < bd) { bd = dd; best = d } }
    return best ? { code: best.code, x: e.clientX - r.left, y: e.clientY - r.top } : null
  }
  const v = hover ? by.get(hover.code) ?? 0 : 0
  return (
    <div className="relative px-4 pt-3 pb-1">
      <svg viewBox={`0 0 ${world.w} ${world.h}`} className={`w-full h-auto block touch-none ${hover && v ? 'cursor-pointer' : ''}`} role="img"
        aria-label={`Visitors by country: ${countries.slice(0, 5).map(c => `${name(c.name)} ${c.visitors}`).join(', ')}`}
        onPointerMove={e => setHover(near(e))} onPointerLeave={() => setHover(null)}
        onClick={e => { const h = near(e); if (h && by.get(h.code)) onPick(h.code) }}>
        {dots.map((d, i) => {
          const c = by.get(d.code) ?? 0
          return <circle key={i} cx={d.x} cy={d.y} r={world.step * 0.36} fill={c ? inkFor(c, max) : 'rgba(var(--foreground-rgb),0.1)'}
            stroke={hover?.code === d.code ? 'rgba(var(--foreground-rgb),0.9)' : undefined} strokeWidth={hover?.code === d.code ? 1.5 : undefined} />
        })}
      </svg>
      {hover && (
        <Tip x={hover.x} y={hover.y} below>
          <span className="text-ink-3">{name(hover.code)}</span>
          <span className="ml-3 font-[620] text-ink">{plural(v, 'visitor')}</span>
        </Tip>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Visit to Pro: one bar per step, all on the first step's scale         */
/* ------------------------------------------------------------------ */

export function FunnelBars({ steps }: { steps: Analytics['funnel'] }) {
  const top = steps[0]?.visitors || 0
  if (!top) return <p className="px-4 py-6 text-[13px] text-ink-4">No visits yet.</p>
  return (
    <div className="px-4 pt-2 pb-3">
      <div className="flex items-center h-7 text-[11px] text-ink-4">
        <span className="flex-1" />
        <span className="w-[52px] text-right">Of all</span>
        <span className="w-[52px] text-right">People</span>
      </div>
      <ol className="space-y-[6px]">
        {steps.map((s, i) => {
          return (
            <li key={s.step} className="flex items-center gap-3 h-8">
              <div className="relative flex-1 h-full rounded-[6px] overflow-hidden">
                <div className="absolute inset-y-0 left-0 rounded-[6px] bg-foreground/[0.1]" style={{ width: `${Math.max(s.visitors ? 1.5 : 0, (s.visitors / top) * 100)}%` }} />
                <span className="relative h-full flex items-center px-2.5 text-[13px] text-ink-2 truncate">{s.step}</span>
              </div>
              <span className="w-[40px] text-right text-[12px] text-ink-4 tabular-nums">{i ? pct(s.visitors / top) : ''}</span>
              <span className="w-[40px] text-right text-[13px] font-[560] text-ink tabular-nums">{fmt(s.visitors)}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Came back: weekly cohorts                                             */
/* ------------------------------------------------------------------ */

export function CohortGrid({ cohorts }: { cohorts: Analytics['retention']['cohorts'] }) {
  if (!cohorts.length) return <p className="px-4 py-6 text-[13px] text-ink-4">Not enough weeks yet.</p>
  const cols = Math.max(1, ...cohorts.map(c => c.weeks.length - 1))
  const label = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return (
    <div className="px-4 pt-2 pb-3 overflow-x-auto">
      <table className="w-full min-w-[420px] border-separate border-spacing-[3px] text-[12px] tabular-nums">
        <thead>
          <tr className="text-ink-4">
            <th className="text-left font-[500] pr-2 h-7">First came</th>
            <th className="text-right font-[500] pr-2">People</th>
            {Array.from({ length: cols }, (_, i) => <th key={i} className="font-[500] text-center">Wk {i + 1}</th>)}
          </tr>
        </thead>
        <tbody>
          {cohorts.map(c => (
            <tr key={c.week}>
              <td className="text-ink-2 pr-2 whitespace-nowrap">Week of {label(c.week)}</td>
              <td className="text-right text-ink pr-2 font-[560]">{fmt(c.size)}</td>
              {Array.from({ length: cols }, (_, i) => {
                const v = c.weeks[i + 1]
                if (v == null) return <td key={i} />
                const share = v / c.size
                const o = 0.06 + 0.84 * Math.min(1, share / 0.6)
                return (
                  <td key={i} title={`${plural(v, 'person', 'people')} back in week ${i + 1}`}
                    className="h-8 min-w-[44px] rounded-[5px] text-center font-[560]"
                    style={{ background: `rgba(var(--foreground-rgb),${o.toFixed(3)})`, color: o > 0.5 ? 'var(--background)' : undefined }}>
                    {pct(share)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Part of a whole: one thin bar, gaps between parts, a legend under it */
/* ------------------------------------------------------------------ */

export function ShareBar({ parts }: { parts: { name: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  if (!total) return null
  return (
    <div>
      <div className="flex h-2 gap-[2px]" aria-hidden>
        {parts.filter(p => p.value > 0).map(p => <span key={p.name} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-3 tabular-nums">
        {parts.filter(p => p.value > 0).map(p => (
          <li key={p.name} className="flex items-center gap-1.5">
            <i className="w-2 h-2 rounded-[2px]" style={{ background: p.color }} />{p.name}<span className="text-ink-4">{pct(p.value / total)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

