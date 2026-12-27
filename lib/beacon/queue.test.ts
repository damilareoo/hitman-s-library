import { beforeEach, describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BotDb } from '@/lib/edge/bot-count'
import { COLUMNS, enqueue, flushQueue, insertRows, type BeaconRow, type InsertSql } from './queue'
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

function recordingSql(fail = false) {
  const calls: { text: string; rows: any[] }[] = []
  const sql: InsertSql = {
    async query(text, params) {
      if (fail) throw new Error('402 quota')
      calls.push({ text, rows: JSON.parse(params[0] as string) })
      return []
    },
  }
  return { sql, calls }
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

  test('when Neon refuses, nothing leaves D1', async () => {
    await enqueue(q.binding, [hit(1), hit(2)])
    await expect(flushQueue(q.binding, recordingSql(true).sql)).rejects.toThrow('402')
    expect(q.db.prepare('SELECT count(*) n FROM beacon_queue').get()).toEqual({ n: 2 })
  })

  test('large queues move in batches', async () => {
    await enqueue(q.binding, Array.from({ length: 7 }, (_, i) => hit(i)))
    const { sql, calls } = recordingSql()
    expect(await flushQueue(q.binding, sql, 3)).toBe(7)
    expect(calls).toHaveLength(3)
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
