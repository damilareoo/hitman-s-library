// lib/beacon/ingest.ts
// Our own visit counter. The browser sends one small beacon per page view or
// tracked click, plus one batch of page-speed numbers as the tab closes
// (lib/beacon/client.ts); this turns them into rows for `hits` and `vitals`
// and hands them to a sink. On the live site the sink is the D1 queue
// (lib/beacon/queue.ts), so visits never wake Neon; elsewhere it inserts
// straight into Neon.
//
// It takes a plain Request so the Worker (cloudflare-worker.ts) can answer
// /api/a itself without starting the Next server: this is the most common
// request the site gets, and loading Next for it cost far more CPU than the
// insert. app/api/a/route.ts calls the same function under `next dev`.
import { getSql } from '@/lib/db'
import { agentOf, clip, isBot, sourceOf } from '@/lib/beacon/parse'
import { teamFromCookie } from '@/lib/beacon/team'
import { insertRows, type BeaconRow } from '@/lib/beacon/queue'

export type BeaconSink = (rows: BeaconRow[]) => Promise<void>
const straightToNeon: BeaconSink = rows => insertRows(getSql(), rows)

const OWN = 'hitmanslibrary.xyz'
const KINDS = /^[a-z][a-z_]{1,39}$/
const VITALS = new Set(['LCP', 'INP', 'CLS', 'FCP', 'TTFB'])
const RATINGS = new Set(['good', 'needs-improvement', 'poor'])
const MAX_VITALS = 20
const none = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

function hostOf(u: unknown): string | null {
  if (typeof u !== 'string' || !u) return null
  try { return new URL(u).hostname.toLowerCase().replace(/^www\./, '') } catch { return null }
}

interface Vital { metric: string; value: number; rating: string | null; path: string | null }

/** One measured number, or null when it is not one we keep. */
export function cleanVital(m: unknown, val: unknown, r: unknown, p: unknown): Vital | null {
  const metric = typeof m === 'string' && VITALS.has(m) ? m : null
  const value = typeof val === 'number' && Number.isFinite(val) && val >= 0 && val < 600000 ? val : null
  if (!metric || value == null) return null
  return { metric, value, rating: typeof r === 'string' && RATINGS.has(r) ? r : null, path: clip(p, 300) }
}

/** The page-speed numbers a beacon carries: a batch (`vitals`), or one (`vital`, older pages still cached). */
export function vitalsOf(b: any): Vital[] {
  if (b?.k === 'vital') {
    const one = cleanVital(b.m, b.val, b.r, b.p)
    return one ? [one] : []
  }
  if (b?.k !== 'vitals' || !Array.isArray(b.ms)) return []
  const out: Vital[] = []
  for (const x of b.ms.slice(0, MAX_VITALS)) {
    const v = cleanVital(x?.m, x?.val, x?.r, x?.p ?? b.p)
    if (v) out.push(v)
  }
  return out
}

// guard: none — every visitor's browser sends this; origin-checked, bot-filtered, size-capped, insert-only
export async function ingest(req: Request, sink: BeaconSink = straightToNeon, now = new Date()): Promise<Response> {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
  // Only our own pages report. A forged beacon could still be sent by hand,
  // but not from someone else's page in a visitor's browser.
  const origin = hostOf(req.headers.get('origin'))
  if (origin && origin !== OWN && !origin.endsWith('.' + OWN) && origin !== 'localhost') return none()

  const ua = req.headers.get('user-agent')
  if (isBot(ua)) return none()

  let b: any
  try {
    const text = await req.text()
    if (text.length > 4000) return none()
    b = JSON.parse(text)
  } catch { return none() }

  const country = clip(req.headers.get('cf-ipcountry'), 2)

  // Page speed: its own table, so it never counts as a click.
  if (b?.k === 'vital' || b?.k === 'vitals') {
    const visitor = clip(b.v, 40)
    const rows = vitalsOf(b)
    if (!visitor || !rows.length) return none()
    const device = agentOf(ua!).device
    const at = now.toISOString()
    try {
      await sink(rows.map(r => ({ table: 'vitals', row: { at, ...r, device, country, visitor } })))
    } catch { /* a lost sample is fine */ }
    return none()
  }

  const kind = typeof b?.k === 'string' && KINDS.test(b.k) ? b.k : null
  const visitor = clip(b?.v, 40)
  const session = clip(b?.s, 40)
  if (!kind || !visitor || !session) return none()

  const referrer = hostOf(b.r)
  const agent = agentOf(ua!)
  const team = await teamFromCookie(req.headers.get('cookie'))
  const landing = b.l === true
  const tag = landing ? clip(b.src, 60) : null

  try {
    await sink([{
      table: 'hits',
      row: {
        at: now.toISOString(), kind, visitor, session, team,
        path: clip(b.p, 300), site: clip(b.site, 120), target: clip(b.t, 120),
        source: landing ? sourceOf(referrer, tag, OWN, agent.browser) : null,
        referrer: landing ? referrer : null, campaign: landing ? clip(b.c, 80) : null,
        tag: tag?.toLowerCase() ?? null, medium: landing ? clip(b.md, 60)?.toLowerCase() ?? null : null,
        content: landing ? clip(b.ct, 80) : null, landing,
        device: agent.device, browser: agent.browser, os: agent.os, country,
      },
    }])
  } catch { /* a lost hit is not worth an error page */ }
  return none()
}
