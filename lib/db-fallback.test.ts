import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { neonConfig } from '@neondatabase/serverless'
import { decodeRows, encodeRows, fallbackKey, isKeepable, withFallback, _resetSaved, type FallbackBucket, type FallbackScope } from './db-fallback'
import { fallbackScope } from './db-fallback-scope'
import { getSql } from './db'

function memoryBucket() {
  const m = new Map<string, string>()
  const bucket: FallbackBucket = {
    async get(k) { const v = m.get(k); return v == null ? null : { text: async () => v } },
    async put(k, v) { m.set(k, v) },
  }
  return { m, bucket }
}

function scope(bucket: FallbackBucket): FallbackScope {
  return { bucket, usedFallback: false }
}

describe('isKeepable', () => {
  test('public reads are kept', () => {
    expect(isKeepable('SELECT id, name FROM design_sources WHERE id = $1')).toBe(true)
    expect(isKeepable('  with x as (select 1) select * from x')).toBe(true)
  })
  test('writes are never kept', () => {
    expect(isKeepable('INSERT INTO hits (kind) VALUES ($1)')).toBe(false)
    expect(isKeepable('SELECT count(*)::int AS taken FROM lifetime_grants WHERE refunded_at IS NULL')).toBe(false)
    expect(isKeepable('WITH d AS (DELETE FROM x RETURNING *) SELECT * FROM d')).toBe(false)
    expect(isKeepable('SELECT * FROM design_sources FOR UPDATE')).toBe(false)
  })
  test('anything touching accounts, keys, payments or rate limits is never kept', () => {
    for (const t of ['users', 'sessions', 'design_requests', 'hits', 'vitals', 'login_tokens', 'api_keys', 'comp_grants', 'pro_users', 'rate_events', 'user_data', 'subscriptions'])
      expect(isKeepable(`SELECT * FROM ${t} WHERE id = $1`)).toBe(false)
  })
})

describe('row encoding', () => {
  test('dates survive the round trip as Date objects', () => {
    const at = new Date('2026-12-26T10:00:00Z')
    const back = decodeRows(encodeRows([{ id: 1, at, name: 'x', nested: { when: at } }])) as any[]
    expect(back[0].at).toBeInstanceOf(Date)
    expect(back[0].at.getTime()).toBe(at.getTime())
    expect(back[0].nested.when).toBeInstanceOf(Date)
    expect(back[0].name).toBe('x')
  })
})

describe('withFallback', () => {
  beforeEach(() => _resetSaved())

  test('a good read is kept, and a failed one is answered from it', async () => {
    const { m, bucket } = memoryBucket()
    const s = scope(bucket)
    const rows = await fallbackScope.run(s, () => withFallback('SELECT * FROM design_sources WHERE id = $1', [7], async () => [{ id: 7 }]))
    expect(rows).toEqual([{ id: 7 }])
    expect(m.size).toBe(1)
    expect(s.usedFallback).toBe(false)

    const s2 = scope(bucket)
    const again = await fallbackScope.run(s2, () => withFallback<{ id: number }[]>('SELECT * FROM design_sources WHERE id = $1', [7], async () => { throw new Error('402 quota') }))
    expect(again).toEqual([{ id: 7 }])
    expect(s2.usedFallback).toBe(true)
  })

  test('different parameters never share an answer', async () => {
    const { bucket } = memoryBucket()
    await fallbackScope.run(scope(bucket), () => withFallback('SELECT * FROM design_sources WHERE id = $1', [7], async () => [{ id: 7 }]))
    await expect(fallbackScope.run(scope(bucket), () => withFallback('SELECT * FROM design_sources WHERE id = $1', [8], async () => { throw new Error('down') }))).rejects.toThrow('down')
  })

  test('with nothing kept, the original error surfaces', async () => {
    const { bucket } = memoryBucket()
    await expect(fallbackScope.run(scope(bucket), () => withFallback('SELECT 1', [], async () => { throw new Error('402 quota') }))).rejects.toThrow('402 quota')
  })

  test('private reads are neither kept nor answered', async () => {
    const { m, bucket } = memoryBucket()
    await fallbackScope.run(scope(bucket), () => withFallback('SELECT * FROM sessions WHERE token = $1', ['t'], async () => [{ user_id: 1 }]))
    expect(m.size).toBe(0)
  })

  test('the same query is saved at most once every half hour per isolate', async () => {
    const { bucket } = memoryBucket()
    let puts = 0
    const counting: FallbackBucket = { get: bucket.get, put: async (k, v) => { puts++; return bucket.put(k, v) } }
    let t = 1_000_000
    for (let i = 0; i < 3; i++) await fallbackScope.run(scope(counting), () => withFallback('SELECT 1', [], async () => [1], () => t))
    expect(puts).toBe(1)
    t += 31 * 60 * 1000
    await fallbackScope.run(scope(counting), () => withFallback('SELECT 1', [], async () => [1], () => t))
    expect(puts).toBe(2)
  })

  test('a failing bucket never fails the read', async () => {
    const broken: FallbackBucket = { get: async () => { throw new Error('r2') }, put: async () => { throw new Error('r2') } }
    expect(await fallbackScope.run(scope(broken), () => withFallback('SELECT 1', [], async () => [1]))).toEqual([1])
  })

  test('the key ignores whitespace but not the query', async () => {
    expect(await fallbackKey('SELECT  1\n', [])).toBe(await fallbackKey('SELECT 1', []))
    expect(await fallbackKey('SELECT 1', [])).not.toBe(await fallbackKey('SELECT 2', []))
  })
})

// The real driver, over a mocked HTTP endpoint: proves lib/db routes awaited
// queries through the fallback without breaking nesting.
describe('lib/db through the Neon driver', () => {
  const originalFetch = neonConfig.fetchFunction
  let mode: 'ok' | 'quota' = 'ok'
  let sent: any[] = []

  beforeEach(() => {
    _resetSaved()
    process.env.DATABASE_URL = 'postgresql://u:p@ep-test-123456.eu-central-1.aws.neon.tech/db'
    sent = []
    neonConfig.fetchFunction = async (_url: string, init: any) => {
      sent.push(JSON.parse(init.body))
      if (mode === 'quota') return new Response(JSON.stringify({ message: 'Your account or project has exceeded the quota.' }), { status: 402 })
      return new Response(JSON.stringify({
        command: 'SELECT', rowCount: 1,
        fields: [{ name: 'id', dataTypeID: 23 }, { name: 'at', dataTypeID: 1184 }],
        rows: [['7', '2026-12-26 10:00:00+00']],
      }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
  })
  afterEach(() => { neonConfig.fetchFunction = originalFetch })

  test('tagged and .query reads both fall back after a 402', async () => {
    const { bucket } = memoryBucket()
    const sql = getSql()
    mode = 'ok'
    const live = await fallbackScope.run(scope(bucket), async () => sql`SELECT id, at FROM design_sources WHERE id = ${7}`) as any[]
    expect(live[0].at).toBeInstanceOf(Date)
    await fallbackScope.run(scope(bucket), async () => sql.query('SELECT id FROM design_sources WHERE id = $1', [7]))

    mode = 'quota'
    const s = scope(bucket)
    const kept = await fallbackScope.run(s, async () => sql`SELECT id, at FROM design_sources WHERE id = ${7}`) as any[]
    expect(kept[0].id).toBe(7)
    expect(kept[0].at).toBeInstanceOf(Date)
    expect(s.usedFallback).toBe(true)
    const keptQuery = await fallbackScope.run(scope(bucket), async () => sql.query('SELECT id FROM design_sources WHERE id = $1', [7])) as any[]
    expect(keptQuery[0].id).toBe(7)
  })

  test('a nested fragment still composes into one query', async () => {
    const { bucket } = memoryBucket()
    const sql = getSql()
    mode = 'ok'
    const where = sql`WHERE id = ${7}`
    await fallbackScope.run(scope(bucket), async () => sql`SELECT id, at FROM design_sources ${where}`)
    expect(sent).toHaveLength(1)
    expect(sent[0].query).toBe('SELECT id, at FROM design_sources WHERE id = $1')
    expect(sent[0].params).toEqual(['7'])
  })

  test('writes still fail when Neon is down', async () => {
    const { bucket } = memoryBucket()
    mode = 'quota'
    await expect(fallbackScope.run(scope(bucket), async () => getSql()`INSERT INTO hits (kind) VALUES (${'view'})`)).rejects.toThrow()
  })
})
