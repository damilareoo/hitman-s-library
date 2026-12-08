// lib/history-looks.ts
//
// The History tab shows looks, not checks. A site is re-checked every week and
// most checks find the same design, so consecutive checks fold into one look.
// A new look starts only where the server confirmed a redesign (the same rule
// as the watch emails), so carousels and extraction noise never show as one.

export interface LookChange {
  added: string[]
  removed: string[]
  fonts: Array<{ role: string; before: string | null; after: string | null }>
}

export interface CheckIn {
  id: number
  captured_at: string
  screenshot_url: string | null
  redesigned_vs_previous: boolean | null
  change?: LookChange | null
}

export interface Look {
  /** The check where this look first appeared. */
  first: CheckIn
  /** The latest check that still showed it. */
  last: CheckIn
  checks: number
  /** What changed from the look before; null for the first look on record. */
  change: LookChange | null
}

/** Oldest-first checks in, newest-first looks out. */
export function foldLooks(checks: CheckIn[]): Look[] {
  const looks: Look[] = []
  checks.forEach((c, i) => {
    const current = looks[looks.length - 1]
    if (i === 0 || c.redesigned_vs_previous === true || !current) {
      looks.push({ first: c, last: c, checks: 1, change: i === 0 ? null : c.change ?? null })
    } else {
      current.last = c
      current.checks++
    }
  })
  return looks.reverse()
}
