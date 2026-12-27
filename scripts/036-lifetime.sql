-- 036: founding lifetime Pro. One payment, Pro for good, for the first 100
-- members (the cap is enforced at checkout, lib/bachs/checkout.ts).
-- One row per member. checkout_id is the payment, so Bachs' two events for
-- one checkout (checkout.completed and collection.succeeded) grant once.
-- charge_id is filled by whichever event carries it, and is how refund.paid
-- (which carries only the charge) finds the grant. A refund sets
-- refunded_at, which ends Pro and frees the seat. Cascades with the user,
-- like subscriptions. Re-runnable.

CREATE TABLE IF NOT EXISTS lifetime_grants (
  user_id      uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  checkout_id  text NOT NULL UNIQUE,
  charge_id    text UNIQUE,
  amount       text NOT NULL,
  currency     text NOT NULL,
  granted_at   timestamptz NOT NULL DEFAULT now(),
  refunded_at  timestamptz
);

-- The seat count: active grants only.
CREATE INDEX IF NOT EXISTS lifetime_grants_active_idx ON lifetime_grants (granted_at) WHERE refunded_at IS NULL;

-- The one definition of Pro (028, grace in 030), unchanged, plus an
-- unrefunded lifetime grant.
CREATE OR REPLACE VIEW pro_users AS
  SELECT s.user_id FROM subscriptions s
   WHERE s.status IN ('active', 'trialing') AND (s.current_period_end IS NULL OR s.current_period_end + interval '1 day' > now())
  UNION
  SELECT u.id FROM users u JOIN comp_grants g ON g.email = u.email
  UNION
  SELECT l.user_id FROM lifetime_grants l WHERE l.refunded_at IS NULL
