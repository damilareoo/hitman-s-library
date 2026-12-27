// cloudflare-worker.ts
//
// The Worker entry. It answers repeat GETs from Cloudflare's edge cache before
// the Next.js server is ever loaded.
//
// Why: Workers run in front of the CDN cache, so the `s-maxage` headers the
// routes set were never honoured — every visit started the 9 MB Next server and
// rendered from scratch. A cold start alone costs 150-400 ms of CPU, past the
// free plan's ceiling, and Cloudflare answered some visitors with error 1102.
//
// What is cached: anonymous GETs of pages and public read APIs, per URL and per
// deployed version (a new deploy never serves HTML that points at old assets).
// Fresh for a while (lib/edge/edge-cache.ts › freshSeconds), then served stale
// while one request refreshes it in the background, so visitors almost never
// wait on a render.
//
// What never is: admin, cron, the preview proxy, forms, unsubscribe, Next's
// client-navigation (RSC) requests, anything carrying the admin cookie, and any
// response that sets a cookie or is not a 200, and no page whose render failed
// (Next still answers those 200; lib/edge/edge-cache.ts › isErrorRender).
//
// When Neon will not answer, reads come from their last good copy in R2
// (lib/db-fallback.ts). Pages built that way are marked x-hl-fallback and kept
// for five minutes only, so live data returns as soon as Neon does.
//
// Visits go to a D1 queue, not Neon (lib/beacon/queue.ts); the daily cron
// below moves them across in one batch.

// @ts-ignore: produced by `opennextjs-cloudflare build` (absent before a build)
import openNext from './.open-next/worker.js'
// @ts-ignore: produced by `opennextjs-cloudflare build` (absent before a build)
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from './.open-next/worker.js'
import { matchFastPath } from './lib/edge/fast-path'
import { getSiteDetail } from './lib/read/site-detail'
import { queryDesigns } from './lib/design-queries'
import { securityHeaders, withSecurityHeaders } from './lib/edge/security-headers'
import { matchOwnImage, imageHeaders } from './lib/edge/image-pass'
import { httpsRedirect } from './lib/edge/https'
import { headAsGet, withoutBody } from './lib/edge/head'
import { botPath, countBot, type BotDb } from './lib/edge/bot-count'
import { ingest } from './lib/beacon/ingest'
import { STORED_AT, browserHeaders, cacheKey, cacheKind, freshSeconds, isErrorRender, storedAt, storedHeaders, type CacheState } from './lib/edge/edge-cache'
import type { FallbackBucket, FallbackScope } from './lib/db-fallback'
import { fallbackScope } from './lib/db-fallback-scope'
import { enqueue, flushQueue } from './lib/beacon/queue'
import { getSql } from './lib/db'

interface Ctx {
  waitUntil(promise: Promise<unknown>): void
  passThroughOnException?(): void
}
interface Env {
  CF_VERSION_METADATA?: { id?: string }
  DATABASE_URL?: string
  DEV_BYPASS?: string
  CSP_ENFORCE?: string
  /** D1 database for crawler counts (lib/edge/bot-count.ts) and the visit queue (lib/beacon/queue.ts). */
  BOT_DB?: BotDb
  /** Private R2 bucket: last good read answers (lib/db-fallback.ts) and nightly backups. */
  FALLBACK?: FallbackBucket
  [key: string]: unknown
}

/** Copy the secrets lib/ reads from process.env, for code that runs outside Next. */
function shareEnv(env: Env, ...keys: string[]) {
  for (const k of keys) if (typeof env[k] === 'string' && !process.env[k]) process.env[k] = env[k] as string
}

const FALLBACK_HEADER = 'x-hl-fallback'

/** The uptime check marks itself so it reads the cache without refreshing it. Harmless if forged. */
function isProbe(request: Request): boolean {
  return request.headers.get('x-hl-probe') === '1'
}

/**
 * Keep a rendered answer in this data centre's cache, unless its render
 * failed. Reads the whole body first: a streamed page only shows a failure,
 * or a fallback read, once it has finished.
 */
async function store(cache: Cache, key: Request, res: Response, fresh: number, scope: FallbackScope | undefined): Promise<void> {
  if (res.status !== 200 || res.headers.has('set-cookie')) return
  const body = await res.text()
  if (isErrorRender(body)) {
    console.error('[edge-cache] not storing a failed render of', new URL(key.url).pathname)
    return
  }
  const fromFallback = scope?.usedFallback === true
  const headers = storedHeaders(res.headers, storedAt(Date.now(), fresh, fromFallback))
  if (fromFallback) headers.set(FALLBACK_HEADER, '1')
  await cache.put(key, new Response(body, { status: 200, headers }))
}

function forBrowser(res: Response, state: CacheState): Response {
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: browserHeaders(res.headers, state) })
}

// Next marks every error response from a dynamic route as uncacheable; match it.
const NEXT_NO_STORE = 'private, no-cache, no-store, max-age=0, must-revalidate'
const json = (body: unknown, status: number, cacheControl?: string) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      ...(cacheControl ? { 'cache-control': cacheControl } : status >= 400 ? { 'cache-control': NEXT_NO_STORE } : {}),
    },
  })

/**
 * Answer the request: the two hottest reads straight from Neon (no Next), all
 * else through Next. Same JSON either way — both use the same query modules.
 */
async function origin(request: Request, env: Env, ctx: Ctx, url: URL): Promise<Response> {
  const fast = env.DEV_BYPASS === '1' && url.searchParams.has('__nofast') ? null : matchFastPath(request.method, url)
  if (!fast) return openNext.fetch(request, env, ctx)
  // lib/db reads process.env lazily; outside Next nothing has copied it over yet.
  if (env.DATABASE_URL && !process.env.DATABASE_URL) process.env.DATABASE_URL = env.DATABASE_URL
  try {
    if (fast.kind === 'site') {
      const detail = await getSiteDetail(fast.id)
      return detail ? json(detail, 200) : json({ error: 'Not found' }, 404)
    }
    const result = await queryDesigns(fast.query)
    return json(result, 200, 'public, s-maxage=60, stale-while-revalidate=600')
  } catch (err) {
    console.error('[fast-path]', url.pathname, err)
    return fast.kind === 'site'
      ? json({ error: 'Internal error' }, 500)
      : json({ error: 'Failed to load designs', designs: [], pagination: { total: 0, limit: 32, offset: 0, hasMore: false } }, 500)
  }
}

/** The host that serves live previews for the site at `url` ('' when there is none). */
function previewOriginFor(url: URL): string {
  const host = url.hostname
  if (host === 'localhost') return `${url.protocol}//127.0.0.1${url.port ? `:${url.port}` : ''}`
  const apex = host.replace(/^www\./, '')
  return apex === 'hitmanslibrary.xyz' ? `${url.protocol}//preview.${apex}` : ''
}

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    // Every database read in this request can fall back to R2 (lib/db-fallback.ts).
    const scope: FallbackScope = { bucket: env.FALLBACK, waitUntil: p => ctx.waitUntil(p), usedFallback: false }
    return fallbackScope.run(scope, async () => {
      // HEAD (link checkers, uptime monitors): the GET's answer, without its body.
      const get = headAsGet(request)
      if (get) return withoutBody(await serve(get, env, ctx))
      return serve(request, env, ctx)
    })
  },

  /** Daily (wrangler.jsonc › triggers): move queued visits into Neon in one go. */
  async scheduled(_event: unknown, env: Env, ctx: Ctx): Promise<void> {
    if (!env.BOT_DB || !env.DATABASE_URL) return
    shareEnv(env, 'DATABASE_URL')
    ctx.waitUntil(
      flushQueue(env.BOT_DB, getSql()).then(
        n => console.log('[beacon-queue] moved', n, 'rows to Neon'),
        err => console.error('[beacon-queue] move failed; rows stay queued', err),
      ),
    )
  },
}

async function serve(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  const url = new URL(request.url)
  const insecure = httpsRedirect(url)
  if (insecure) return insecure
  // The visit counter, answered here: it is the most common request, and
  // starting Next for one insert cost most of the free plan's CPU budget.
  if (url.pathname === '/api/a' && request.method === 'POST' && (env.BOT_DB || env.DATABASE_URL)) {
    shareEnv(env, 'DATABASE_URL', 'ADMIN_SESSION_SECRET', 'ADMIN_PASSWORD')
    const queue = env.BOT_DB
    return queue ? ingest(request, rows => enqueue(queue, rows)) : ingest(request)
  }
  const res = await handle(request, env, ctx, url)
  // Crawlers, counted in D1 after the answer has gone, never Neon (lib/edge/bot-count.ts).
  const crawled = env.BOT_DB ? botPath(request.method, url, request.headers) : null
  if (crawled) ctx.waitUntil(countBot(env.BOT_DB, request.headers.get('user-agent'), crawled))
  return withSecurityHeaders(res, securityHeaders({
    enforceCsp: env.CSP_ENFORCE === '1',
    previewOrigin: previewOriginFor(url),
    host: url.host,
    path: url.pathname,
  }))
}

async function handle(request: Request, env: Env, ctx: Ctx, url: URL): Promise<Response> {
  const own = matchOwnImage(request.method, url)
  if (own) {
    // Kept in this data centre's cache, keyed by the source alone (every
    // width asks for the same original): no Next, next to no CPU.
    const cache = (caches as unknown as { default: Cache }).default
    const key = new Request(`https://hitmanslibrary.xyz/__img/${encodeURIComponent(own)}`)
    try {
      const hit = await cache.match(key)
      if (hit) return new Response(hit.body, { headers: imageHeaders(hit.headers) ?? hit.headers })
    } catch { /* cache unavailable: fetch below */ }
    try {
      const upstream = await fetch(own)
      const headers = upstream.ok ? imageHeaders(upstream.headers) : null
      if (headers && upstream.body) {
        const [mine, theirs] = upstream.body.tee()
        ctx.waitUntil(cache.put(key, new Response(theirs, { headers })).catch(() => {}))
        return new Response(mine, { headers })
      }
    } catch { /* fall through to Next */ }
    return openNext.fetch(request, env, ctx)
  }
  const k = cacheKind(request, url)
  if (!k) return origin(request, env, ctx, url)

  const cache = (caches as unknown as { default: Cache }).default
  const key = cacheKey(request, url, env.CF_VERSION_METADATA?.id ?? 'dev')

  let hit: Response | undefined
  try { hit = await cache.match(key) } catch { hit = undefined }

  const fresh = freshSeconds(k, url.pathname)
  if (hit) {
    const age = (Date.now() - Number(hit.headers.get(STORED_AT) ?? 0)) / 1000
    if (age <= fresh) return forBrowser(hit, 'HIT')
  }

  // Render, then keep the result in this data centre's cache.
  const scope = fallbackScope.getStore()
  const render = async (): Promise<Response> => {
    const res: Response = await origin(new Request(request), env, ctx, url)
    if (res.status === 200 && !res.headers.has('set-cookie')) {
      ctx.waitUntil(store(cache, key, res.clone(), fresh, scope).catch(() => {}))
    }
    return res
  }

  if (hit) {
    // Stale: answer now, refresh once in the background. The uptime check
    // (.github/workflows/uptime.yml) only reads: it never starts a refresh,
    // so polling every 15 minutes never wakes Neon.
    if (!isProbe(request)) ctx.waitUntil(render().then(() => {}, () => { /* keep serving the stale copy */ }))
    return forBrowser(hit, 'STALE')
  }

  return forBrowser(await render(), 'MISS')
}
