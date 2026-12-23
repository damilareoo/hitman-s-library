// lib/read/bot-hits.ts
// Crawler counts for the admin. New counts live in Cloudflare Analytics Engine
// (lib/edge/bot-count.ts), read through its SQL API with CF_ACCOUNT_ID and
// CF_ANALYTICS_TOKEN (a token with Account Analytics: Read). Counts from before
// the move are still in Postgres `bot_hits`; both are added together.
import { BOT_DATASET } from '@/lib/edge/bot-count'

/** One bot on one path: requests in the range, and in the range before it. */
export interface BotRow { bot: string; family: string; path: string; now: number; before: number }

const n = (v: unknown) => Number(v) || 0
const days = (d: number) => Math.max(1, Math.min(365, Math.floor(d)))

export function analyticsSql(range: number): string {
  const d = days(range)
  return `SELECT blob1 AS bot, blob2 AS family, blob3 AS path,
  SUM(IF(timestamp > NOW() - INTERVAL '${d}' DAY, _sample_interval, 0)) AS now,
  SUM(IF(timestamp <= NOW() - INTERVAL '${d}' DAY, _sample_interval, 0)) AS before
FROM ${BOT_DATASET}
WHERE timestamp > NOW() - INTERVAL '${2 * d}' DAY
GROUP BY bot, family, path
LIMIT 10000
FORMAT JSON`
}

/** Rows from Analytics Engine; [] when it is not configured or does not answer. */
export async function analyticsBotRows(range: number, fetcher: typeof fetch = fetch): Promise<BotRow[]> {
  const account = process.env.CF_ACCOUNT_ID
  const token = process.env.CF_ANALYTICS_TOKEN
  if (!account || !token) return []
  try {
    const res = await fetcher(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: analyticsSql(range),
    })
    if (!res.ok) {
      console.error('[bot-hits] analytics engine', res.status)
      return []
    }
    const body = await res.json() as { data?: any[] }
    return (body.data ?? []).map(r => ({ bot: String(r.bot), family: String(r.family), path: String(r.path), now: n(r.now), before: n(r.before) }))
  } catch (err) {
    console.error('[bot-hits] analytics engine', err)
    return []
  }
}

/** Add rows for the same bot and path together. */
export function mergeBotRows(...lists: BotRow[][]): BotRow[] {
  const by = new Map<string, BotRow>()
  for (const r of lists.flat()) {
    const key = `${r.bot}\u0000${r.path}`
    const had = by.get(key)
    if (had) { had.now += r.now; had.before += r.before }
    else by.set(key, { ...r })
  }
  return [...by.values()]
}
