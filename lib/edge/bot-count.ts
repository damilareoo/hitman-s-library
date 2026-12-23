// lib/edge/bot-count.ts
// Crawlers never run the page's beacon, so the Worker counts them: one upsert
// per crawler page request into Cloudflare D1 (binding BOT_DB, database
// hitman-bot-hits, schema d1/001-bot-hits.sql), a row per UTC day, bot and
// page. Only pages and the files crawlers read for us (robots.txt, sitemap,
// llms.txt); never assets, APIs or the admin.
//
// Why not Postgres: crawlers arrive around the clock, and each insert woke the
// Neon compute for at least five minutes. That alone used up the free plan's
// monthly compute. D1 is free at this size and never touches Neon. Counts
// from before the move stay in Neon's `bot_hits` and are still read
// (lib/read/bot-hits.ts).
import { botOf } from '@/lib/beacon/parse'

const CRAWLER_FILES = /^\/(robots\.txt|sitemap[\w-]*\.xml|llms(-full)?\.txt|ai\.txt)$/
const SKIP = /^\/(api|_next|admin|cdn-cgi|__img)(\/|$)/

/** The part of a D1 binding this module and lib/read/bot-hits.ts use. */
export interface BotDb {
  prepare(sql: string): {
    bind(...values: unknown[]): { run(): Promise<unknown>; all<T = Record<string, unknown>>(): Promise<{ results: T[] }> }
  }
}

export function botPath(method: string, url: URL, headers?: Headers): string | null {
  if (method !== 'GET' && method !== 'HEAD') return null
  const p = url.pathname
  if (CRAWLER_FILES.test(p)) return p
  // Next's client navigations and prefetches are not page loads.
  if (url.searchParams.has('_rsc') || headers?.get('rsc') || headers?.get('next-router-prefetch')) return null
  if (SKIP.test(p) || /\.[a-z0-9]{2,12}$/i.test(p)) return null
  return p.slice(0, 300)
}

export async function countBot(db: BotDb | undefined, ua: string | null, path: string, now = new Date()): Promise<void> {
  if (!db) return
  const b = botOf(ua)
  if (!b) return
  try {
    await db.prepare(
      `INSERT INTO bot_hits (day, bot, family, path) VALUES (?, ?, ?, ?)
       ON CONFLICT (day, bot, path) DO UPDATE SET n = n + 1`,
    ).bind(now.toISOString().slice(0, 10), b.bot, b.family, path).run()
  } catch { /* a lost count is fine */ }
}
