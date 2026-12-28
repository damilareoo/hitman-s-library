// lib/count-up.ts
// The arithmetic behind numbers that arrive (components/count-up.tsx): pure,
// so the frames can be tested without a browser.

/** How long a count takes, by its size: small numbers land quickly. */
export function countDuration(target: number): number {
  const digits = String(Math.round(Math.abs(target))).length
  return Math.min(1100, 520 + digits * 120)
}

/** Strong ease-out (quartic): most of the travel early, a long gentle landing. */
export function easeOutQuart(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return 1 - Math.pow(1 - c, 4)
}

/** The value shown at progress t (0..1) of a count from `from` to `target`. */
export function countAt(target: number, t: number, from = 0, decimals = 0): number {
  const v = from + (target - from) * easeOutQuart(t)
  const f = Math.pow(10, decimals)
  // Never overshoot the landing, and always land exactly on it.
  if (t >= 1) return target
  const r = Math.round(v * f) / f
  return target >= from ? Math.min(r, target) : Math.max(r, target)
}

/** "1042" → "1,042"; decimals kept fixed so the width never jitters. */
export function formatCount(n: number, decimals = 0, locale = 'en-US'): string {
  return n.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** A bar's resting length as a 0..1 scale, safe for empty or bad data. */
export function barScale(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0
  return Math.min(1, Math.max(0, value / max))
}
