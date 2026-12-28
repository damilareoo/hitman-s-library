// lib/bachs/config.ts
// Bachs settings. Everything lives in Worker secrets (never in the repo):
//   BACHS_API_KEY         sk_sandbox_… or sk_live_…; the key picks the API
//   BACHS_WEBHOOK_SECRET  the endpoint's whsec_… signing secret
//   BACHS_PRO_MONTHLY     product id for Pro, $3 a month
//   BACHS_PRO_YEARLY      product id for Pro, $29 a year
//   BACHS_PRO_LIFETIME    product id for founding lifetime Pro, $59 once
//                         (no billing cycle: a one-time product)
// Going live is a key swap: scripts/bachs-setup.mjs stores all five.

/** Sandbox and live are separate worlds; a key only works against its own. */
export function bachsApiBase(key: string): string {
  return key.startsWith('sk_live_') ? 'https://api.bachs.io' : 'https://sandbox-api.bachs.io'
}

export interface BachsProducts { month: string; year: string; lifetime: string | null }

/** The subscriptions need both ids. Lifetime is separate: without its id, only lifetime is unavailable. */
export function bachsProducts(env: Record<string, string | undefined> = process.env): BachsProducts | null {
  const month = env.BACHS_PRO_MONTHLY, year = env.BACHS_PRO_YEARLY, lifetime = env.BACHS_PRO_LIFETIME
  if (!month?.startsWith('prod_') || !year?.startsWith('prod_')) return null
  return { month, year, lifetime: lifetime?.startsWith('prod_') ? lifetime : null }
}

/** The lifetime product id alone (the webhook only needs this one). */
export function lifetimeProduct(env: Record<string, string | undefined> = process.env): string | null {
  const id = env.BACHS_PRO_LIFETIME
  return id?.startsWith('prod_') ? id : null
}

/** Only Bachs-hosted pages are opened or redirected to. */
export function isBachsCheckoutUrl(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && (u.hostname === 'bachs.io' || u.hostname.endsWith('.bachs.io'))
  } catch { return false }
}
