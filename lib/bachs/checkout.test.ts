import { describe, expect, test } from 'bun:test'
import { handleCheckout, type CheckoutDeps } from './checkout'

const ORIGIN = 'https://hitmanslibrary.xyz'
const req = (body: unknown, origin: string | null = ORIGIN) => new Request(`${ORIGIN}/api/checkout`, {
  method: 'POST', body: JSON.stringify(body),
  headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) },
})
function deps(over: Partial<CheckoutDeps> = {}) {
  const created: { productId: string; userId: string; email: string; plan?: string }[] = []
  const d: CheckoutDeps = {
    user: async () => ({ id: 'u1', email: 'ada@example.com', name: 'Ada', cookies: [] }),
    isPro: async () => false,
    liveSubscription: async () => false,
    hasLifetime: async () => false,
    seatsLeft: async () => 37,
    allowed: async () => true,
    products: () => ({ month: 'prod_m', year: 'prod_y', lifetime: 'prod_l' }),
    createCheckout: async (productId, u, plan) => { created.push({ productId, userId: u.id, email: u.email, ...(plan === 'lifetime' ? { plan } : {}) }); return 'https://checkout.bachs.io/c/abc' },
    ...over,
  }
  return { d, created }
}

describe('handleCheckout', () => {
  test('cross-site → 403', async () => expect((await handleCheckout(req({ interval: 'year' }, 'https://evil.example'), deps().d)).status).toBe(403))
  test('signed out → 401', async () => expect((await handleCheckout(req({ interval: 'year' }), deps({ user: async () => null }).d)).status).toBe(401))
  test('rate limited → 429', async () => expect((await handleCheckout(req({ interval: 'year' }), deps({ allowed: async () => false }).d)).status).toBe(429))
  test('unknown interval → 400', async () => expect((await handleCheckout(req({ interval: 'week' }), deps().d)).status).toBe(400))
  test('already Pro → 409, no checkout', async () => {
    const { d, created } = deps({ isPro: async () => true })
    expect((await handleCheckout(req({ interval: 'year' }), d)).status).toBe(409); expect(created).toEqual([])
  })
  test('a past-due subscription → 409 manage-billing, no second subscription', async () => {
    const { d, created } = deps({ liveSubscription: async () => true })
    const r = await handleCheckout(req({ interval: 'year' }), d)
    expect(r.status).toBe(409); expect(await r.json()).toEqual({ error: 'manage-billing' }); expect(created).toEqual([])
  })
  test('products not configured → 503, nothing created', async () => {
    const { d, created } = deps({ products: () => null })
    expect((await handleCheckout(req({ interval: 'month' }), d)).status).toBe(503); expect(created).toEqual([])
  })
  test('success: a server-made checkout for this user and product', async () => {
    const { d, created } = deps()
    const r = await handleCheckout(req({ interval: 'year' }), d)
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('private, no-store')
    expect(await r.json()).toEqual({ checkoutUrl: 'https://checkout.bachs.io/c/abc' })
    expect(created).toEqual([{ productId: 'prod_y', userId: 'u1', email: 'ada@example.com' }])
  })
  test('a checkout URL off Bachs is never handed to the browser', async () => {
    const r = await handleCheckout(req({ interval: 'month' }), deps({ createCheckout: async () => 'https://evil.example/pay' }).d)
    expect(r.status).toBe(502)
  })
})

describe('handleCheckout: founding lifetime', () => {
  test('a lifetime checkout for this user, with the lifetime product', async () => {
    const { d, created } = deps()
    const r = await handleCheckout(req({ interval: 'lifetime' }), d)
    expect(r.status).toBe(200)
    expect(created).toEqual([{ productId: 'prod_l', userId: 'u1', email: 'ada@example.com', plan: 'lifetime' }])
  })
  test('sold out → 409 sold-out, nothing created', async () => {
    const { d, created } = deps({ seatsLeft: async () => 0 })
    const r = await handleCheckout(req({ interval: 'lifetime' }), d)
    expect(r.status).toBe(409); expect(await r.json()).toEqual({ error: 'sold-out' }); expect(created).toEqual([])
  })
  test('already lifetime → 409 already-lifetime, seats never read', async () => {
    let read = false
    const { d, created } = deps({ hasLifetime: async () => true, seatsLeft: async () => { read = true; return 10 } })
    const r = await handleCheckout(req({ interval: 'lifetime' }), d)
    expect(r.status).toBe(409); expect(await r.json()).toEqual({ error: 'already-lifetime' }); expect(created).toEqual([]); expect(read).toBe(false)
  })
  test('a subscriber may still buy lifetime (the card then says to cancel)', async () => {
    const { d, created } = deps({ isPro: async () => true, liveSubscription: async () => true })
    expect((await handleCheckout(req({ interval: 'lifetime' }), d)).status).toBe(200)
    expect(created).toHaveLength(1)
  })
  test('a lifetime member is Pro, so monthly and yearly are refused', async () => {
    const { d, created } = deps({ isPro: async () => true, hasLifetime: async () => true })
    expect((await handleCheckout(req({ interval: 'year' }), d)).status).toBe(409); expect(created).toEqual([])
  })
  test('lifetime product not configured → 503, subscriptions still work', async () => {
    const { d, created } = deps({ products: () => ({ month: 'prod_m', year: 'prod_y', lifetime: null }) })
    expect((await handleCheckout(req({ interval: 'lifetime' }), d)).status).toBe(503)
    expect((await handleCheckout(req({ interval: 'month' }), d)).status).toBe(200)
    expect(created.map(c => c.productId)).toEqual(['prod_m'])
  })
})
