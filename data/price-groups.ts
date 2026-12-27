// data/price-groups.ts
//
// Pro pricing: one price everywhere, in US cents. The payment provider shows
// it in the buyer's own currency where it supports one. (Regional pricing
// was tried and dropped on 2026-11-13: one honest price for everyone.)
// Lowered from $5 / $48 on 2026-12-27, with a founding lifetime option:
// one payment, Pro for good, for the first LIFETIME_CAP members only.

export type Interval = 'month' | 'year'
export type Plan = Interval | 'lifetime'

export const PRICES: Record<Plan, number> = { month: 300, year: 2900, lifetime: 5900 }

/** Yearly is shown first: the better deal, and fewer card fees per dollar. */
export const DEFAULT_PLAN: Plan = 'year'

/** How many founding lifetime memberships are sold, ever. */
export const LIFETIME_CAP = 100

/** What yearly saves over twelve months, rounded honestly (29 / 36 → 19%). */
export const YEARLY_SAVING = Math.round((1 - PRICES.year / (PRICES.month * 12)) * 100)

export const dollars = (plan: Plan) => `$${PRICES[plan] / 100}`
