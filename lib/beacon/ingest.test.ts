import { describe, expect, mock, test } from 'bun:test'

const calls: { text: string; params: unknown[] }[] = []
const sql: any = (strings: TemplateStringsArray, ...values: unknown[]) => {
  calls.push({ text: strings.join('?'), params: values })
  return Promise.resolve([])
}
sql.query = (text: string, params: unknown[]) => {
  calls.push({ text, params })
  return Promise.resolve([])
}
mock.module('@/lib/db', () => ({ getSql: () => sql }))

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ingest, vitalsOf } = require('./ingest') as typeof import('./ingest')

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://hitmanslibrary.xyz/api/a', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'user-agent': UA, origin: 'https://hitmanslibrary.xyz', 'cf-ipcountry': 'NG', ...headers },
  })

describe('vitalsOf', () => {
  test('reads a batch and drops what we do not keep', () => {
    const rows = vitalsOf({ k: 'vitals', p: '/', ms: [
      { m: 'LCP', val: 1200, r: 'good' },
      { m: 'BOGUS', val: 1 },
      { m: 'CLS', val: -1 },
      { m: 'INP', val: 90, r: 'weird', p: '/about' },
    ] })
    expect(rows).toEqual([
      { metric: 'LCP', value: 1200, rating: 'good', path: '/' },
      { metric: 'INP', value: 90, rating: null, path: '/about' },
    ])
  })
  test('still reads the single-metric beacon older pages send', () => {
    expect(vitalsOf({ k: 'vital', m: 'TTFB', val: 300, r: 'good', p: '/x' })).toHaveLength(1)
  })
  test('caps a batch at 20', () => {
    const ms = Array.from({ length: 50 }, () => ({ m: 'FCP', val: 1 }))
    expect(vitalsOf({ k: 'vitals', ms })).toHaveLength(20)
  })
})

describe('ingest', () => {
  test('stores a batch of speed numbers in one insert', async () => {
    calls.length = 0
    const res = await ingest(post({ k: 'vitals', v: 'abc', p: '/', ms: [{ m: 'LCP', val: 1, r: 'good' }, { m: 'FCP', val: 2 }] }))
    expect(res.status).toBe(204)
    expect(calls).toHaveLength(1)
    expect(calls[0].text).toContain('INSERT INTO vitals')
    const rows = JSON.parse(calls[0].params[0] as string)
    expect(rows.map((r: any) => [r.metric, r.value, r.rating ?? null, r.path, r.device, r.country, r.visitor])).toEqual([
      ['LCP', 1, 'good', '/', 'Desktop', 'NG', 'abc'],
      ['FCP', 2, null, '/', 'Desktop', 'NG', 'abc'],
    ])
    expect(typeof rows[0].at).toBe('string')
  })
  test('stores a page view', async () => {
    calls.length = 0
    await ingest(post({ k: 'view', v: 'abc', s: 'sess', p: '/', l: true, src: 'X', md: 'Social' }))
    expect(calls).toHaveLength(1)
    expect(calls[0].text).toContain('INSERT INTO hits')
    const [row] = JSON.parse(calls[0].params[0] as string)
    expect(row.tag).toBe('x')
    expect(row.medium).toBe('social')
  })
  test('ignores bots, other sites and junk', async () => {
    calls.length = 0
    await ingest(post({ k: 'view', v: 'a', s: 'b' }, { 'user-agent': 'Googlebot/2.1' }))
    await ingest(post({ k: 'view', v: 'a', s: 'b' }, { origin: 'https://evil.example' }))
    await ingest(new Request('https://hitmanslibrary.xyz/api/a', { method: 'POST', body: '{nope', headers: { 'user-agent': UA } }))
    await ingest(post({ k: 'vitals', v: 'a', ms: [] }))
    expect(calls).toHaveLength(0)
  })
  test('only takes POST', async () => {
    expect((await ingest(new Request('https://hitmanslibrary.xyz/api/a'))).status).toBe(405)
  })
})
