// lib/edge/bot-count.ts
// Crawlers never run the page's beacon, so the Worker counts them: one upsert
// per crawler page request into bot_hits (a row per day, bot and page), after
// the response has gone out. Only pages and the files crawlers read for us
// (robots.txt, sitemap, llms.txt); never assets, APIs or the admin.
import { botOf } from '@/lib/beacon/parse'
import { getSql } from '@/lib/db'

const CRAWLER_FILES = /^\/(robots\.txt|sitemap[\w-]*\.xml|llms(-full)?\.txt|ai\.txt)$/
const SKIP = /^\/(api|_next|admin|cdn-cgi|__img)(\/|$)/

export function botPath(method: string, url: URL, headers?: Headers): string | null {
  if (method !== 'GET' && method !== 'HEAD') return null
  const p = url.pathname
  if (CRAWLER_FILES.test(p)) return p
  // Next's client navigations and prefetches are not page loads.
  if (url.searchParams.has('_rsc') || headers?.get('rsc') || headers?.get('next-router-prefetch')) return null
  if (SKIP.test(p) || /\.[a-z0-9]{2,12}$/i.test(p)) return null
  return p.slice(0, 300)
}

export async function countBot(ua: string | null, path: string): Promise<void> {
  const b = botOf(ua)
  if (!b) return
  try {
    await getSql()`
      INSERT INTO bot_hits (bot, family, path) VALUES (${b.bot}, ${b.family}, ${path})
      ON CONFLICT (day, bot, path) DO UPDATE SET n = bot_hits.n + 1`
  } catch { /* a lost count is fine */ }
}
