// lib/edge/edge-cache.ts
//
// Header handling for the Worker's edge cache. The stored copy has to say
// "keep me for a day" so Cloudflare holds it, but that instruction is for the
// edge only: browsers get back whatever the route itself sent.

export const STORED_AT = 'x-hl-stored-at'
const ORIGINAL_CC = 'x-hl-cache-control'
export const KEEP_SECONDS = 60 * 60 * 24 * 7

// How long a stored copy is served as-is before one request refreshes it.
// Traffic is light and spread over many data centres, so a short window meant
// almost every visit re-rendered (in the background or not) and the median
// request ran past the free plan's CPU limit. Every deploy starts a new cache
// (the key carries the version), so pages built only from the code never need
// refreshing. Pages that list the library (home, about) and APIs refresh
// every thirty minutes, so a new site shows up within that; other pages
// every six hours: each refresh queries Neon, and every query keeps its compute awake
// for five minutes, which used up the free plan's monthly allowance. Admins
// skip the cache entirely, so they see their own changes at once.
const DEPLOY_ONLY = /^\/(privacy|terms|refunds|changelog|submit|system|robots\.txt|api\/changelog)$/
const LISTS = /^\/(about)?$/
export function freshSeconds(kind: 'page' | 'api', path: string): number {
  if (DEPLOY_ONLY.test(path)) return KEEP_SECONDS
  return kind === 'page' && !LISTS.test(path) ? 6 * 60 * 60 : 30 * 60
}

export function storedHeaders(original: Headers, now: number): Headers {
  const h = new Headers(original)
  const cc = original.get('cache-control')
  if (cc) h.set(ORIGINAL_CC, cc)
  h.set('cache-control', `public, max-age=${KEEP_SECONDS}`)
  h.set(STORED_AT, String(now))
  h.delete('vary') // the cache key already separates everything that varies
  return h
}

/** HIT and STALE come from this data centre's cache; MISS was just rendered. */
export type CacheState = 'HIT' | 'STALE' | 'MISS'

export function browserHeaders(from: Headers, state: CacheState): Headers {
  const h = new Headers(from)
  if (state === 'HIT' || state === 'STALE') {
    const original = h.get(ORIGINAL_CC)
    if (original) h.set('cache-control', original)
    else h.delete('cache-control')
  }
  h.delete(ORIGINAL_CC)
  h.delete(STORED_AT)
  h.set('x-hl-cache', state)
  // Browsers revalidate HTML each visit; the edge copy is what saves the CPU.
  if ((h.get('content-type') ?? '').includes('text/html')) h.set('cache-control', 'public, max-age=0, must-revalidate')
  return h
}

// Surfaces that are private, write data or vary per visitor never cache.
const NEVER = [
  '/admin', '/api/admin', '/api/cron', '/api/proxy', '/api/proxy-asset',
  '/api/request', '/api/taste', '/api/design/capture-upload', '/api/design/delete',
  '/api/design/extract', '/unsubscribe',
  // Pro: per-person metering and entitlement.
  '/api/search', '/api/bachs', '/api/checkout', '/api/billing',
  '/api/watch', '/api/keys', '/api/mcp', '/api/trends',
  // Accounts: personal by definition. Pages stay anonymous; these never cache.
  '/api/auth', '/api/me', '/account',
]
const TRACKING = /^(utm_|fbclid$|gclid$|ref$|mc_)/
// The request headers a Next navigation (RSC) response varies on.
const RSC_HEADERS = ['rsc', 'next-router-prefetch', 'next-router-segment-prefetch', 'next-router-state-tree', 'next-url']

export function cacheKind(req: Request, url: URL): 'page' | 'api' | null {
  if (req.method !== 'GET') return null
  if (url.hostname.startsWith('preview.')) return null
  // Next navigations carry _rsc, a hash of the router state they vary on, so
  // they cache safely by URL (plus those headers). Without it, don't.
  if ((req.headers.has('rsc') || req.headers.has('next-router-prefetch')) && !url.searchParams.has('_rsc')) return null
  if (/(?:^|;\s*)hl_admin=/.test(req.headers.get('cookie') ?? '')) return null
  const path = url.pathname
  if (NEVER.some(p => path === p || path.startsWith(p + '/'))) return null
  if (path.startsWith('/_next/') || path.startsWith('/cdn-cgi/')) return null
  // A site's History is answered per person (Pro), so it never caches.
  if (/^\/api\/design\/[^/]+\/history$/.test(path)) return null
  if (path.startsWith('/api/')) return path.startsWith('/api/design/') || path === '/api/changelog' || path === '/api/pro/seats' ? 'api' : null
  return 'page'
}

/** FNV-1a: short, stable, good enough to separate header combinations. */
function hash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return (h >>> 0).toString(36)
}

export function cacheKey(req: Request, url: URL, version: string): Request {
  const key = new URL(url.toString())
  for (const name of [...key.searchParams.keys()]) if (TRACKING.test(name)) key.searchParams.delete(name)
  if (req.headers.has('rsc')) key.searchParams.set('__rsc', hash(RSC_HEADERS.map(h => `${h}=${req.headers.get(h) ?? ''}`).join('\n')))
  key.searchParams.sort()
  key.searchParams.set('__v', version)
  return new Request(key.toString(), { method: 'GET' })
}

// A page whose server render failed still answers 200: Next streams the error
// boundary into the HTML (or the RSC payload) instead of changing the status.
// Cached, that page outlived the outage by hours (26 December 2026), so the
// Worker checks for React's error row and its client-render fallback first.
const ERROR_ROW = /[0-9a-z]+:E\{\\?"digest\\?"/
const CLIENT_RENDER_FALLBACK = '$RX='
export function isErrorRender(body: string): boolean {
  return body.includes(CLIENT_RENDER_FALLBACK) || ERROR_ROW.test(body)
}

/** Copies built from the database's last good answers stay fresh this long, so the live data returns quickly. */
export const FALLBACK_FRESH_SECONDS = 5 * 60

/**
 * The stored-at stamp for a copy. A normal copy is stamped now. One built from
 * fallback data is backdated so it turns stale after FALLBACK_FRESH_SECONDS,
 * whatever the route's own window.
 */
export function storedAt(now: number, fresh: number, fromFallback: boolean): number {
  return fromFallback ? now - Math.max(0, fresh - FALLBACK_FRESH_SECONDS) * 1000 : now
}
