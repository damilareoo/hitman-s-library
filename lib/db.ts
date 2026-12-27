// lib/db.ts
// Lazy Neon client. `neon(url)` throws when DATABASE_URL is unset, so calling
// it at module top-level crashes `next build` during page-data collection.
// This defers creation until the first actual query, so imports are safe.
import { neon, type NeonQueryFunction } from '@neondatabase/serverless'
import { withFallback } from '@/lib/db-fallback'

let cached: NeonQueryFunction<false, false> | null = null

function realSql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not configured')
  if (!cached) cached = neon(url)
  return cached
}

/** The text and parameters a query will send, or null when it cannot tell. */
function parameterized(queryData: any): { query: string; params: unknown[] } | null {
  if (queryData && typeof queryData.toParameterizedQuery === 'function') {
    const out = { query: '', params: [] as unknown[] }
    queryData.toParameterizedQuery(out)
    return out
  }
  if (queryData && typeof queryData.query === 'string') return { query: queryData.query, params: queryData.params ?? [] }
  return null
}

/**
 * Route one query through lib/db-fallback.ts when it is awaited. Only the
 * instance's `execute` changes, so the query still nests inside other
 * queries and still goes into sql.transaction([...]) untouched (a
 * transaction reads queryData and never calls execute).
 */
function guarded<Q>(q: Q): Q {
  const qp = q as any
  if (!qp || typeof qp.execute !== 'function') return q
  const execute = qp.execute
  qp.execute = (queryData: any, opts: any) => {
    const p = opts?.fullResults || opts?.arrayMode ? null : parameterized(queryData)
    if (!p) return execute(queryData, opts)
    return withFallback(p.query, p.params, () => execute(queryData, opts))
  }
  return q
}

export function getSql(): NeonQueryFunction<false, false> {
  const fn: any = (...args: any[]) => guarded((realSql() as any)(...args))
  return new Proxy(fn, {
    get(_t, prop) {
      const real = realSql() as any
      if (prop === 'query') return (...args: any[]) => guarded(real.query(...args))
      return real[prop]
    },
    apply(_t, _this, args) {
      return guarded((realSql() as any)(...args))
    },
  })
}
