// lib/read/daily-posts.ts
// The daily site spotlights for @hitmanslibrary. The plates and their schedule
// (posts.json) live on R2 under daily/; they are made outside this app by the
// spotlights pipeline. Only posts whose day has come are released, so a bot
// reading /daily.xml picks up exactly one new post a day.
import { MEDIA_ORIGIN } from '@/lib/media'

export interface DailyPost {
  day: number
  date: string // YYYY-MM-DD, Lagos time
  title: string
  images: { portrait: string; wide: string }
  caption_x: string
  caption_long: string
  alt: string
  link: string
  site: string
}

/** A post goes out at 09:00 Lagos time (08:00 UTC) on its date. */
export function releaseTime(date: string): number {
  return Date.parse(`${date}T08:00:00Z`)
}

export function released(posts: DailyPost[], now: number, keep = 30): DailyPost[] {
  return posts
    .filter(p => /^\d{4}-\d{2}-\d{2}$/.test(p.date) && releaseTime(p.date) <= now)
    .sort((a, b) => releaseTime(b.date) - releaseTime(a.date))
    .slice(0, keep)
}

export const imageUrl = (path: string) => `${MEDIA_ORIGIN}/${path.replace(/^\/+/, '')}`

export async function loadDailyPosts(f: typeof fetch = fetch): Promise<DailyPost[]> {
  const res = await f(`${MEDIA_ORIGIN}/daily/posts.json`, { cache: 'no-store' })
  if (!res.ok) throw new Error(`daily posts → ${res.status}`)
  const data = (await res.json()) as unknown
  return Array.isArray(data) ? (data as DailyPost[]) : []
}
