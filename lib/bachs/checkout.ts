// lib/bachs/checkout.ts
//
// POST /api/checkout. The server creates the Bachs checkout session, carrying
// the signed-in user's id in metadata, and the browser only opens it. So the
// payment can't be pointed at another account from the browser, and the
// product comes from our config, not the request.
//
// Three plans: monthly and yearly subscriptions, and founding lifetime (one
// payment). Lifetime is refused once LIFETIME_CAP members hold it, and for a
// member who already does. A member on a subscription may still buy
// lifetime; the Pro card then tells them to cancel the subscription.
import { NO_STORE, problem, sameOriginWrite } from '@/lib/auth/request'
import type { Plan } from '@/data/price-groups'
import { isBachsCheckoutUrl, type BachsProducts } from './config'

export interface CheckoutUser { id: string; email: string; name: string | null }

export interface CheckoutDeps {
  user: (req: Request) => Promise<(CheckoutUser & { cookies: string[] }) | null>
  isPro: (userId: string) => Promise<boolean>
  /** Any subscription still alive (incl. past due): manage it, don't buy a second. */
  liveSubscription: (userId: string) => Promise<boolean>
  /** An unrefunded lifetime grant. */
  hasLifetime: (userId: string) => Promise<boolean>
  /** Founding lifetime seats still open. */
  seatsLeft: () => Promise<number>
  allowed: (req: Request) => Promise<boolean>
  /** The product ids, or null when they aren't configured. */
  products: () => BachsProducts | null
  createCheckout: (productId: string, user: CheckoutUser, plan: Plan) => Promise<string>
}

const PLANS = new Set<unknown>(['month', 'year', 'lifetime'])

export async function handleCheckout(req: Request, deps: CheckoutDeps): Promise<Response> {
  const refused = sameOriginWrite(req, { json: true })
  if (refused) return refused
  if (!(await deps.allowed(req))) return problem(429, 'rate-limited')
  const me = await deps.user(req)
  if (!me) return problem(401, 'signed-out')
  const body = await req.json().catch(() => ({})) as { interval?: unknown }
  const plan = PLANS.has(body.interval) ? body.interval as Plan : null
  if (!plan) return problem(400, 'bad-interval', me.cookies)
  const products = deps.products()
  if (!products) return problem(503, 'checkout-unavailable', me.cookies)

  let productId: string
  if (plan === 'lifetime') {
    if (!products.lifetime) return problem(503, 'checkout-unavailable', me.cookies)
    if (await deps.hasLifetime(me.id)) return problem(409, 'already-lifetime', me.cookies)
    if ((await deps.seatsLeft()) <= 0) return problem(409, 'sold-out', me.cookies)
    productId = products.lifetime
  } else {
    if (await deps.isPro(me.id)) return problem(409, 'already-pro', me.cookies)
    if (await deps.liveSubscription(me.id)) return problem(409, 'manage-billing', me.cookies)
    productId = products[plan]
  }

  const checkoutUrl = await deps.createCheckout(productId, { id: me.id, email: me.email, name: me.name }, plan)
  if (!isBachsCheckoutUrl(checkoutUrl)) return problem(502, 'checkout-unavailable', me.cookies)
  const headers = new Headers({ 'content-type': 'application/json', ...NO_STORE })
  for (const c of me.cookies) headers.append('Set-Cookie', c)
  return new Response(JSON.stringify({ checkoutUrl }), { headers })
}
