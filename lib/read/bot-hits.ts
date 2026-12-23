// lib/read/bot-hits.ts
// Crawler counts for the admin. New counts live in Cloudflare D1 (binding
// BOT_DB, lib/edge/bot-count.ts), read through the Worker's own binding, so no
// API token is needed. Counts from before the move are still in Neon's
// `bot_hits`; both are added together.
import type { BotDb } from '@/lib/edge/bot-count'

/** One bot on one path: requests in the range, and in the range before it. */
export interface BotRow { bot: string; family: string; path: string; now: number; before: number }

const n = (v: unknown) => Number(v) || 0
const days = (d: number) => Math.max(1, Math.min(365, Math.floor(d)))

/** ISO date `d` days before `now` (UTC). */
export function dayBefore(d: number, now = new Date()): string {
  return new Date(now.getTime() - d * 86_400_000).toISOString().slice(0, 10)
}

/** The BOT_DB binding when running inside the Worker, otherwise null. */
async function botDb(): Promise<BotDb | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const env = getCloudflareContext().env as unknown as { BOT_DB?: BotDb }
    return env.BOT_DB ?? null
  } catch {
    return null
  }
}

/** Rows from D1; [] when the binding is missing or the read fails. */
export async function d1BotRows(range: number, db?: BotDb | null, now = new Date()): Promise<BotRow[]> {
  const d = days(range)
  const handle = db === undefined ? await botDb() : db
  if (!handle) return []
  const split = dayBefore(d, now)
  try {
    const { results } = await handle.prepare(
      `SELECT bot, family, path,
         sum(CASE WHEN day > ? THEN n ELSE 0 END) AS recent,
         sum(CASE WHEN day <= ? THEN n ELSE 0 END) AS previous
       FROM bot_hits WHERE day > ? GROUP BY bot, family, path`,
    ).bind(split, split, dayBefore(2 * d, now)).all<any>()
    return results.map(r => ({ bot: String(r.bot), family: String(r.family), path: String(r.path), now: n(r.recent), before: n(r.previous) }))
  } catch (err) {
    console.error('[bot-hits] d1', err)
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
