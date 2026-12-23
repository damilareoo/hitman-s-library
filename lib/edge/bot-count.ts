// lib/edge/bot-count.ts
// Crawlers never run the page's beacon, so the Worker counts them: one data
// point per crawler page request in Cloudflare's Analytics Engine (dataset
// `hitman_bot_hits`, binding BOT_HITS). Only pages and the files crawlers read
// for us (robots.txt, sitemap, llms.txt); never assets, APIs or the admin.
//
// Why not Postgres: crawlers arrive around the clock, and each insert woke the
// Neon compute for at least five minutes. That alone used up the free plan's
// monthly compute. Analytics Engine writes are free and never touch Neon.
// Counts from before the move stay in `bot_hits` and are still read
// (lib/read/analytics.ts › loadBots).
import { botOf } from '@/lib/beacon/parse'

const CRAWLER_FILES = /^\/(robots\.txt|sitemap[\w-]*\.xml|llms(-full)?\.txt|ai\.txt)$/
const SKIP = /^\/(api|_next|admin|cdn-cgi|__img)(\/|$)/

export const BOT_DATASET = 'hitman_bot_hits'

export interface BotDataset {
  writeDataPoint(point: { indexes?: string[]; blobs?: string[]; doubles?: number[] }): void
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

/** Columns: blob1 bot, blob2 family, blob3 path; one point per request. */
export function countBot(ds: BotDataset | undefined, ua: string | null, path: string): void {
  if (!ds) return
  const b = botOf(ua)
  if (!b) return
  try {
    ds.writeDataPoint({ indexes: [b.bot.slice(0, 96)], blobs: [b.bot, b.family, path], doubles: [1] })
  } catch { /* a lost count is fine */ }
}
