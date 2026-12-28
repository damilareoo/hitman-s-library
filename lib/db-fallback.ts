// lib/db-fallback.ts
//
// The last good answer to every public read, kept in R2, so the library still
// renders when Neon will not answer.
//
// Why: on 26 December 2026 Neon's free plan ran out of compute for the month
// and every query failed with 402 until the plan changed. Every page that read
// the library showed an error. Now each successful read query (public tables
// only) saves its rows to the private R2 bucket FALLBACK, at most once every
// SAVE_EVERY_MS per query and isolate. When a query fails, the saved rows for
// the same query and parameters come back instead, and the request is marked
// so the Worker keeps that page only briefly (lib/edge/edge-cache.ts › storedAt).
//
// Never kept: writes, and anything that touches accounts, sessions, keys,
// payments or rate limits. Those still fail when Neon is down; the library
// itself stays readable.
//
// The scope (bucket, waitUntil, the fallback flag) travels with the request
// in an AsyncLocalStorage that the Worker entry creates
// (lib/db-fallback-scope.ts). The Worker entry and the Next server are bundled
// separately, so it sits on globalThis under a shared symbol and both copies
// of this module see the same one. This file never imports node:async_hooks
// itself: client bundles reach it through shared modules, and the browser
// has no such module.

export interface FallbackBucket {
  get(key: string): Promise<{ text(): Promise<string> } | null>
  put(key: string, value: string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>
}

export interface FallbackScope {
  bucket?: FallbackBucket
  waitUntil?: (p: Promise<unknown>) => void
  /** Set when any query in this request was answered from R2. */
  usedFallback: boolean
}

/** The part of AsyncLocalStorage this module reads. */
export interface ScopeStore { getStore(): FallbackScope | undefined }

export const SCOPE_KEY = Symbol.for('hitmans-library.db-fallback')

function currentScope(): FallbackScope | undefined {
  return (globalThis as unknown as Record<symbol, ScopeStore | undefined>)[SCOPE_KEY]?.getStore()
}

export const SAVE_EVERY_MS = 30 * 60 * 1000
const PREFIX = 'q/'

const READ = /^\s*\(?\s*(select|with)\b/i
const WRITE = /\b(insert|update|delete|merge|truncate|alter|create|drop|grant|nextval|setval|pg_advisory\w*|for\s+update|for\s+share)\b/i
// Tables whose rows are personal, secret or per-request (requests carry emails
// and notes; visits carry visitor ids). Their reads are never kept.
const PRIVATE = /\b(users|sessions|design_requests|hits|vitals|bot_hits|beacon_queue|login_tokens|api_keys|comp_grants|subscriptions|lifetime_grants|pro_users|pro_tries|user_data|watches|rate_events|paddle_events|bachs_events|taste_subscribers|trend_sends|kit_downloads|admin_\w+)\b/i

/** Whether a query's answer may be kept and served when Neon is down. */
export function isKeepable(text: string): boolean {
  return READ.test(text) && !WRITE.test(text) && !PRIVATE.test(text)
}

async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join('')
}

/** The R2 key for one query and its parameters. */
export async function fallbackKey(text: string, params: unknown[]): Promise<string> {
  return PREFIX + (await sha256(JSON.stringify([text.replace(/\s+/g, ' ').trim(), params], (_k, v) => (typeof v === 'bigint' ? v.toString() : v))))
}

// Dates come back from Neon as Date objects; JSON would turn them into strings
// and break callers that call .getTime() on them. Tag them on the way out.
export function encodeRows(rows: unknown): string {
  return JSON.stringify({ rows }, function (this: Record<string, unknown>, key, value) {
    const raw = this[key]
    if (raw instanceof Date) return { $date: raw.toISOString() }
    if (typeof raw === 'bigint') return raw.toString()
    return value
  })
}

export function decodeRows(text: string): unknown {
  return JSON.parse(text, (_k, v) => (v && typeof v === 'object' && typeof v.$date === 'string' && Object.keys(v).length === 1 ? new Date(v.$date) : v)).rows
}

const lastSaved = new Map<string, number>()

async function bucketAndWait(): Promise<{ scope?: FallbackScope; bucket?: FallbackBucket; waitUntil?: (p: Promise<unknown>) => void }> {
  const scope = currentScope()
  if (scope?.bucket) return { scope, bucket: scope.bucket, waitUntil: scope.waitUntil }
  // Inside Next without the Worker's scope (e.g. `next dev` through wrangler):
  // the bindings are still reachable through OpenNext's own context.
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const cf = getCloudflareContext()
    const bucket = (cf.env as unknown as { FALLBACK?: FallbackBucket }).FALLBACK
    return { scope, bucket, waitUntil: p => cf.ctx.waitUntil(p) }
  } catch {
    return { scope }
  }
}

/**
 * Run a read through `run`. On success, keep its rows (throttled, after the
 * answer). On failure, answer from the kept rows if there are any; otherwise
 * rethrow the original error.
 */
export async function withFallback<T>(text: string, params: unknown[], run: () => Promise<T>, now = Date.now): Promise<T> {
  if (!isKeepable(text)) return run()
  let result: T
  try {
    result = await run()
  } catch (err) {
    const { scope, bucket } = await bucketAndWait()
    if (!bucket) throw err
    try {
      const obj = await bucket.get(await fallbackKey(text, params))
      if (!obj) throw err
      const rows = decodeRows(await obj.text()) as T
      if (scope) scope.usedFallback = true
      console.warn('[db-fallback] answered from R2:', String((err as Error)?.message ?? err).slice(0, 160))
      return rows
    } catch {
      throw err
    }
  }
  try {
    const { bucket, waitUntil } = await bucketAndWait()
    if (bucket) {
      const key = await fallbackKey(text, params)
      const t = now()
      const prev = lastSaved.get(key)
      if (prev === undefined || t - prev >= SAVE_EVERY_MS) {
        lastSaved.set(key, t)
        if (lastSaved.size > 2000) lastSaved.clear()
        const save = bucket.put(key, encodeRows(result), { httpMetadata: { contentType: 'application/json' } }).catch(() => lastSaved.delete(key))
        if (waitUntil) waitUntil(save)
        else await save
      }
    }
  } catch { /* keeping a copy must never fail the read */ }
  return result
}

/** Test hook. */
export function _resetSaved() { lastSaved.clear() }
