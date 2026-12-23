import { expect, test } from 'bun:test'
import { analyticsBotRows, analyticsSql, mergeBotRows } from './bot-hits'
import { countBot } from '@/lib/edge/bot-count'

test('the query reads twice the range and splits it in two', () => {
  const q = analyticsSql(7)
  expect(q).toContain("INTERVAL '14' DAY")
  expect(q).toContain("INTERVAL '7' DAY")
  expect(q).toContain('FROM hitman_bot_hits')
  expect(q).toContain('sumIf(_sample_interval')
  expect(analyticsSql(9999)).toContain("INTERVAL '365' DAY")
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

test('no account or token: nothing is fetched', async () => {
  delete process.env.CF_ACCOUNT_ID
  let called = false
  const rows = await analyticsBotRows(7, (async () => { called = true; return new Response('{}') }) as any)
  expect(rows).toEqual([])
  expect(called).toBe(false)
})

test('reads Analytics Engine rows, and a failed answer gives none', async () => {
  process.env.CF_ACCOUNT_ID = 'acc'
  process.env.CF_ANALYTICS_TOKEN = 'tok'
  const ok = async () => new Response(JSON.stringify({ data: [{ bot: 'GPTBot', family: 'AI', path: '/pro', recent: '4', previous: '1' }] }))
  expect(await analyticsBotRows(7, ok as any)).toEqual([{ bot: 'GPTBot', family: 'AI', path: '/pro', now: 4, before: 1 }])
  const bad = async () => new Response('nope', { status: 403 })
  expect(await analyticsBotRows(7, bad as any)).toEqual([])
  delete process.env.CF_ACCOUNT_ID
  delete process.env.CF_ANALYTICS_TOKEN
})

test('a crawler visit writes one data point, a person none', () => {
  const points: any[] = []
  const ds = { writeDataPoint: (p: any) => points.push(p) }
  countBot(ds, 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', '/pro')
  countBot(ds, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15', '/pro')
  countBot(undefined, 'Googlebot/2.1', '/pro')
  expect(points.length).toBe(1)
  expect(points[0].blobs[2]).toBe('/pro')
  expect(points[0].doubles).toEqual([1])
})
