import { describe, expect, test } from 'bun:test'
import { handleProSearch, searchSubject, type SearchDeps } from './handle'

const INDEX = [{ id: 1, colors: ['#ffffff', '#ff5526'], fonts: ['Inter'], contrast: 3 }, { id: 2, colors: ['#ffffff', '#000000'], fonts: ['Inter'], contrast: 21 }]
const deps = (over: Partial<SearchDeps> = {}): SearchDeps => ({
  user: async () => ({ id: 'u', cookies: [] }), access: async () => 'pro', index: async () => INDEX, ...over,
})
const req = (qs: string) => new Request('https://hitmanslibrary.xyz/api/search/pro?' + qs)

describe('handleProSearch', () => {
  test('signed out → 401', async () => expect((await handleProSearch(req('font=inter'), deps({ user: async () => null }))).status).toBe(401))
  test('try spent elsewhere → 402 with how many matched', async () => {
    const r = await handleProSearch(req('contrast=AA'), deps({ access: async () => 'locked' }))
    expect(r.status).toBe(402)
    expect(await r.json()).toEqual({ error: 'pro', total: 1 })
  })
  test('an empty query → 400, and spends nothing', async () => {
    let spent = false
    expect((await handleProSearch(req(''), deps({ access: async () => { spent = true; return 'try' } }))).status).toBe(400)
    expect(spent).toBe(false)
  })
  test('Pro → ranked ids, never cached', async () => {
    const r = await handleProSearch(req('contrast=AA'), deps())
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('private, no-store')
    expect(await r.json()).toEqual({ ids: [2], total: 1 })
  })
  test('the free try → the same results, marked', async () => {
    const r = await handleProSearch(req('contrast=AA'), deps({ access: async () => 'try' }))
    expect(await r.json()).toEqual({ ids: [2], total: 1, trial: true })
  })
  test('parameter order does not change the subject', () => {
    expect(searchSubject(new URLSearchParams('font=inter&contrast=AA'))).toBe(searchSubject(new URLSearchParams('contrast=AA&font=inter')))
  })
})
