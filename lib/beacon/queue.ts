// lib/beacon/queue.ts
//
// Visits and page-speed numbers wait in D1, then move to Neon in batches.
//
// Why: every visit used to insert straight into Neon, and each insert kept its
// compute awake for five minutes. Light traffic spread over the day kept it
// awake most of the time, and on 26 December 2026 the free plan's monthly
// compute ran out, which took the whole site down. Now the Worker writes each
// beacon to D1 (binding BOT_DB, table beacon_queue, schema
// d1/002-beacon-queue.sql), and flushQueue moves them into Neon's `hits` and
// `vitals` once a day (the Worker's cron) and whenever the admin opens
// analytics, so the numbers there are always current. Neon wakes once a day
// for visits instead of all day.
//
// Rows keep the moment they were recorded (`at`), so a late move changes
// nothing in the analytics.
import type { BotDb } from '@/lib/edge/bot-count'

export type BeaconTable = 'hits' | 'vitals'
export interface BeaconRow { table: BeaconTable; row: Record<string, unknown> }

// The columns each table takes from a beacon; ids come from Neon.
export const COLUMNS: Record<BeaconTable, readonly string[]> = {
  hits: ['at', 'kind', 'visitor', 'session', 'team', 'path', 'site', 'target', 'source', 'referrer', 'campaign', 'tag', 'medium', 'content', 'landing', 'device', 'browser', 'os', 'country'],
  vitals: ['at', 'metric', 'value', 'rating', 'path', 'device', 'country', 'visitor'],
}

/** The part of the Neon client this module needs. */
export interface InsertSql { query(text: string, params: unknown[]): PromiseLike<unknown> }

/** One INSERT per table, all rows at once, through json_populate_recordset. */
export async function insertRows(sql: InsertSql, rows: BeaconRow[]): Promise<void> {
  for (const q of insertQueries(rows)) await sql.query(q.text, q.params)
}

function insertQueries(rows: BeaconRow[]): { text: string; params: unknown[] }[] {
  const out: { text: string; params: unknown[] }[] = []
  for (const table of ['hits', 'vitals'] as const) {
    const these = rows.filter(r => r.table === table).map(r => pick(r.row, COLUMNS[table]))
    if (!these.length) continue
    const cols = COLUMNS[table].join(', ')
    out.push({ text: `INSERT INTO ${table} (${cols}) SELECT ${cols} FROM json_populate_recordset(null::${table}, $1::json)`, params: [JSON.stringify(these)] })
  }
  return out
}

function pick(row: Record<string, unknown>, cols: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const c of cols) if (row[c] !== undefined) out[c] = row[c]
  return out
}

/** Queue beacons in D1. Never throws: a lost count is fine. */
export async function enqueue(db: BotDb, rows: BeaconRow[]): Promise<void> {
  if (!rows.length) return
  try {
    const values = rows.map(() => '(?, ?)').join(', ')
    await db.prepare(`INSERT INTO beacon_queue (tbl, row) VALUES ${values}`)
      .bind(...rows.flatMap(r => [r.table, JSON.stringify(r.row)]))
      .run()
  } catch (err) {
    // A lost count is fine, but a queue that silently loses every visit
    // (a missing table, a full database) should show up in the logs.
    console.error('[beacon-queue] enqueue failed', err)
  }
}

export const FLUSH_BATCH = 200
const MAX_ROUNDS = 25

/**
 * Move queued beacons into Neon, oldest first, a batch at a time.
 *
 * Each batch is claimed first: one D1 statement deletes it and returns it, so
 * two moves running at once (the cron and an open admin tab, or the admin's
 * two analytics requests) never get the same rows, and no row is inserted
 * twice. Both tables then go into Neon in one transaction: all or nothing.
 * If Neon refuses, the batch goes back into the queue, keeping each row's
 * own time, and the error is rethrown. Returns how many rows moved.
 */
export async function flushQueue(db: BotDb, sql: TransactionSql, batch = FLUSH_BATCH): Promise<number> {
  let moved = 0
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const { results } = await db.prepare(
      'DELETE FROM beacon_queue WHERE id IN (SELECT id FROM beacon_queue ORDER BY id LIMIT ?) RETURNING id, tbl, row',
    ).bind(batch).all<{ id: number; tbl: string; row: string }>()
    if (!results.length) break
    results.sort((a, b) => a.id - b.id)
    const rows: BeaconRow[] = []
    for (const r of results) {
      if (r.tbl !== 'hits' && r.tbl !== 'vitals') continue
      try { rows.push({ table: r.tbl, row: JSON.parse(r.row) }) } catch { /* a corrupt row is dropped */ }
    }
    try {
      await insertRowsAtomically(sql, rows)
    } catch (err) {
      await enqueue(db, rows)
      throw err
    }
    moved += rows.length
    if (results.length < batch) break
  }
  return moved
}

/** The Neon client's transaction, as flushQueue uses it. */
export interface TransactionSql extends InsertSql {
  // The queries are the client's own lazy query objects, built by query().
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transaction(queries: any[]): PromiseLike<unknown>
}

/** insertRows, but both tables commit together or not at all. */
export async function insertRowsAtomically(sql: TransactionSql, rows: BeaconRow[]): Promise<void> {
  const queries = insertQueries(rows).map(q => sql.query(q.text, q.params))
  if (queries.length) await sql.transaction(queries)
}

/** The BOT_DB binding when running inside the Worker, otherwise null. */
export async function queueDb(): Promise<BotDb | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    return (getCloudflareContext().env as unknown as { BOT_DB?: BotDb }).BOT_DB ?? null
  } catch {
    return null
  }
}
