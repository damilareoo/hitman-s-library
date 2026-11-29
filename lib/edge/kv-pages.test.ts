import { describe, expect, test } from 'bun:test'
import { kvEligible, kvKey, kvRead, kvWrite, type KV } from './kv-pages'

function fakeKV(opts: { failPut?: boolean } = {}) {
  const map = new Map<string, string>()
  const kv: KV & { map: typeof map } = {
    map,
    async get(k) { return map.get(k) ?? null },
    async put(k, v) { if (opts.failPut) throw new Error('KV put() limit exceeded for the day.'); map.set(k, v) },
  }
  return kv
}

const html = (body = '<h1>hi</h1>', headers: Record<string, string> = {}) =>
  new Response(body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', ...headers } })

describe('kv pages', () => {
  test('a written page reads back with its headers and age', async () => {
    const kv = fakeKV()
    await kvWrite(kv, 'k', html('<p>page</p>', { 'x-nextjs-cache': 'HIT', vary: 'rsc' }), 1000)
    const got = await kvRead(kv, 'k')
    expect(got?.at).toBe(1000)
    expect(await got!.res.text()).toBe('<p>page</p>')
    expect(got!.res.headers.get('content-type')).toContain('text/html')
    expect(got!.res.headers.get('x-nextjs-cache')).toBe('HIT')
    expect(got!.res.headers.has('vary')).toBe(false)
  })

  test('skips what should not be shared', async () => {
    const kv = fakeKV()
    await kvWrite(kv, 'a', html('x', { 'set-cookie': 'a=1' }))
    await kvWrite(kv, 'b', new Response('x', { status: 404, headers: { 'content-type': 'text/html' } }))
    await kvWrite(kv, 'c', new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/png' } }))
    expect(kv.map.size).toBe(0)
  })

  test('a failed write or a missing store never throws', async () => {
    await kvWrite(fakeKV({ failPut: true }), 'k', html())
    await kvWrite(undefined, 'k', html())
    expect(await kvRead(undefined, 'k')).toBeNull()
    const kv = fakeKV(); kv.map.set('bad', '{not json')
    expect(await kvRead(kv, 'bad')).toBeNull()
  })

  test('only whole pages use it', () => {
    expect(kvEligible('page', new URL('https://hitmanslibrary.xyz/'))).toBe(true)
    expect(kvEligible('page', new URL('https://hitmanslibrary.xyz/?_rsc=abc'))).toBe(false)
    expect(kvEligible('api', new URL('https://hitmanslibrary.xyz/api/design/list'))).toBe(false)
  })

  test('long keys are shortened, stably and distinctly', () => {
    const a = 'https://hitmanslibrary.xyz/site/x?' + 'q='.padEnd(600, 'a')
    const b = a.slice(0, -1) + 'b'
    expect(kvKey(a).length).toBeLessThanOrEqual(512)
    expect(kvKey(a)).toBe(kvKey(a))
    expect(kvKey(a)).not.toBe(kvKey(b))
    expect(kvKey('https://hitmanslibrary.xyz/')).toBe('https://hitmanslibrary.xyz/')
  })
})
