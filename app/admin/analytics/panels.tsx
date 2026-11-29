'use client'

// The panels under the main chart. Each answers one question, with tabs for
// the ways of asking it (Vercel's layout), and every row filters the page
// when clicked (Cloudflare's drill-down).
import { useState } from 'react'
import { ArrowLeft, Check, Copy, Funnel } from '@phosphor-icons/react'
import { CARD } from '@/components/member-card'
import type { Analytics, Dim, VitalMetric } from '@/lib/read/analytics'
import { CohortGrid, FunnelBars, ShareBar, SourceSparks, WorldMap } from './charts'
import { Delta, Panel, RankList, Segmented, countryName, fmt, kindName, pct, plural } from './ui'

type Pick = (dim: Dim, value: string) => void
interface P { a: Analytics; pick: Pick }

const share = (v: number, total: number) => (total ? pct(v / total) : '')

/* Pages · Entry · Exit ------------------------------------------------ */

export function PagesPanel({ a, pick }: P) {
  const [tab, setTab] = useState<'path' | 'entry' | 'exit'>('path')
  const rows = tab === 'path' ? a.pages : tab === 'entry' ? a.entries : a.exits
  return (
    <Panel tabs={[{ id: 'path', label: 'Pages' }, { id: 'entry', label: 'Entry' }, { id: 'exit', label: 'Exit' }]} tab={tab} onTab={setTab}>
      <RankList
        key={tab}
        cols={tab === 'path' ? ['Views', 'Visitors'] : tab === 'entry' ? ['Visits', 'Bounce'] : ['Visits']}
        rows={rows.map(r => ({ key: r.key, label: r.name, value: r.value, sub: r.sub == null ? undefined : tab === 'entry' ? pct(r.sub) : fmt(r.sub) }))}
        empty="No page views yet."
        onPick={k => pick(tab, k)}
        active={a.filters[tab]}
      />
    </Panel>
  )
}

/* Sources · Referrers · UTM ------------------------------------------ */

const UTM_TABS = [['tag', 'Source'], ['medium', 'Medium'], ['campaign', 'Campaign'], ['content', 'Content']] as const

export function SourcesPanel({ a, pick }: P) {
  const [tab, setTab] = useState<'source' | 'referrer' | 'utm'>('source')
  const [utm, setUtm] = useState<(typeof UTM_TABS)[number][0]>('tag')
  const [trend, setTrend] = useState(false)
  const total = a.totals.visitors.now
  return (
    <Panel
      tabs={[{ id: 'source', label: 'Sources' }, { id: 'referrer', label: 'Referrers' }, { id: 'utm', label: 'UTM' }]}
      tab={tab} onTab={t => { setTab(t); setTrend(false) }}
      foot={tab === 'source' ? (
        <>
          <span className={`${CARD.meta} px-2 truncate`}>{trend ? 'Where new visitors came from, each period slot' : 'Grouped by platform. Tag links with ?ref=x'}</span>
          <Segmented size="sm" label="Sources view" value={trend ? 'trend' : 'list'} onChange={v => setTrend(v === 'trend')}
            options={[{ value: 'list', label: 'List' }, { value: 'trend', label: 'Over time' }]} />
        </>
      ) : tab === 'utm' ? (
        <span className={`${CARD.meta} px-2 truncate`}>From ?utm_source, ?utm_medium, ?utm_campaign and ?utm_content</span>
      ) : undefined}
    >
      {tab === 'utm' && (
        <div className="px-4 pt-3 flex gap-1.5 flex-wrap">
          {UTM_TABS.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setUtm(id)} className={`h-7 px-2.5 rounded-full border text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-pro ${utm === id ? 'border-foreground/60 text-ink' : 'border-edge text-ink-4 hover:text-ink'}`}>
              {label}<span className="ml-1.5 text-ink-4 tabular-nums">{a.utm[id].length}</span>
            </button>
          ))}
        </div>
      )}
      {tab === 'source' && trend ? <SourceSparks a={a} onPick={v => pick('source', v)} /> : tab === 'source' ? (
        <RankList
          cols={['Visitors', 'Share']}
          rows={a.sources.map(s => ({
            key: s.name,
            label: <>{s.name}{s.isNew && <span className="ml-2 text-[10.5px] font-[600] text-pro-ink uppercase tracking-[0.08em]">New</span>}</>,
            value: s.visitors, sub: share(s.visitors, total),
          }))}
          empty="No visits yet."
          onPick={k => pick('source', k)} active={a.filters.source}
        />
      ) : tab === 'referrer' ? (
        <RankList key="ref" cols={['Visitors', 'Share']} rows={a.referrers.map(r => ({ key: r.key, label: r.name, value: r.value, sub: share(r.value, total) }))}
          empty="No referrers yet." onPick={k => pick('referrer', k)} active={a.filters.referrer} />
      ) : (
        <RankList key={utm} cols={['Visitors', 'Share']} rows={a.utm[utm].map(r => ({ key: r.key, label: r.name, value: r.value, sub: share(r.value, total) }))}
          empty={`No ${UTM_TABS.find(t => t[0] === utm)![1].toLowerCase()} tags yet. Add ?utm_${utm === 'tag' ? 'source' : utm}=… to links you post.`}
          onPick={k => pick(utm, k)} active={a.filters[utm]} />
      )}
    </Panel>
  )
}

/* Country · Device · Browser · System -------------------------------- */

export function AudiencePanel({ a, pick }: P) {
  const [tab, setTab] = useState<'country' | 'device' | 'browser' | 'os'>('country')
  const rows = a.dims[tab]
  const total = rows.reduce((s, d) => s + d.visitors, 0)
  return (
    <Panel tabs={[{ id: 'country', label: 'Countries' }, { id: 'device', label: 'Devices' }, { id: 'browser', label: 'Browsers' }, { id: 'os', label: 'Systems' }]} tab={tab} onTab={setTab}>
      {tab === 'country' && rows.length > 0 && <WorldMap countries={rows} name={countryName} onPick={c => pick('country', c)} />}
      <RankList key={tab} limit={tab === 'country' ? 6 : 8} cols={['Visitors', 'Share']}
        rows={rows.map(d => ({ key: d.name, label: tab === 'country' ? countryName(d.name) : d.name, value: d.visitors, sub: share(d.visitors, total) }))}
        empty="No visitors yet." onPick={k => pick(tab, k)} active={a.filters[tab]} />
    </Panel>
  )
}

/* Events, with a drill-in per event ---------------------------------- */

export function EventsPanel({ a, pick }: P) {
  const [open, setOpen] = useState<string | null>(null)
  const ev = open ? a.events.find(e => e.kind === open) : null
  if (open && ev) {
    const detail = a.eventDetail[open] ?? [], sites = a.eventSites[open] ?? []
    return (
      <Panel tabs={[{ id: 'e', label: kindName(open) }]} tab="e"
        right={<span className="tabular-nums">{plural(ev.count, 'time')} · {plural(ev.visitors, 'person', 'people')}</span>}
        foot={
          <>
            <button type="button" onClick={() => setOpen(null)} className={CARD.footBtn}><ArrowLeft className="w-3.5 h-3.5" weight="bold" />All events</button>
            <button type="button" onClick={() => pick('event', open)} className={CARD.footBtn}><Funnel className="w-3.5 h-3.5" weight="bold" />Only visits that did this</button>
          </>
        }>
        {detail.length > 0 && (
          <>
            <p className={`${CARD.label} px-4 pt-4`}>Detail</p>
            <RankList rows={detail.map(d => ({ key: d.name, label: d.name, value: d.count }))} empty="" limit={5} />
          </>
        )}
        <p className={`${CARD.label} px-4 pt-3`}>On which sites</p>
        <RankList rows={sites.map(s => ({ key: s.key, label: s.name, value: s.count }))} empty="Not tied to a site." limit={5}
          onPick={k => pick('site', k)} active={a.filters.site} />
      </Panel>
    )
  }
  return (
    <Panel tabs={[{ id: 'e', label: 'Events' }]} tab="e" right={a.events.length ? 'Click one for its detail' : undefined}>
      <RankList cols={['Times', 'People']}
        rows={a.events.map(e => ({ key: e.kind, label: kindName(e.kind), value: e.count, sub: fmt(e.visitors) }))}
        empty="No clicks yet." onPick={setOpen} active={a.filters.event} />
    </Panel>
  )
}

/* Library sites ------------------------------------------------------ */

export function SitesPanel({ a, pick }: P) {
  const [tab, setTab] = useState<'opened' | 'visited' | 'copied'>('opened')
  const val = (s: Analytics['sites'][number]) => tab === 'opened' ? Math.max(s.views, s.opens) : tab === 'visited' ? s.outbound : s.takes
  const rows = a.sites.map(s => ({ key: s.key, label: /^\d+$/.test(s.name) ? `Site #${s.name}` : s.name, value: val(s) })).filter(r => r.value > 0).sort((x, y) => y.value - x.value)
  return (
    <Panel tabs={[{ id: 'opened', label: 'Sites opened' }, { id: 'visited', label: 'Visited' }, { id: 'copied', label: 'Copied' }]} tab={tab} onTab={setTab}>
      <RankList key={tab} rows={rows} cols={[tab === 'opened' ? 'Opens' : tab === 'visited' ? 'Visits' : 'Copies']}
        empty={tab === 'opened' ? 'No sites opened yet.' : tab === 'visited' ? 'Nobody went on to a real site yet.' : 'Nothing copied or exported yet.'}
        onPick={k => pick('site', k)} active={a.filters.site} />
    </Panel>
  )
}

/* Visit to Pro ------------------------------------------------------- */

export function FunnelPanel({ a }: { a: Analytics }) {
  const [first, , , , pricing, , upgraded] = a.funnel.map(s => s.visitors)
  return (
    <Panel tabs={[{ id: 'f', label: 'From visit to Pro' }]} tab="f" right="People this period"
      foot={first ? <span className={`${CARD.meta} px-2 truncate`}>{pct(pricing / first)} saw pricing · {plural(upgraded, 'upgrade')}</span> : undefined}>
      <FunnelBars steps={a.funnel} />
    </Panel>
  )
}

/* Speed (Web Vitals) ------------------------------------------------- */

/** Google's thresholds: good up to the first, poor past the second. */
const VITAL: Record<VitalMetric, { name: string; what: string; good: number; poor: number; unit: 'ms' | '' }> = {
  LCP: { name: 'Loading', what: 'Largest Contentful Paint', good: 2500, poor: 4000, unit: 'ms' },
  INP: { name: 'Responsiveness', what: 'Interaction to Next Paint', good: 200, poor: 500, unit: 'ms' },
  CLS: { name: 'Visual stability', what: 'Cumulative Layout Shift', good: 0.1, poor: 0.25, unit: '' },
  FCP: { name: 'First paint', what: 'First Contentful Paint', good: 1800, poor: 3000, unit: 'ms' },
  TTFB: { name: 'Server response', what: 'Time to First Byte', good: 800, poor: 1800, unit: 'ms' },
}
const STATUS = {
  good: { label: 'Good', color: 'var(--an-good)' },
  needs: { label: 'Needs work', color: 'var(--an-warn)' },
  poor: { label: 'Poor', color: 'var(--an-poor)' },
}
const ratingOf = (m: VitalMetric, v: number) => v <= VITAL[m].good ? 'good' : v <= VITAL[m].poor ? 'needs' : 'poor'
const vitalText = (m: VitalMetric, v: number | null) => v == null ? '—' : VITAL[m].unit === 'ms' ? (v >= 1000 ? `${(v / 1000).toFixed(2)}s` : `${Math.round(v)}ms`) : v.toFixed(2)
const STATUS_CSS = `
.an-speed { --an-good:#15803d; --an-warn:#c98500; --an-poor:#c8382f; }
.dark .an-speed { --an-good:#22c55e; --an-warn:#eda100; --an-poor:#ff8a80; }`

function StatusDot({ m, v }: { m: VitalMetric; v: number | null }) {
  if (v == null) return null
  const s = STATUS[ratingOf(m, v)]
  return <i aria-label={s.label} className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle" style={{ background: s.color }} />
}

export function SpeedPanel({ a, pick }: P) {
  const [tab, setTab] = useState<'pages' | 'devices'>('pages')
  const v = a.vitals
  const samples = v.metrics.find(m => m.metric === 'LCP')?.samples ?? 0
  const rows = tab === 'pages' ? v.pages : v.devices
  return (
    <section className={`${CARD.shell} an-speed`}>
      <style>{STATUS_CSS}</style>
      <div className={CARD.head}>
        <span className="text-ink font-[560]">Speed</span>
        <span className="text-[11.5px] text-ink-4 truncate">What 3 in 4 people got or better · {plural(samples, 'page load')}</span>
      </div>
      {!samples ? (
        <p className={`${CARD.body} px-4 py-6 text-ink-4`}>No speed samples yet. They start arriving as people load pages on the live site.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 border-b border-edge">
            {v.metrics.map((m, i) => {
              const total = m.good + m.needs + m.poor
              const r = ratingOf(m.metric, m.p75)
              return (
                <div key={m.metric} title={VITAL[m.metric].what}
                  className={`px-4 py-4 border-edge-faint ${i ? 'md:border-l' : ''} ${i % 2 ? 'max-md:border-l' : ''} ${i > 1 ? 'max-md:border-t' : ''} ${i === 4 ? 'max-md:col-span-2' : ''}`}>
                  <p className="text-[12px] text-ink-3">{VITAL[m.metric].name} <span className="text-ink-4">{m.metric}</span></p>
                  <p className="mt-2 flex items-baseline gap-2">
                    <span className="text-[22px] leading-none font-[640] tracking-[-0.02em] text-ink">{m.samples ? vitalText(m.metric, m.p75) : '—'}</span>
                    {m.samples > 0 && m.prevP75 > 0 && <Delta now={m.p75} before={m.prevP75} upIsGood={false} />}
                  </p>
                  {m.samples > 0 && (
                    <>
                      <p className="mt-1.5 text-[12px] text-ink-2 flex items-center"><i className="w-1.5 h-1.5 rounded-full mr-1.5" style={{ background: STATUS[r].color }} />{STATUS[r].label}</p>
                      <div className="mt-3 flex h-1.5 gap-[2px]" aria-label={`${pct(m.good / total)} good, ${pct(m.needs / total)} needs work, ${pct(m.poor / total)} poor`}>
                        {(['good', 'needs', 'poor'] as const).filter(k => m[k] > 0).map(k => (
                          <span key={k} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(m[k] / total) * 100}%`, background: STATUS[k].color }} />
                        ))}
                      </div>
                      <p className="mt-1.5 text-[11.5px] text-ink-4 tabular-nums">{pct(m.good / total)} good</p>
                    </>
                  )}
                </div>
              )
            })}
          </div>
          <div className="flex items-center justify-between h-11 px-2 border-b border-edge-faint">
            <div className="flex gap-0.5">
              {(['pages', 'devices'] as const).map(t => (
                <button key={t} type="button" onClick={() => setTab(t)} className={`h-7 px-2 rounded-[8px] text-[12.5px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-pro ${tab === t ? 'font-[560] text-ink bg-foreground/[0.06]' : 'text-ink-4 hover:text-ink'}`}>
                  By {t === 'pages' ? 'page' : 'device'}
                </button>
              ))}
            </div>
            <span className="flex gap-3 pr-2 text-[11.5px] text-ink-4 whitespace-nowrap max-sm:hidden">
              {(['good', 'needs', 'poor'] as const).map(k => <span key={k} className="flex items-center"><i className="w-1.5 h-1.5 rounded-full mr-1.5" style={{ background: STATUS[k].color }} />{STATUS[k].label}</span>)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-[13px] tabular-nums">
              <thead>
                <tr className="text-[11px] text-ink-4">
                  <th className="text-left font-[500] h-8 pl-4">{tab === 'pages' ? 'Page' : 'Device'}</th>
                  <th className="text-right font-[500] w-[96px]">Loading</th>
                  <th className="text-right font-[500] w-[120px]">Responsiveness</th>
                  <th className="text-right font-[500] w-[96px]">Stability</th>
                  <th className="text-right font-[500] w-[80px] pr-4">Loads</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 10).map(r => (
                  <tr key={r.path} className="group border-t border-edge-faint">
                    <td className="pl-2 h-9">
                      <button type="button" onClick={() => pick(tab === 'pages' ? 'path' : 'device', r.path)} title="Filter the page to this"
                        className="max-w-[320px] truncate px-2 h-7 rounded-[8px] text-left text-ink-2 hover:bg-foreground/[0.05] focus-visible:outline-2 focus-visible:outline-pro">{r.path}</button>
                    </td>
                    <td className="text-right text-ink"><StatusDot m="LCP" v={r.lcp} />{vitalText('LCP', r.lcp)}</td>
                    <td className="text-right text-ink"><StatusDot m="INP" v={r.inp} />{vitalText('INP', r.inp)}</td>
                    <td className="text-right text-ink"><StatusDot m="CLS" v={r.cls} />{vitalText('CLS', r.cls)}</td>
                    <td className="text-right text-ink-4 pr-4">{fmt(r.samples)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

/* Came back ---------------------------------------------------------- */

export function RetentionPanel({ a }: { a: Analytics }) {
  const e = a.engagement
  const next = (() => {
    const done = a.retention.cohorts.filter(c => c.weeks.length > 1)
    const size = done.reduce((s, c) => s + c.size, 0)
    return size ? done.reduce((s, c) => s + (c.weeks[1] ?? 0), 0) / size : null
  })()
  return (
    <Panel tabs={[{ id: 'r', label: 'Came back' }]} tab="r" right="People, last 8 weeks"
      foot={<span className={`${CARD.meta} px-2 truncate`}>
        {next != null ? `${pct(next)} back the next week · ` : ''}{e.visitors ? `${pct(e.returning / e.visitors)} of this period's people had been before · ` : ''}{e.pagesPerSession ? `${e.pagesPerSession.toFixed(1)} pages a visit` : ''}
      </span>}>
      <CohortGrid cohorts={a.retention.cohorts} />
    </Panel>
  )
}

/* Crawlers ----------------------------------------------------------- */

const FAMILY_COLOR: Record<string, string> = { Search: 'var(--src-1)', AI: 'var(--src-2)', Social: 'var(--src-3)', Tools: 'var(--src-4)', Other: 'rgba(var(--foreground-rgb),0.25)' }
const FAMILY_CSS = `
.an-fam { --src-1:#2a78d6; --src-2:#eb6834; --src-3:#1baf7a; --src-4:#eda100; }
.dark .an-fam { --src-1:#3987e5; --src-2:#d95926; --src-3:#199e70; --src-4:#c98500; }`

export function BotsPanel({ a }: { a: Analytics }) {
  const [tab, setTab] = useState<'bots' | 'pages'>('bots')
  const b = a.bots
  return (
    <Panel tabs={[{ id: 'bots', label: 'Crawlers' }, { id: 'pages', label: 'Pages crawled' }]} tab={tab} onTab={setTab}
      right={b.total.now ? <span className="flex items-center gap-2 tabular-nums">{plural(b.total.now, 'request')}<Delta now={b.total.now} before={b.total.before} /></span> : undefined}
      foot={<span className={`${CARD.meta} px-2 truncate`}>Counted at the edge. Not in the visitor numbers above.</span>}>
      <div className="an-fam">
        <style>{FAMILY_CSS}</style>
        {b.families.length > 0 && (
          <div className="px-4 pt-4 pb-1">
            <ShareBar parts={b.families.map(f => ({ name: f.name, value: f.requests, color: FAMILY_COLOR[f.name] ?? FAMILY_COLOR.Other }))} />
          </div>
        )}
      </div>
      {tab === 'bots' ? (
        <RankList cols={['Requests']} rows={b.bots.map(x => ({
          key: x.name,
          label: <span className="flex items-center gap-2 min-w-0"><i className="w-2 h-2 rounded-[2px] shrink-0 an-fam" style={{ background: FAMILY_COLOR[x.family] ?? FAMILY_COLOR.Other }} /><span className="truncate">{x.name}</span></span>,
          value: x.requests,
        }))} empty="No crawlers counted yet. They appear once the new edge counter is live." />
      ) : (
        <RankList key="p" cols={['Requests', 'Bots']} rows={b.pages.map(p => ({ key: p.path, label: p.path, value: p.requests, sub: fmt(p.bots) }))} empty="No pages crawled yet." />
      )}
    </Panel>
  )
}

/* Team --------------------------------------------------------------- */

export function TeamPanel({ a, reload }: { a: Analytics; reload: () => void }) {
  const [name, setName] = useState('')
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function make() {
    setError(null); setLink(null); setCopied(false)
    const res = await fetch('/api/admin/analytics/team-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return setError(body.error ?? 'Could not make a link.')
    setLink(body.link)
  }
  async function copy() {
    if (!link) return
    try { await navigator.clipboard.writeText(link); setCopied(true); reload() } catch { /* clipboard unavailable */ }
  }

  return (
    <section className={`${CARD.shell} flex flex-col`}>
      <div className={CARD.head}><span className="text-ink font-[560]">Team</span><span className="text-[11.5px] text-ink-4">Left out of the visitor numbers</span></div>
      <div className="flex-1">
        <RankList cols={['Views', 'Clicks']}
          rows={a.team.map(m => ({ key: m.name, label: m.name, value: m.views, sub: fmt(m.clicks) }))}
          empty="No team visits in this period. Make a link, then open it once on each browser and phone you use." />
        {a.lookalikes.setups.length > 0 && (
          <div className="border-t border-edge-faint px-4 pt-3 pb-2">
            <p className="text-[12px] font-[500] text-ink-3">Look like the team</p>
            <p className={`${CARD.meta} mt-0.5 text-pretty`}>No team link, but the same browser, system, device and country as one of you. Still counted as visitors.</p>
            <ul className="mt-2">
              {a.lookalikes.setups.map(x => (
                <li key={`${x.name}${x.browser}${x.os}${x.device}${x.country}`} className="flex items-center h-8 text-[13px]">
                  <span className="flex-1 min-w-0 truncate text-ink-2 pr-3">{x.name} <span className="text-ink-4">· {x.browser} · {x.os} · {x.device} · {countryName(x.country)}</span></span>
                  <span className="w-[56px] text-right tabular-nums text-ink font-[560]">{fmt(x.visitors)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {link && <p className={`${CARD.meta} px-4 pb-3 break-all`}>{link}</p>}
        {error && <p className="px-4 pb-3 text-[12px] text-error-ink">{error}</p>}
      </div>
      <form className={CARD.foot} onSubmit={e => { e.preventDefault(); make() }}>
        <input value={name} onChange={e => { setName(e.target.value); setLink(null) }} placeholder="Their name" aria-label="Teammate's name" maxLength={24}
          className="flex-1 min-w-0 h-8 px-2.5 bg-transparent text-[13px] outline-none placeholder:text-ink-4" />
        {link
          ? <button type="button" onClick={copy} className={CARD.footBtn}>{copied ? <Check className="w-3.5 h-3.5" weight="bold" /> : <Copy className="w-3.5 h-3.5" />}{copied ? 'Copied' : 'Copy link'}</button>
          : <button type="submit" disabled={!name.trim()} className={`${CARD.footBtn} disabled:opacity-40`}>Make link</button>}
      </form>
    </section>
  )
}

