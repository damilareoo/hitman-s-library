// lib/read/analytics.ts
// What /admin/analytics shows, read from `hits` (our own counter), `vitals`
// (page speed from the browser; both arrive through the D1 queue and are moved
// across before every read, lib/beacon/queue.ts) and crawlers, counted at the edge
// (Cloudflare D1, plus older counts in Neon's `bot_hits`: lib/read/bot-hits.ts).
//
// Two scopes narrow every figure:
// - whose visits: people (no team cookie, the default), one teammate, or everyone.
//   A visitor counts as team if any hit from that browser ever carried a team
//   cookie, so visits from before the "this is me" link was opened move too.
// - filters: page, entry, exit, source, referrer, UTM fields, country, device,
//   browser, system, event or site. A filter keeps the *visits* that match
//   (a visit that viewed /pro, a visit that came from X), then counts
//   everything those visits did, so "Pages" under "Source: X" answers
//   "what did people from X look at".
import { getSql } from '@/lib/db'
import { d1BotRows, mergeBotRows } from '@/lib/read/bot-hits'
import { flushQueue, queueDb } from '@/lib/beacon/queue'

/**
 * Visits wait in D1 until the daily move (lib/beacon/queue.ts); move them now
 * so the admin always sees every visit. A failed move only means older numbers.
 */
async function catchUp(): Promise<void> {
  try {
    const db = await queueDb()
    if (db) await flushQueue(db, getSql())
  } catch (err) {
    console.error('[analytics] beacon flush failed', err)
  }
}

export const RANGES = [1, 7, 30, 90] as const
export type Range = (typeof RANGES)[number]

/** Whose visits the page counts: people (no team cookie), everyone, or one teammate by name. */
export type Who = 'people' | 'all' | { member: string }

export const DIMS = ['path', 'entry', 'exit', 'source', 'referrer', 'tag', 'medium', 'campaign', 'content', 'country', 'device', 'browser', 'os', 'event', 'site'] as const
export type Dim = (typeof DIMS)[number]
export type Filters = Partial<Record<Dim, string>>

/** Each filter as a condition on one visit's hits (HAVING over a session). Values come from $3 only. */
const COND: Record<Dim, string> = {
  path: `bool_or(kind = 'view' AND path = (SELECT f->>'path' FROM p))`,
  entry: `bool_or(landing AND path = (SELECT f->>'entry' FROM p))`,
  exit: `(array_agg(path ORDER BY at DESC) FILTER (WHERE kind = 'view'))[1] = (SELECT f->>'exit' FROM p)`,
  source: `bool_or(landing AND coalesce(source, 'Direct') = (SELECT f->>'source' FROM p))`,
  referrer: `bool_or(landing AND coalesce(referrer, '(none)') = (SELECT f->>'referrer' FROM p))`,
  tag: `bool_or(landing AND tag = (SELECT f->>'tag' FROM p))`,
  medium: `bool_or(landing AND medium = (SELECT f->>'medium' FROM p))`,
  campaign: `bool_or(landing AND campaign = (SELECT f->>'campaign' FROM p))`,
  content: `bool_or(landing AND content = (SELECT f->>'content' FROM p))`,
  country: `bool_or(coalesce(country, '??') = (SELECT f->>'country' FROM p))`,
  device: `bool_or(device = (SELECT f->>'device' FROM p))`,
  browser: `bool_or(browser = (SELECT f->>'browser' FROM p))`,
  os: `bool_or(os = (SELECT f->>'os' FROM p))`,
  event: `bool_or(kind = (SELECT f->>'event' FROM p))`,
  site: `bool_or(site = (SELECT f->>'site' FROM p))`,
}

/** Only known keys with a short string value survive. */
export function cleanFilters(raw: Record<string, unknown>): Filters {
  const out: Filters = {}
  for (const d of DIMS) {
    const v = raw[d]
    if (typeof v === 'string' && v.trim() && v.length <= 300) out[d] = v.trim()
  }
  return out
}

// $1 = days, $2 = teammate name or '', $3 = filters (jsonb). `h` holds this
// period and the one before it (`cur` marks which), already narrowed by the filters.
function base(filters: Filters): string {
  const conds = DIMS.filter(d => filters[d] != null).map(d => COND[d])
  return `
WITH p AS (SELECT $1::int AS days, nullif($2::text, '') AS member, $3::jsonb AS f),
tv AS (SELECT visitor, max(team) AS team FROM hits WHERE team IS NOT NULL GROUP BY visitor),
h0 AS (
  SELECT hits.id, hits.at, hits.kind, hits.visitor, hits.session, hits.path, hits.site, hits.target,
         hits.source, hits.referrer, hits.campaign, hits.tag, hits.medium, hits.content, hits.landing,
         hits.device, hits.browser, hits.os, hits.country,
         coalesce(hits.team, tv.team) AS who,
         hits.at > now() - make_interval(days => p.days) AS cur
  FROM hits CROSS JOIN p LEFT JOIN tv USING (visitor)
  WHERE hits.at > now() - make_interval(days => 2 * p.days)
),
h AS (SELECT * FROM h0${conds.length ? ` WHERE session IN (SELECT session FROM h0 GROUP BY session HAVING ${conds.join(' AND ')})` : ''}),
s AS (
  SELECT DISTINCT ON (session) session, visitor, at, source, referrer, campaign, path AS landed_on, who, cur
  FROM h WHERE landing ORDER BY session, at
)`
}

const SITE_NAME = `CASE WHEN h.site ~ '^[0-9]+$'
  THEN coalesce(regexp_replace(ds.source_url, '^https?://(www\\.)?([^/?#]+).*$', '\\2'), h.site)
  ELSE h.site END`

const n = (v: unknown) => Number(v ?? 0)

/** One ranked row. `key` is what a filter on it matches; `sub` is the row's second number. */
export interface Row { key: string; name: string; value: number; sub?: number }

type Pair = { now: number; before: number }

export interface Analytics {
  days: Range
  updatedAt: string
  who: 'people' | 'all' | string
  filters: Filters
  /** Every teammate name ever seen, for the filter. */
  members: string[]
  totals: Record<'views' | 'visitors' | 'sessions' | 'clicks' | 'teamViews' | 'teamClicks' | 'bounce' | 'duration', Pair>
  /** One row per bucket of this period; `prev*` is the same slot one period earlier. Duration in minutes. */
  series: {
    at: string
    views: number; visitors: number; clicks: number; bounce: number; duration: number
    prevViews: number; prevVisitors: number; prevClicks: number; prevBounce: number; prevDuration: number
  }[]
  bucket: 'hour' | 'day'
  /** Hour by hour (UTC) for the period, for the by-hour view; the page shifts it to local time. */
  hours: { at: string; views: number; visitors: number }[]
  /** New visitors per bucket by where they came from, for sources over time. */
  sourceSeries: { at: string; source: string; visitors: number }[]
  sources: { name: string; sessions: number; visitors: number; clicks: number; isNew: boolean }[]
  referrers: Row[]
  utm: Record<'tag' | 'medium' | 'campaign' | 'content', Row[]>
  dims: Record<'device' | 'browser' | 'os' | 'country', { name: string; visitors: number }[]>
  /** value = views, sub = visitors */
  pages: Row[]
  /** value = visits that started here, sub = share that left after this page */
  entries: Row[]
  /** value = visits that ended here */
  exits: Row[]
  sites: { key: string; name: string; views: number; opens: number; outbound: number; takes: number }[]
  events: { kind: string; count: number; visitors: number }[]
  /** Per event: its detail (format, plan, surface…) and the sites it happened on. */
  eventDetail: Record<string, { name: string; count: number }[]>
  eventSites: Record<string, { key: string; name: string; count: number }[]>
  funnel: { step: string; visitors: number }[]
  engagement: { returning: number; visitors: number; bounce: number; pagesPerSession: number; medianMinutes: number }
  team: { name: string; views: number; clicks: number; lastSeen: string }[]
  /**
   * Visitors counted as people whose browser setup (browser, system, device,
   * country) matches one seen on a team-linked browser. A guess, so the page
   * shows them beside the totals rather than taking them out. Visitors view only.
   */
  lookalikes: { visitors: number; setups: { name: string; browser: string; os: string; device: string; country: string; visitors: number }[] }
  vitals: Vitals
  bots: Bots
  retention: Retention
  insights: string[]
}

export const VITAL_METRICS = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'] as const
export type VitalMetric = (typeof VITAL_METRICS)[number]

export interface Vitals {
  metrics: { metric: VitalMetric; p75: number; prevP75: number; samples: number; good: number; needs: number; poor: number }[]
  /** p75 per page for the three Core Web Vitals; null where a page has no sample yet. */
  pages: { path: string; samples: number; lcp: number | null; inp: number | null; cls: number | null }[]
  devices: { path: string; samples: number; lcp: number | null; inp: number | null; cls: number | null }[]
}

export interface Bots {
  total: Pair
  families: { name: string; requests: number }[]
  bots: { name: string; family: string; requests: number; before: number }[]
  pages: { path: string; requests: number; bots: number }[]
}

/** Weekly cohorts: people by the week they first came, and how many were back each week after. */
export interface Retention { cohorts: { week: string; size: number; weeks: number[] }[] }

export async function loadAnalytics(days: Range, who: Who = 'people', filters: Filters = {}): Promise<Analytics> {
  await catchUp()
  const sql = getSql()
  const member = typeof who === 'object' ? who.member : null
  const params = [days, member ?? '', JSON.stringify(filters)]
  const BASE = base(filters)
  const q = (body: string) => sql.query(`${BASE} ${body}`, params) as Promise<any[]>
  const bucket = days === 1 ? 'hour' : 'day'
  // The whose-visits scope, for a table alias ('' for bare h). Team-only figures below ignore it.
  const W = (t = '') => member ? `${t}who = $2` : who === 'all' ? 'TRUE' : `${t}who IS NULL`
  const whoKey = member ?? (who as 'people' | 'all')

  const [
    totals, eng, series, sessSeries, sources, referrers, utm, dims, pages, entries, exits, sites,
    events, eventDetail, eventSites, funnel, returning, team, members, hours, sourceSeries, lookalikes,
    vitals, bots, retention,
  ] = await Promise.all([
    q(`SELECT cur,
         count(*) FILTER (WHERE kind = 'view' AND ${W()}) AS views,
         count(DISTINCT visitor) FILTER (WHERE ${W()}) AS visitors,
         count(DISTINCT session) FILTER (WHERE ${W()}) AS sessions,
         count(*) FILTER (WHERE kind <> 'view' AND ${W()}) AS clicks,
         count(*) FILTER (WHERE kind = 'view' AND who IS NOT NULL) AS team_views,
         count(*) FILTER (WHERE kind <> 'view' AND who IS NOT NULL) AS team_clicks
       FROM h GROUP BY cur`),
    // A visit belongs to the period it started in.
    q(`SELECT cur, count(*) AS sessions,
         count(*) FILTER (WHERE hits = 1) AS bounced,
         coalesce(avg(views), 0) AS pages,
         coalesce(percentile_cont(0.5) WITHIN GROUP (ORDER BY secs) FILTER (WHERE hits > 1), 0) AS median_secs
       FROM (SELECT session, (array_agg(cur ORDER BY at))[1] AS cur, count(*) AS hits, count(*) FILTER (WHERE kind = 'view') AS views,
               extract(epoch FROM max(at) - min(at)) AS secs
             FROM h WHERE ${W()} GROUP BY session) x
       GROUP BY cur`),
    // The period before is shifted forward by one period so its slots line up with this one's.
    q(`SELECT date_trunc('${bucket}', CASE WHEN cur THEN at ELSE at + make_interval(days => $1::int) END) AS at, cur,
         count(*) FILTER (WHERE kind = 'view') AS views,
         count(DISTINCT visitor) AS visitors,
         count(*) FILTER (WHERE kind <> 'view') AS clicks
       FROM h WHERE ${W()} GROUP BY 1, 2 ORDER BY 1`),
    q(`SELECT date_trunc('${bucket}', CASE WHEN cur THEN start ELSE start + make_interval(days => $1::int) END) AS at, cur,
         count(*) AS sessions,
         count(*) FILTER (WHERE hits = 1) AS bounced,
         coalesce(percentile_cont(0.5) WITHIN GROUP (ORDER BY secs) FILTER (WHERE hits > 1), 0) AS median_secs
       FROM (SELECT session, min(at) AS start, (array_agg(cur ORDER BY at))[1] AS cur, count(*) AS hits,
               extract(epoch FROM max(at) - min(at)) AS secs
             FROM h WHERE ${W()} GROUP BY session) x
       GROUP BY 1, 2 ORDER BY 1`),
    q(`, seen AS (SELECT DISTINCT source FROM hits WHERE landing AND at <= now() - make_interval(days => $1::int))
       SELECT coalesce(s.source, 'Direct') AS name, count(DISTINCT s.session) AS sessions, count(DISTINCT s.visitor) AS visitors,
         count(h.id) FILTER (WHERE h.kind <> 'view') AS clicks,
         bool_and(seen.source IS NULL) AS is_new
       FROM s JOIN h USING (session) LEFT JOIN seen ON seen.source = s.source
       WHERE s.cur AND ${W('s.')} AND h.cur
       GROUP BY 1 ORDER BY 3 DESC, 2 DESC LIMIT 50`),
    q(`SELECT coalesce(referrer, '(none)') AS name, count(DISTINCT visitor) AS visitors
       FROM s WHERE cur AND ${W()} GROUP BY 1 ORDER BY 2 DESC LIMIT 50`),
    q(`SELECT dim, name, visitors FROM (
         SELECT 'tag' AS dim, tag AS name, count(DISTINCT visitor) AS visitors FROM h WHERE cur AND landing AND ${W()} AND tag IS NOT NULL GROUP BY 2
         UNION ALL SELECT 'medium', medium, count(DISTINCT visitor) FROM h WHERE cur AND landing AND ${W()} AND medium IS NOT NULL GROUP BY 2
         UNION ALL SELECT 'campaign', campaign, count(DISTINCT visitor) FROM h WHERE cur AND landing AND ${W()} AND campaign IS NOT NULL GROUP BY 2
         UNION ALL SELECT 'content', content, count(DISTINCT visitor) FROM h WHERE cur AND landing AND ${W()} AND content IS NOT NULL GROUP BY 2
       ) d ORDER BY dim, visitors DESC`),
    q(`SELECT dim, name, visitors FROM (
         SELECT 'device' AS dim, device AS name, count(DISTINCT visitor) AS visitors FROM h WHERE cur AND ${W()} GROUP BY 2
         UNION ALL SELECT 'browser', browser, count(DISTINCT visitor) FROM h WHERE cur AND ${W()} GROUP BY 2
         UNION ALL SELECT 'os', os, count(DISTINCT visitor) FROM h WHERE cur AND ${W()} GROUP BY 2
         UNION ALL SELECT 'country', coalesce(country, '??'), count(DISTINCT visitor) FROM h WHERE cur AND ${W()} GROUP BY 2
       ) d ORDER BY dim, visitors DESC`),
    q(`SELECT path, count(*) AS views, count(DISTINCT visitor) AS visitors
       FROM h WHERE cur AND ${W()} AND kind = 'view' AND path IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 50`),
    q(`SELECT s.landed_on AS path, count(*) AS sessions, count(*) FILTER (WHERE x.hits = 1) AS bounced
       FROM s JOIN (SELECT session, count(*) AS hits FROM h GROUP BY session) x USING (session)
       WHERE s.cur AND ${W('s.')} AND s.landed_on IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 50`),
    q(`SELECT path, count(*) AS sessions FROM (
         SELECT DISTINCT ON (session) session, path FROM h WHERE cur AND ${W()} AND kind = 'view' AND path IS NOT NULL ORDER BY session, at DESC
       ) e GROUP BY 1 ORDER BY 2 DESC LIMIT 50`),
    q(`SELECT h.site AS key, ${SITE_NAME} AS name,
         count(*) FILTER (WHERE h.kind = 'view') AS views,
         count(*) FILTER (WHERE h.kind = 'open') AS opens,
         count(*) FILTER (WHERE h.kind = 'outbound') AS outbound,
         count(*) FILTER (WHERE h.kind IN ('export', 'copy')) AS takes
       FROM h LEFT JOIN design_sources ds ON ds.id::text = h.site
       WHERE h.cur AND ${W('h.')} AND h.site IS NOT NULL
       GROUP BY 1, 2 ORDER BY greatest(count(*) FILTER (WHERE h.kind = 'view'), count(*) FILTER (WHERE h.kind = 'open')) DESC, 2 LIMIT 50`),
    q(`SELECT kind, count(*) AS count, count(DISTINCT visitor) AS visitors
       FROM h WHERE cur AND kind <> 'view' AND ${W()} GROUP BY 1 ORDER BY 2 DESC, 3 DESC`),
    q(`SELECT kind, target, count FROM (
         SELECT kind, target, count(*) AS count, row_number() OVER (PARTITION BY kind ORDER BY count(*) DESC) AS r
         FROM h WHERE cur AND kind <> 'view' AND target IS NOT NULL AND ${W()} GROUP BY 1, 2
       ) x WHERE r <= 8`),
    q(`SELECT kind, key, name, count FROM (
         SELECT h.kind, h.site AS key, ${SITE_NAME} AS name, count(*) AS count,
                row_number() OVER (PARTITION BY h.kind ORDER BY count(*) DESC) AS r
         FROM h LEFT JOIN design_sources ds ON ds.id::text = h.site
         WHERE h.cur AND h.kind <> 'view' AND h.site IS NOT NULL AND ${W('h.')} GROUP BY 1, 2, 3
       ) x WHERE r <= 8`),
    q(`SELECT
         count(DISTINCT visitor) AS visited,
         count(DISTINCT visitor) FILTER (WHERE kind = 'open' OR path LIKE '/site/%') AS opened,
         count(DISTINCT visitor) FILTER (WHERE kind IN ('copy', 'export')) AS took,
         count(DISTINCT visitor) FILTER (WHERE kind = 'outbound') AS outbound,
         count(DISTINCT visitor) FILTER (WHERE kind = 'pro_lock_seen') AS locked,
         count(DISTINCT visitor) FILTER (WHERE kind = 'pro_try_used') AS tried,
         count(DISTINCT visitor) FILTER (WHERE kind = 'pricing_viewed' OR path = '/pro') AS pricing,
         count(DISTINCT visitor) FILTER (WHERE kind = 'pro_offer_opened') AS offered,
         count(DISTINCT visitor) FILTER (WHERE kind = 'checkout_opened') AS checkout,
         count(DISTINCT visitor) FILTER (WHERE kind = 'upgraded') AS upgraded
       FROM h WHERE cur AND ${W()}`),
    q(`, cv AS (SELECT DISTINCT visitor FROM h WHERE cur AND ${W()})
       SELECT count(*) AS visitors,
         count(*) FILTER (WHERE EXISTS (SELECT 1 FROM hits o WHERE o.visitor = cv.visitor AND o.at <= now() - make_interval(days => $1::int))
                          OR (SELECT count(DISTINCT session) FROM h WHERE h.visitor = cv.visitor AND h.cur) > 1) AS returning
       FROM cv`),
    q(`SELECT who AS name, count(*) FILTER (WHERE kind = 'view') AS views, count(*) FILTER (WHERE kind <> 'view') AS clicks, max(at) AS last_seen
       FROM h WHERE cur AND who IS NOT NULL GROUP BY 1 ORDER BY 2 DESC`),
    sql.query(`SELECT DISTINCT team AS name FROM hits WHERE team IS NOT NULL ORDER BY 1`) as Promise<any[]>,
    q(`SELECT date_trunc('hour', at) AS at, count(*) FILTER (WHERE kind = 'view') AS views, count(DISTINCT visitor) AS visitors
       FROM h WHERE cur AND ${W()} GROUP BY 1 ORDER BY 1`),
    q(`SELECT date_trunc('${bucket}', at) AS at, coalesce(source, 'Direct') AS source, count(DISTINCT visitor) AS visitors
       FROM s WHERE cur AND ${W()} GROUP BY 1, 2 ORDER BY 1`),
    // Each teammate's setups (browser, system, device, country), learned from their
    // team-linked visits; then people this period on one of those setups.
    who === 'people' ? q(`, ts AS (SELECT DISTINCT team AS name, browser, os, device, country FROM hits WHERE team IS NOT NULL),
       m AS (SELECT h.visitor, ts.name, h.browser, h.os, h.device, coalesce(h.country, '??') AS country
             FROM h JOIN ts ON ts.browser IS NOT DISTINCT FROM h.browser AND ts.os IS NOT DISTINCT FROM h.os
                           AND ts.device IS NOT DISTINCT FROM h.device AND ts.country IS NOT DISTINCT FROM h.country
             WHERE h.cur AND h.who IS NULL)
       SELECT name, browser, os, device, country, count(DISTINCT visitor) AS visitors,
              (SELECT count(DISTINCT visitor) FROM m) AS total
       FROM m GROUP BY 1, 2, 3, 4, 5 ORDER BY 6 DESC`) : Promise.resolve([] as any[]),
    loadVitals(days, whoKey, filters),
    loadBots(days),
    loadRetention(),
  ])

  const pick = (rows: any[], cur: boolean) => rows.find(r => r.cur === cur) ?? {}
  const [a, b] = [pick(totals, true), pick(totals, false)]
  const [ea, eb] = [pick(eng, true), pick(eng, false)]
  const pair = (k: string) => ({ now: n(a[k]), before: n(b[k]) })
  const rate = (r: any) => (n(r.sessions) ? n(r.bounced) / n(r.sessions) : 0)

  const dimsOut = { device: [], browser: [], os: [], country: [] } as Analytics['dims']
  for (const r of dims) (dimsOut as any)[r.dim]?.push({ name: r.name ?? 'Other', visitors: n(r.visitors) })
  const utmOut = { tag: [], medium: [], campaign: [], content: [] } as Analytics['utm']
  for (const r of utm) (utmOut as any)[r.dim]?.push({ key: r.name, name: r.name, value: n(r.visitors) })

  const detail: Analytics['eventDetail'] = {}
  for (const r of eventDetail) (detail[r.kind] ??= []).push({ name: r.target, count: n(r.count) })
  for (const k in detail) detail[k].sort((x, y) => y.count - x.count)
  const evSites: Analytics['eventSites'] = {}
  for (const r of eventSites) (evSites[r.kind] ??= []).push({ key: r.key, name: r.name, count: n(r.count) })
  for (const k in evSites) evSites[k].sort((x, y) => y.count - x.count)

  const f = funnel[0] ?? {}

  const out: Analytics = {
    days,
    who: whoKey,
    filters,
    members: members.map(r => r.name),
    updatedAt: new Date().toISOString(),
    bucket,
    totals: {
      views: pair('views'), visitors: pair('visitors'), sessions: pair('sessions'), clicks: pair('clicks'),
      teamViews: pair('team_views'), teamClicks: pair('team_clicks'),
      bounce: { now: rate(ea), before: rate(eb) },
      duration: { now: n(ea.median_secs) / 60, before: n(eb.median_secs) / 60 },
    },
    series: mergeSeries(series, sessSeries),
    hours: hours.map(r => ({ at: new Date(r.at).toISOString(), views: n(r.views), visitors: n(r.visitors) })),
    sourceSeries: sourceSeries.map(r => ({ at: new Date(r.at).toISOString(), source: r.source, visitors: n(r.visitors) })),
    sources: sources.map(r => ({ name: r.name ?? 'Direct', sessions: n(r.sessions), visitors: n(r.visitors), clicks: n(r.clicks), isNew: Boolean(r.is_new) })),
    referrers: referrers.map(r => ({ key: r.name, name: r.name === '(none)' ? 'No referrer' : r.name, value: n(r.visitors) })),
    utm: utmOut,
    dims: dimsOut,
    pages: pages.map(r => ({ key: r.path, name: r.path, value: n(r.views), sub: n(r.visitors) })),
    entries: entries.map(r => ({ key: r.path, name: r.path, value: n(r.sessions), sub: rate(r) })),
    exits: exits.map(r => ({ key: r.path, name: r.path, value: n(r.sessions) })),
    sites: sites.map(r => ({ key: r.key, name: r.name, views: n(r.views), opens: n(r.opens), outbound: n(r.outbound), takes: n(r.takes) })),
    events: events.map(r => ({ kind: r.kind, count: n(r.count), visitors: n(r.visitors) })),
    eventDetail: detail,
    eventSites: evSites,
    funnel: [
      { step: 'Visited', visitors: n(f.visited) },
      { step: 'Opened a site', visitors: n(f.opened) },
      { step: 'Copied or exported', visitors: n(f.took) },
      { step: 'Visited a real site', visitors: n(f.outbound) },
      { step: 'Hit a Pro lock', visitors: n(f.locked) },
      { step: 'Used a free try', visitors: n(f.tried) },
      { step: 'Saw Pro pricing', visitors: n(f.pricing) },
      { step: 'Opened the Pro offer', visitors: n(f.offered) },
      { step: 'Opened checkout', visitors: n(f.checkout) },
      { step: 'Upgraded', visitors: n(f.upgraded) },
    ],
    engagement: {
      visitors: n(returning[0]?.visitors),
      returning: n(returning[0]?.returning),
      bounce: rate(ea),
      pagesPerSession: n(ea.pages),
      medianMinutes: n(ea.median_secs) / 60,
    },
    team: team.map(r => ({ name: r.name, views: n(r.views), clicks: n(r.clicks), lastSeen: new Date(r.last_seen).toISOString() })),
    lookalikes: {
      visitors: n(lookalikes[0]?.total),
      setups: lookalikes.map(r => ({ name: r.name, browser: r.browser ?? 'Unknown', os: r.os ?? 'Unknown', device: r.device ?? 'Unknown', country: r.country, visitors: n(r.visitors) })),
    },
    vitals,
    bots,
    retention,
    insights: [],
  }
  // Insights read as statements about real visitors, so only the unfiltered visitors view gets them.
  out.insights = who === 'people' && !Object.keys(filters).length ? insightsFor(out) : []
  return out
}

/**
 * Page speed at the 75th percentile, the figure Google, Vercel and Cloudflare
 * all report. Honours the page, device and country filters (the only ones a
 * speed sample carries) and the whose-visits scope.
 */
async function loadVitals(days: Range, who: string, filters: Filters): Promise<Vitals> {
  const empty: Vitals = { metrics: [], pages: [], devices: [] }
  const sql = getSql()
  const params = [days, JSON.stringify({ path: filters.path ?? filters.entry ?? filters.exit, device: filters.device, country: filters.country }), who]
  const V = `
WITH tv AS (SELECT DISTINCT visitor, team FROM hits WHERE team IS NOT NULL),
v AS (
  SELECT vitals.*, at > now() - make_interval(days => $1::int) AS cur FROM vitals
  WHERE at > now() - make_interval(days => 2 * $1::int)
    AND ($2::jsonb->>'path' IS NULL OR path = $2::jsonb->>'path')
    AND ($2::jsonb->>'device' IS NULL OR device = $2::jsonb->>'device')
    AND ($2::jsonb->>'country' IS NULL OR coalesce(country, '??') = $2::jsonb->>'country')
    AND CASE WHEN $3::text = 'all' THEN TRUE
             WHEN $3::text = 'people' THEN visitor NOT IN (SELECT visitor FROM tv)
             ELSE visitor IN (SELECT visitor FROM tv WHERE team = $3::text) END
)`
  const P75 = (m: string) => `percentile_cont(0.75) WITHIN GROUP (ORDER BY value) FILTER (WHERE metric = '${m}')`
  const by = (col: string) => `${V}
    SELECT ${col} AS path, count(*) FILTER (WHERE metric = 'LCP') AS samples, ${P75('LCP')} AS lcp, ${P75('INP')} AS inp, ${P75('CLS')} AS cls
    FROM v WHERE cur AND ${col} IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 30`
  try {
    const [metrics, pages, devices] = await Promise.all([
      sql.query(`${V}
        SELECT metric, cur, percentile_cont(0.75) WITHIN GROUP (ORDER BY value) AS p75, count(*) AS samples,
          count(*) FILTER (WHERE rating = 'good') AS good, count(*) FILTER (WHERE rating = 'needs-improvement') AS needs, count(*) FILTER (WHERE rating = 'poor') AS poor
        FROM v GROUP BY 1, 2`, params) as Promise<any[]>,
      sql.query(by('path'), params) as Promise<any[]>,
      sql.query(by('device'), params) as Promise<any[]>,
    ])
    const num = (v: unknown) => (v == null ? null : Number(v))
    const row = (r: any) => ({ path: r.path, samples: n(r.samples), lcp: num(r.lcp), inp: num(r.inp), cls: num(r.cls) })
    return {
      metrics: VITAL_METRICS.map(m => {
        const c = metrics.find(r => r.metric === m && r.cur) ?? {}
        const p = metrics.find(r => r.metric === m && !r.cur) ?? {}
        return { metric: m, p75: n(c.p75), prevP75: n(p.p75), samples: n(c.samples), good: n(c.good), needs: n(c.needs), poor: n(c.poor) }
      }),
      pages: pages.map(row),
      devices: devices.map(row),
    }
  } catch { return empty } // before migration 034
}

/** Crawler page requests, counted by the Worker. Not narrowed by filters: bots have no visits. */
async function loadBots(days: Range): Promise<Bots> {
  const empty: Bots = { total: { now: 0, before: 0 }, families: [], bots: [], pages: [] }
  try {
    // Counts before the move to D1 stay in Postgres (lib/read/bot-hits.ts).
    const old = getSql().query(`SELECT bot, family, path,
        coalesce(sum(n) FILTER (WHERE day > current_date - $1::int), 0) AS now,
        coalesce(sum(n) FILTER (WHERE day <= current_date - $1::int), 0) AS before
      FROM bot_hits WHERE day > current_date - 2 * $1::int GROUP BY 1, 2, 3`, [days])
      .then(rows => (rows as any[]).map(r => ({ bot: r.bot, family: r.family, path: r.path, now: n(r.now), before: n(r.before) })), () => [])
    const rows = mergeBotRows(await old, await d1BotRows(days))

    const byBot = new Map<string, { name: string; family: string; requests: number; before: number }>()
    const byPath = new Map<string, { path: string; requests: number; bots: Set<string> }>()
    for (const r of rows) {
      const b = byBot.get(r.bot) ?? { name: r.bot, family: r.family, requests: 0, before: 0 }
      b.requests += r.now; b.before += r.before
      byBot.set(r.bot, b)
      if (r.now > 0) {
        const p = byPath.get(r.path) ?? { path: r.path, requests: 0, bots: new Set<string>() }
        p.requests += r.now; p.bots.add(r.bot)
        byPath.set(r.path, p)
      }
    }
    const list = [...byBot.values()].sort((x, y) => y.requests - x.requests)
    const fam = new Map<string, number>()
    for (const b of list) fam.set(b.family, (fam.get(b.family) ?? 0) + b.requests)
    return {
      total: { now: list.reduce((s, b) => s + b.requests, 0), before: list.reduce((s, b) => s + b.before, 0) },
      families: [...fam].map(([name, requests]) => ({ name, requests })).filter(f => f.requests > 0).sort((x, y) => y.requests - x.requests),
      bots: list.filter(b => b.requests > 0),
      pages: [...byPath.values()].sort((x, y) => y.requests - x.requests).slice(0, 50)
        .map(p => ({ path: p.path, requests: p.requests, bots: p.bots.size })),
    }
  } catch { return empty }
}

/** The last eight weeks of first-time people (team left out), and the share back each week after. */
async function loadRetention(): Promise<Retention> {
  const rows = await getSql().query(`
    WITH tv AS (SELECT DISTINCT visitor FROM hits WHERE team IS NOT NULL),
    f AS (SELECT visitor, date_trunc('week', min(at)) AS first FROM hits WHERE visitor NOT IN (SELECT visitor FROM tv) GROUP BY 1),
    w AS (SELECT DISTINCT visitor, date_trunc('week', at) AS wk FROM hits
          WHERE at >= date_trunc('week', now()) - interval '7 weeks' AND visitor NOT IN (SELECT visitor FROM tv))
    SELECT f.first AS cohort, round(extract(epoch FROM w.wk - f.first) / 604800)::int AS k, count(*) AS people
    FROM w JOIN f USING (visitor)
    WHERE f.first >= date_trunc('week', now()) - interval '7 weeks'
    GROUP BY 1, 2 ORDER BY 1, 2`) as any[]
  const by = new Map<string, number[]>()
  for (const r of rows) {
    const key = new Date(r.cohort).toISOString().slice(0, 10)
    const arr = by.get(key) ?? []
    arr[n(r.k)] = n(r.people)
    by.set(key, arr)
  }
  return {
    cohorts: [...by].map(([week, arr]) => {
      const size = arr[0] ?? 0
      return { week, size, weeks: Array.from({ length: arr.length }, (_, i) => arr[i] ?? 0) }
    }).filter(c => c.size > 0),
  }
}

/** Who is on the site right now: people with a hit in the last five minutes, by the page they're on. */
export async function loadLive(): Promise<{ online: number; pages: { path: string; visitors: number }[] }> {
  await catchUp()
  const rows = await getSql().query(`
    WITH tv AS (SELECT DISTINCT visitor FROM hits WHERE team IS NOT NULL)
    SELECT path, count(*) AS visitors FROM (
      SELECT DISTINCT ON (visitor) visitor, path FROM hits
      WHERE at > now() - interval '5 minutes' AND team IS NULL AND visitor NOT IN (SELECT visitor FROM tv)
      ORDER BY visitor, at DESC
    ) x GROUP BY 1 ORDER BY 2 DESC`) as any[]
  const pages = rows.map(r => ({ path: r.path ?? '/', visitors: n(r.visitors) }))
  return { online: pages.reduce((s, p) => s + p.visitors, 0), pages: pages.slice(0, 8) }
}

/** This period's slots and the shifted period-before slots, joined on the slot. */
function mergeSeries(rows: any[], sess: any[]): Analytics['series'] {
  const by = new Map<string, Analytics['series'][number]>()
  const slot = (at: string) => by.get(at) ?? {
    at, views: 0, visitors: 0, clicks: 0, bounce: 0, duration: 0,
    prevViews: 0, prevVisitors: 0, prevClicks: 0, prevBounce: 0, prevDuration: 0,
  }
  for (const r of rows) {
    const at = new Date(r.at).toISOString(), s = slot(at)
    if (r.cur) { s.views = n(r.views); s.visitors = n(r.visitors); s.clicks = n(r.clicks) }
    else { s.prevViews = n(r.views); s.prevVisitors = n(r.visitors); s.prevClicks = n(r.clicks) }
    by.set(at, s)
  }
  for (const r of sess) {
    const at = new Date(r.at).toISOString(), s = slot(at)
    const bounce = n(r.sessions) ? n(r.bounced) / n(r.sessions) : 0
    if (r.cur) { s.bounce = bounce; s.duration = n(r.median_secs) / 60 }
    else { s.prevBounce = bounce; s.prevDuration = n(r.median_secs) / 60 }
    by.set(at, s)
  }
  return [...by.values()].sort((a, b) => a.at.localeCompare(b.at))
}

const pct = (x: number) => `${Math.round(x * 100)}%`

/**
 * Plain lines on what Cloudflare and PostHog don't show: how much of the
 * traffic is the team, which platform brings people who actually click, what
 * the in-app browsers hide, where the funnel leaks.
 */
export function insightsFor(a: Analytics): string[] {
  const lines: string[] = []
  const t = a.totals
  const allViews = t.views.now + t.teamViews.now
  if (allViews && t.teamViews.now / allViews >= 0.01) {
    lines.push(`${pct(t.teamViews.now / allViews)} of all views were the team. Cloudflare and PostHog count these as visitors.`)
  }

  const ranked = a.sources.filter(s => s.sessions >= 3).map(s => ({ ...s, rate: s.clicks / s.sessions })).sort((x, y) => y.rate - x.rate)
  if (ranked.length >= 2) {
    const best = ranked[0]
    lines.push(`People from ${best.name} click the most: ${best.rate.toFixed(1)} clicks per visit.`)
  }
  const fresh = a.sources.filter(s => s.isNew && s.name !== 'Direct')
  if (fresh.length) lines.push(`New this period: ${fresh.slice(0, 3).map(s => s.name).join(', ')}.`)

  const inApp = a.dims.browser.filter(b => / app$/.test(b.name)).reduce((sum, b) => sum + b.visitors, 0)
  const visitors = t.visitors.now
  if (inApp && visitors) lines.push(`${pct(inApp / visitors)} of people browsed inside the X, LinkedIn or Instagram apps, which hide where they came from.`)

  const direct = a.sources.find(s => s.name === 'Direct')
  if (direct && visitors && direct.visitors / visitors > 0.5) {
    lines.push(`${pct(direct.visitors / visitors)} arrived with no source. Add ?ref=x or ?ref=linkedin to links you post.`)
  }

  const siteLandings = a.entries.filter(p => p.key.startsWith('/site/')).reduce((s, p) => s + p.value, 0)
  if (siteLandings) lines.push(`${siteLandings} ${siteLandings === 1 ? 'visit' : 'visits'} started on a site's own page, from search or a shared link.`)

  const mobile = a.dims.device.find(d => d.name === 'Mobile')?.visitors ?? 0
  if (visitors && mobile / visitors >= 0.3) lines.push(`${pct(mobile / visitors)} of people were on a phone.`)

  const [visited, opened, took] = a.funnel.map(s => s.visitors)
  if (visited >= 5) {
    lines.push(`${pct(opened / visited)} of people opened a site, and ${pct(took / visited)} copied or exported something.`)
  }

  const looked = a.sites.find(s => s.views + s.opens >= 5 && s.takes === 0)
  if (looked) lines.push(`${looked.name} is looked at a lot but nobody copied from it yet.`)

  const ai = a.bots.families.find(f => f.name === 'AI')?.requests ?? 0
  if (ai >= 10) lines.push(`AI crawlers read ${ai.toLocaleString('en')} pages this period.`)

  const lcp = a.vitals.metrics.find(m => m.metric === 'LCP')
  if (lcp && lcp.samples >= 20 && lcp.p75 > 2500) lines.push(`Pages take ${(lcp.p75 / 1000).toFixed(1)}s to show their main content for a quarter of people. Under 2.5s is good.`)

  if (t.views.before >= 10 && t.views.now) {
    const change = (t.views.now - t.views.before) / t.views.before
    if (Math.abs(change) >= 0.2) lines.push(`Views are ${change > 0 ? 'up' : 'down'} ${pct(Math.abs(change))} on the period before.`)
  }
  return lines
}
