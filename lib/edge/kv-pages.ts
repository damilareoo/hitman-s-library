// lib/edge/kv-pages.ts
//
// A second, shared tier behind the Worker's edge cache. Cloudflare's cache is
// kept per data centre, so with light traffic spread over many countries the
// first visitor in each place paid for a full render. Workers KV is read from
// every data centre, so a page rendered once anywhere is served everywhere.
//
// Free-plan limits shape it: 100,000 reads and 1,000 writes a day. Only HTML
// and text pages are kept (never APIs or Next navigation requests, which come
// in too many variants), and only when the copy in KV is missing or stale. A
// write over the daily limit just fails quietly: the page still renders.
// Keys carry the deployed version, like the edge cache, so a deploy never
// serves HTML that points at old assets.

export interface KV {
  get(key: string, type: 'text'): Promise<string | null>
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>
}

interface Stored { at: number; status: number; h: [string, string][]; b: string }

const TEXT = /^(text\/|application\/(xml|rss\+xml|json))/
const MAX_BYTES = 2_000_000
const TTL_SECONDS = 60 * 60 * 24 * 7

/** KV keys are capped at 512 bytes; long URLs are shortened to a stable hash. */
export function kvKey(cacheKeyUrl: string): string {
  if (cacheKeyUrl.length <= 480) return cacheKeyUrl
  let h1 = 0x811c9dc5, h2 = 0x01000193
  for (let i = 0; i < cacheKeyUrl.length; i++) {
    const c = cacheKeyUrl.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = Math.imul(h2 ^ c, 0x5bd1e995)
  }
  return `${cacheKeyUrl.slice(0, 400)}#${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`
}

/** Whether a request may use the shared tier at all. */
export function kvEligible(kind: 'page' | 'api', url: URL): boolean {
  return kind === 'page' && !url.searchParams.has('_rsc')
}

/** The stored copy and how old it is, or null. Never throws. */
export async function kvRead(kv: KV | undefined, key: string): Promise<{ res: Response; at: number } | null> {
  if (!kv) return null
  try {
    const raw = await kv.get(key, 'text')
    if (!raw) return null
    const s = JSON.parse(raw) as Stored
    return { res: new Response(s.b, { status: s.status, headers: s.h }), at: s.at }
  } catch {
    return null
  }
}

/** Keep a rendered page, when it is one worth keeping. Never throws. */
export async function kvWrite(kv: KV | undefined, key: string, res: Response, now = Date.now()): Promise<void> {
  if (!kv || res.status !== 200 || res.headers.has('set-cookie')) return
  if (!TEXT.test(res.headers.get('content-type') ?? '')) return
  try {
    const b = await res.text()
    if (b.length > MAX_BYTES) return
    const h = [...res.headers].filter(([k]) => k !== 'vary' && k !== 'content-length' && k !== 'content-encoding')
    await kv.put(key, JSON.stringify({ at: now, status: 200, h, b } satisfies Stored), { expirationTtl: TTL_SECONDS })
  } catch { /* over the daily write limit, or KV unavailable: the page still rendered */ }
}
