import { expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { readFileSync } from 'fs'
import { d1BotRows, dayBefore, mergeBotRows } from './bot-hits'
import { countBot, type BotDb } from '@/lib/edge/bot-count'

/** D1's prepare/bind/run/all over a local SQLite, with the real schema. */
function fakeD1(): BotDb & { raw: Database } {
  const raw = new Database(':memory:')
  raw.exec(readFileSync(new URL('../../d1/001-bot-hits.sql', import.meta.url), 'utf8'))
  return {
    raw,
    prepare: (sql: string) => ({
      bind: (...v: unknown[]) => ({
        run: async () => raw.query(sql).run(...(v as any[])),
        all: async <T,>() => ({ results: raw.query(sql).all(...(v as any[])) as T[] }),
      }),
    }),
  }
}

const GOOGLE = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const PERSON = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15'
const NOW = new Date('2026-12-23T12:00:00Z')

test('a crawler visit is counted once per day, bot and path; a person never', async () => {
  const db = fakeD1()
  await countBot(db, GOOGLE, '/pro', NOW)
  await countBot(db, GOOGLE, '/pro', NOW)
  await countBot(db, PERSON, '/pro', NOW)
  await countBot(undefined, GOOGLE, '/pro', NOW)
  expect(db.raw.query('SELECT day, path, n FROM bot_hits').all()).toEqual([{ day: '2026-12-23', path: '/pro', n: 2 }])
})

test('reads this range and the one before it', async () => {
  const db = fakeD1()
  await countBot(db, GOOGLE, '/', NOW)                                      // today
  await countBot(db, GOOGLE, '/', new Date('2026-12-14T12:00:00Z'))         // 9 days ago: previous week
  await countBot(db, GOOGLE, '/', new Date('2026-12-01T12:00:00Z'))         // too old for either
  const rows = await d1BotRows(7, db, NOW)
  expect(rows).toEqual([{ bot: 'Googlebot', family: 'Search', path: '/', now: 1, before: 1 }])
  expect(dayBefore(7, NOW)).toBe('2026-12-16')
})

test('no binding or a failed read gives no rows', async () => {
  expect(await d1BotRows(7, null)).toEqual([])
  const broken = { prepare: () => { throw new Error('down') } } as unknown as BotDb
  expect(await d1BotRows(7, broken)).toEqual([])
})

test('rows for the same bot and path are added together', () => {
  const rows = mergeBotRows(
    [{ bot: 'Googlebot', family: 'Search', path: '/', now: 2, before: 1 }],
    [{ bot: 'Googlebot', family: 'Search', path: '/', now: 3, before: 0 }, { bot: 'GPTBot', family: 'AI', path: '/', now: 1, before: 0 }],
  )
  expect(rows).toEqual([
    { bot: 'Googlebot', family: 'Search', path: '/', now: 5, before: 1 },
    { bot: 'GPTBot', family: 'AI', path: '/', now: 1, before: 0 },
  ])
})
