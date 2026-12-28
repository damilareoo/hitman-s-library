import { describe, expect, test } from 'bun:test'
import { handleBachsWebhook, lifetimePayment, type BachsDeps } from './webhook'
import type { GrantResult, LifetimePayment } from '@/lib/pro/lifetime'

const SECRET = 'whsec_test'
const NOW = 1_800_000_000
const UID = '0f8e6c2a-1b3d-4e5f-8a9b-0c1d2e3f4a5b'
const LIFE = 'prod_life'
async function sign(body: string, t = NOW) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`))
  return `t=${t},v1=${[...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('')}`
}
const meta = { user_id: UID, plan: 'lifetime', product_id: LIFE }
const completed = (over: Record<string, unknown> = {}) => ({
  checkout_id: 'chk_1', status: 'completed', payment_status: 'paid', amount: '59.00', currency: 'USD', reference: 'hl-lifetime',
  customer: { id: 'cust_1', email: 'a@b.c' }, charge: { id: 'ch_1', status: 'succeeded' }, subscription: null, metadata: meta, ...over,
})
const collected = (over: Record<string, unknown> = {}) => ({
  charge_id: 'ch_1', checkout_id: 'chk_1', reference: 'hl-lifetime', status: 'SUCCEEDED', amount: '59.00', currency: 'USD',
  product_cart: [{ product_id: LIFE, quantity: 1 }], customer: { id: 'cust_1', email: 'a@b.c' }, metadata: meta, ...over,
})
const body = (id: string, type: string, data: unknown) => JSON.stringify({ id, type, created_at: '2026-12-27T10:00:00Z', data })
const send = async (b: string, d: BachsDeps) => handleBachsWebhook(new Request('https://hitmanslibrary.xyz/api/bachs/webhook', { method: 'POST', body: b, headers: { 'x-bachs-signature-v2': await sign(b) } }), d)

/** An in-memory stand-in for lib/pro/lifetime.ts with the same dedupe rules. */
function store(productId: string | null = LIFE) {
  const events = new Set<string>()
  const grants = new Map<string, LifetimePayment & { refunded: boolean }>()
  const welcomed: { userId: string; lifetime?: boolean }[] = []
  const grant = async (eventId: string, p: LifetimePayment): Promise<GrantResult> => {
    if (events.has(eventId)) return 'duplicate'
    events.add(eventId)
    const g = grants.get(p.userId)
    if (g && g.checkoutId === p.checkoutId) { g.chargeId ??= p.chargeId; return 'duplicate' }
    if (g && !g.refunded) return 'unmatched'
    grants.set(p.userId, { ...p, refunded: false })
    return 'granted'
  }
  const revoke = async (eventId: string, chargeId: string) => {
    if (events.has(eventId)) return false
    events.add(eventId)
    for (const g of grants.values()) if (g.chargeId === chargeId && !g.refunded) { g.refunded = true; return true }
    return false
  }
  const d: BachsDeps = {
    secret: SECRET, now: () => NOW,
    apply: async () => { throw new Error('subscription path must not run') },
    welcome: async (userId, opts) => { welcomed.push({ userId, lifetime: opts?.lifetime }) },
    lifetime: { productId, grant, revoke },
  }
  return { d, grants, welcomed }
}

describe('lifetime payments', () => {
  test('checkout.completed then collection.succeeded: one grant, one welcome', async () => {
    const s = store()
    expect((await send(body('evt_a', 'checkout.completed', completed()), s.d)).status).toBe(200)
    expect((await send(body('evt_b', 'collection.succeeded', collected()), s.d)).status).toBe(200)
    expect(s.grants.size).toBe(1); expect(s.grants.get(UID)?.chargeId).toBe('ch_1')
    expect(s.welcomed).toEqual([{ userId: UID, lifetime: true }])
  })
  test('collection.succeeded first (no charge id yet), then checkout.completed fills it', async () => {
    const s = store()
    await send(body('evt_b', 'collection.succeeded', collected({ charge_id: null })), s.d)
    expect(s.grants.get(UID)?.chargeId).toBeNull()
    await send(body('evt_a', 'checkout.completed', completed()), s.d)
    expect(s.grants.get(UID)?.chargeId).toBe('ch_1'); expect(s.welcomed).toHaveLength(1)
  })
  test('the same event delivered twice applies once', async () => {
    const s = store(); const b = body('evt_a', 'checkout.completed', completed())
    await send(b, s.d); await send(b, s.d)
    expect(s.grants.size).toBe(1); expect(s.welcomed).toHaveLength(1)
  })
  test('refund.paid revokes the grant it refunds; a retry changes nothing', async () => {
    const s = store()
    await send(body('evt_a', 'checkout.completed', completed()), s.d)
    const r = body('evt_r', 'refund.paid', { refund_id: 'rfnd_1', charge_id: 'ch_1', status: 'success', refunded_amount: '59.00' })
    expect((await send(r, s.d)).status).toBe(200)
    expect(s.grants.get(UID)?.refunded).toBe(true)
    expect((await send(r, s.d)).status).toBe(200)
  })
  test('a refund of some other charge revokes nothing', async () => {
    const s = store()
    await send(body('evt_a', 'checkout.completed', completed()), s.d)
    await send(body('evt_r', 'refund.paid', { refund_id: 'rfnd_2', charge_id: 'ch_other', status: 'success' }), s.d)
    expect(s.grants.get(UID)?.refunded).toBe(false)
  })
  test('a payment for another product (a subscription) is ignored', async () => {
    const s = store()
    await send(body('evt_b', 'collection.succeeded', collected({ product_cart: [{ product_id: 'prod_month', quantity: 1 }] })), s.d)
    await send(body('evt_a', 'checkout.completed', completed({ subscription: { id: 'sub_1' }, metadata: { ...meta, product_id: 'prod_month' } })), s.d)
    expect(s.grants.size).toBe(0); expect(s.welcomed).toEqual([])
  })
  test('no user id (or not ours) → ignored', async () => {
    const s = store()
    await send(body('evt_a', 'checkout.completed', completed({ metadata: { product_id: LIFE } })), s.d)
    await send(body('evt_b', 'collection.succeeded', collected({ metadata: { user_id: 'not-a-uuid', product_id: LIFE } })), s.d)
    expect(s.grants.size).toBe(0)
  })
  test('unpaid or failed payments never grant', async () => {
    const s = store()
    await send(body('evt_a', 'checkout.completed', completed({ payment_status: 'unpaid' })), s.d)
    await send(body('evt_b', 'collection.succeeded', collected({ status: 'FAILED' })), s.d)
    expect(s.grants.size).toBe(0)
  })
  test('a bad signature is refused before anything is read', async () => {
    const s = store(); const b = body('evt_a', 'checkout.completed', completed())
    const r = await handleBachsWebhook(new Request('https://x/api/bachs/webhook', { method: 'POST', body: b, headers: { 'x-bachs-signature-v2': `t=${NOW},v1=00` } }), s.d)
    expect(r.status).toBe(400); expect(s.grants.size).toBe(0)
  })
  test('without a lifetime product configured, payment events are ignored', async () => {
    const s = store(null)
    expect((await send(body('evt_a', 'checkout.completed', completed()), s.d)).status).toBe(200)
    expect(s.grants.size).toBe(0)
  })
})

describe('lifetimePayment', () => {
  test('reads both event shapes', () => {
    expect(lifetimePayment('checkout.completed', completed(), LIFE)).toEqual({ userId: UID, checkoutId: 'chk_1', chargeId: 'ch_1', amount: '59.00', currency: 'USD' })
    expect(lifetimePayment('collection.succeeded', collected(), LIFE)).toEqual({ userId: UID, checkoutId: 'chk_1', chargeId: 'ch_1', amount: '59.00', currency: 'USD' })
  })
  test('needs a checkout id', () => expect(lifetimePayment('collection.succeeded', collected({ checkout_id: null }), LIFE)).toBeNull())
})
