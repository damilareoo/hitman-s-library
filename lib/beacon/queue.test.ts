import { beforeEach, describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BotDb } from '@/lib/edge/bot-count'
import { COLUMNS, enqueue, flushQueue, insertRows, type BeaconRow, type InsertSql, type TransactionSql } from './queue'
import { ingest } from './ingest'

// D1's prepare/bind/run/all over a real SQLite database.
function d1(db: Database): BotDb {
  return {
    prepare(sql: string) {
      return {
        bind(...values: unknown[]) {
          return {
            async run() { return db.prepare(sql).run(...(values as any[])) },
            async all<T>() { return { results: db.prepare(sql).all(...(values as any[])) as T[] } },
          }
        },
      }
    },
  }
}

function freshQueue() {
  const db = new Database(':memory:')
  db.exec(readFileSync(join(import.meta.dir, '../../d1/002-beacon-queue.sql'), 'utf8'))
  return { db, binding: d1(db) }
}

// Neon's client as flushQueue sees it: query() builds a lazy query, and
// transaction() runs a list of them all-or-nothing.
function recordingSql(fail: false | 'all' | 'vitals' = false) {
  const calls: { text: string; rows: any[] }[] = []
  const transactions: number[] = []
  const sql: InsertSql & TransactionSql = {
    query(text, params) {
      const q = { text, rows: JSON.parse(params[0] as string) }
      return { then: (res: any, rej: any) => (fail === 'all' ? Promise.reject(new Error('402 quota')) : (calls.push(q), Promise.resolve([]))).then(res, rej), q } as any
    },
    async transaction(queries) {
      const qs = queries.map((x: any) => x.q)
      if (fail === 'all' || (fail === 'vitals' && qs.some((q: any) => q.text.includes('INTO vitals')))) throw new Error('402 quota')
      calls.push(...qs)
      transactions.push(qs.length)
      return []
    },
  }
  return { sql, calls, transactions }
}

const hit = (n: number): BeaconRow => ({ table: 'hits', row: { at: `2026-12-27T10:00:0${n}.000Z`, kind: 'view', visitor: 'v' + n, session: 's', landing: false } })
const vital = (n: number): BeaconRow => ({ table: 'vitals', row: { at: '2026-12-27T10:00:00.000Z', metric: 'LCP', value: 1000 + n, visitor: 'v' } })

describe('insertRows', () => {
  test('one INSERT per table, every row in one JSON parameter, ids left to Neon', async () => {
    const { sql, calls } = recordingSql()
    await insertRows(sql, [hit(1), vital(1), hit(2)])
    expect(calls).toHaveLength(2)
    expect(calls[0].text).toContain('INSERT INTO hits (at, kind,')
    expect(calls[0].text).toContain('json_populate_recordset(null::hits, $1::json)')
    expect(calls[0].text).not.toContain(' id')
    expect(calls[0].rows.map(r => r.visitor)).toEqual(['v1', 'v2'])
    expect(calls[1].rows[0].value).toBe(1001)
  })
  test('unknown keys never reach the INSERT', async () => {
    const { sql, calls } = recordingSql()
    await insertRows(sql, [{ table: 'hits', row: { ...hit(1).row, id: 99, evil: 'x' } }])
    expect(Object.keys(calls[0].rows[0]).every(k => COLUMNS.hits.includes(k))).toBe(true)
  })
})

describe('queue', () => {
  let q: ReturnType<typeof freshQueue>
  beforeEach(() => { q = freshQueue() })

  test('queued rows move to Neon in order and leave D1', async () => {
    await enqueue(q.binding, [hit(1), vital(1)])
    await enqueue(q.binding, [hit(2)])
    const { sql, calls } = recordingSql()
    expect(await flushQueue(q.binding, sql)).toBe(3)
    expect(calls.find(c => c.text.includes('INTO hits'))!.rows.map(r => r.visitor)).toEqual(['v1', 'v2'])
    expect(q.db.prepare('SELECT count(*) n FROM beacon_queue').get()).toEqual({ n: 0 })
  })

  test('when Neon refuses, every row goes back into the queue, time intact', async () => {
    await enqueue(q.binding, [hit(1), hit(2)])
    await expect(flushQueue(q.binding, recordingSql('all').sql)).rejects.toThrow('402')
    const left = q.db.prepare('SELECT row FROM beacon_queue ORDER BY id').all() as { row: string }[]
    expect(left.map(r => JSON.parse(r.row).at)).toEqual(['2026-12-27T10:00:01.000Z', '2026-12-27T10:00:02.000Z'])
  })

  test('hits and vitals commit together: a half-failed move inserts nothing, so a retry duplicates nothing', async () => {
    await enqueue(q.binding, [hit(1), vital(1)])
    const broken = recordingSql('vitals')
    await expect(flushQueue(q.binding, broken.sql)).rejects.toThrow('402')
    expect(broken.calls).toHaveLength(0)
    const ok = recordingSql()
    expect(await flushQueue(q.binding, ok.sql)).toBe(2)
    expect(ok.transactions).toEqual([2])
    expect(ok.calls.flatMap(c => c.rows)).toHaveLength(2)
  })

  test('two moves at once never insert the same row', async () => {
    await enqueue(q.binding, Array.from({ length: 9 }, (_, i) => hit(i)))
    const a = recordingSql()
    const b = recordingSql()
    const [na, nb] = await Promise.all([flushQueue(q.binding, a.sql, 2), flushQueue(q.binding, b.sql, 2)])
    expect(na + nb).toBe(9)
    const visitors = [...a.calls, ...b.calls].flatMap(c => c.rows.map(r => r.visitor))
    expect(new Set(visitors).size).toBe(9)
    expect(visitors).toHaveLength(9)
  })

  test('large queues move in batches', async () => {
    await enqueue(q.binding, Array.from({ length: 7 }, (_, i) => hit(i)))
    const { sql, calls } = recordingSql()
    expect(await flushQueue(q.binding, sql, 3)).toBe(7)
    expect(calls.map(c => c.rows.length)).toEqual([3, 3, 1])
  })

  test('the stored row keeps the moment it was recorded', async () => {
    await enqueue(q.binding, [hit(4)])
    const { sql, calls } = recordingSql()
    await flushQueue(q.binding, sql)
    expect(calls[0].rows[0].at).toBe('2026-12-27T10:00:04.000Z')
  })
})

describe('ingest into the queue', () => {
  const req = (body: unknown) => new Request('https://hitmanslibrary.xyz/api/a', {
    method: 'POST',
    headers: { origin: 'https://hitmanslibrary.xyz', 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15', 'cf-ipcountry': 'NG' },
    body: JSON.stringify(body),
  })

  test('a page view becomes one hits row, stamped with its time', async () => {
    const got: BeaconRow[] = []
    const now = new Date('2026-12-27T12:00:00Z')
    const res = await ingest(req({ k: 'view', v: 'vis', s: 'ses', p: '/about', l: true, r: 'https://x.com/' }), async rows => { got.push(...rows) }, now)
    expect(res.status).toBe(204)
    expect(got).toHaveLength(1)
    expect(got[0].table).toBe('hits')
    expect(got[0].row).toMatchObject({ at: '2026-12-27T12:00:00.000Z', kind: 'view', visitor: 'vis', session: 'ses', path: '/about', landing: true, country: 'NG', referrer: 'x.com' })
  })

  test('a vitals batch becomes vitals rows, never hits', async () => {
    const got: BeaconRow[] = []
    await ingest(req({ k: 'vitals', v: 'vis', p: '/', ms: [{ m: 'LCP', val: 1200, r: 'good' }, { m: 'CLS', val: 0.01 }] }), async rows => { got.push(...rows) })
    expect(got.map(r => r.table)).toEqual(['vitals', 'vitals'])
    expect(got[0].row).toMatchObject({ metric: 'LCP', value: 1200, rating: 'good', path: '/', visitor: 'vis', country: 'NG' })
  })

  test('a failing sink still answers 204', async () => {
    const res = await ingest(req({ k: 'view', v: 'vis', s: 'ses' }), async () => { throw new Error('d1 down') })
    expect(res.status).toBe(204)
  })
})
