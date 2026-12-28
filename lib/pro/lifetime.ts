// lib/pro/lifetime.ts
//
// Founding lifetime Pro (migration 036): one payment, Pro for good, for the
// first LIFETIME_CAP members. The webhook grants and revokes; checkout and the
// Pro page read the seats left. Each write is one statement, so a retried or
// doubled event can't grant twice.
import type { NeonQueryFunction } from '@neondatabase/serverless'
import { LIFETIME_CAP } from '@/data/price-groups'

type Sql = NeonQueryFunction<false, false>

export interface LifetimePayment {
  userId: string
  checkoutId: string
  /** Bachs' charge (ch_…); one of the two events may not carry it yet. */
  chargeId: string | null
  amount: string
  currency: string
}

export type GrantResult =
  /** A new lifetime member: send the welcome. */
  | 'granted'
  /** A retried event, or the second event for the same checkout. */
  | 'duplicate'
  /** A new paid checkout that couldn't grant: no such member, or they already hold lifetime from another payment. */
  | 'unmatched'

/**
 * Records the event id and the grant together. A second event for the same
 * checkout only fills in the charge id. A member whose earlier lifetime was
 * refunded can buy again; a second payment while one is active never grants
 * twice (it comes back 'unmatched', for a manual refund).
 */
export async function grantLifetime(sql: Sql, eventId: string, p: LifetimePayment): Promise<GrantResult> {
  const [row] = await sql`
    WITH ev AS (
      INSERT INTO paddle_events (id) VALUES (${eventId}) ON CONFLICT DO NOTHING RETURNING id
    ), g AS (
      INSERT INTO lifetime_grants (user_id, checkout_id, charge_id, amount, currency)
      SELECT u.id, ${p.checkoutId}, ${p.chargeId}, ${p.amount}, ${p.currency}
        FROM users u, ev
       WHERE u.id = ${p.userId}::uuid
      ON CONFLICT (user_id) DO UPDATE SET
        checkout_id = EXCLUDED.checkout_id,
        charge_id   = CASE WHEN lifetime_grants.checkout_id = EXCLUDED.checkout_id
                           THEN COALESCE(lifetime_grants.charge_id, EXCLUDED.charge_id) ELSE EXCLUDED.charge_id END,
        amount      = EXCLUDED.amount,
        currency    = EXCLUDED.currency,
        granted_at  = CASE WHEN lifetime_grants.checkout_id = EXCLUDED.checkout_id THEN lifetime_grants.granted_at ELSE now() END,
        refunded_at = CASE WHEN lifetime_grants.checkout_id = EXCLUDED.checkout_id THEN lifetime_grants.refunded_at END
      WHERE (lifetime_grants.checkout_id = EXCLUDED.checkout_id AND lifetime_grants.charge_id IS NULL AND EXCLUDED.charge_id IS NOT NULL)
         OR (lifetime_grants.checkout_id <> EXCLUDED.checkout_id AND lifetime_grants.refunded_at IS NOT NULL)
      RETURNING granted_at = now() AS fresh
    )
    SELECT (SELECT count(*) FROM ev)::int AS new_event, (SELECT bool_or(fresh) FROM g) AS fresh`
  if (row?.fresh) return 'granted'
  if (!row?.new_event) return 'duplicate'
  // A new event that granted nothing: either the second event for a checkout
  // we already hold (fine), or a payment we couldn't apply (needs a person).
  const [held] = await sql`SELECT 1 FROM lifetime_grants WHERE checkout_id = ${p.checkoutId}`
  return held ? 'duplicate' : 'unmatched'
}

/** refund.paid carries only the charge id. True when a grant ended. */
export async function revokeLifetime(sql: Sql, eventId: string, chargeId: string): Promise<boolean> {
  const rows = await sql`
    WITH ev AS (
      INSERT INTO paddle_events (id) VALUES (${eventId}) ON CONFLICT DO NOTHING RETURNING id
    )
    UPDATE lifetime_grants l SET refunded_at = now()
      FROM ev
     WHERE l.charge_id = ${chargeId} AND l.refunded_at IS NULL
    RETURNING 1`
  return rows.length > 0
}

/** Founding seats still open: never below zero. */
export async function lifetimeSeatsLeft(sql: Sql): Promise<number> {
  const [row] = await sql`SELECT count(*)::int AS taken FROM lifetime_grants WHERE refunded_at IS NULL`
  return Math.max(0, LIFETIME_CAP - Number(row?.taken ?? 0))
}

/** Whether this member already holds an unrefunded lifetime grant. */
export async function hasLifetime(sql: Sql, userId: string): Promise<boolean> {
  const rows = await sql`SELECT 1 FROM lifetime_grants WHERE user_id = ${userId}::uuid AND refunded_at IS NULL`
  return rows.length > 0
}
