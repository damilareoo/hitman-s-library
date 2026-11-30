// lib/nudge.ts
//
// Memory for the two nudges (components/nudge.tsx decides, gallery.tsx shows): which sites this browser
// has opened, when each card was last dismissed, and whether one has already
// shown in this visit. All of it lives in this browser only, and every read
// and write survives blocked storage (private windows): the card then just
// behaves as if it were the first visit.

const OPENED = 'hl:opened'
const STATE = 'hl:nudge'
const SHOWN = 'hl:nudge:visit'
const MAX_OPENED = 20
export const OPENED_EVENT = 'hl:site-opened'
const DAY = 24 * 60 * 60 * 1000
/** How long a closed card stays away: Pro a day (we want people to try it), the digest two weeks. */
export const SNOOZE_MS = { pro: DAY, email: 14 * DAY } as const

export type NudgeKind = 'pro' | 'email'
interface State {
  /** When this browser was first seen; a later visit may show the Pro card. */
  firstVisit?: number
  /** Dismissed until (ms since epoch). */
  proUntil?: number
  emailUntil?: number
  /** Signed up for the digest, here or in the sidebar. Never asked again. */
  emailDone?: boolean
}

function read<T>(store: () => Storage, key: string, fallback: T): T {
  try {
    const raw = store().getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write(store: () => Storage, key: string, value: unknown) {
  try { store().setItem(key, JSON.stringify(value)) } catch { /* blocked storage */ }
}
const local = () => window.localStorage
const session = () => window.sessionStorage

/** Remember a site this browser opened (newest last), for the email card's trigger and taste. */
export function recordOpen(id: unknown) {
  const n = Number(id)
  if (typeof window === 'undefined' || !Number.isFinite(n)) return
  const list = read<number[]>(local, OPENED, []).filter(x => x !== n)
  list.push(n)
  write(local, OPENED, list.slice(-MAX_OPENED))
  window.dispatchEvent(new Event(OPENED_EVENT))
}

export function openedSites(): number[] {
  return read<unknown[]>(local, OPENED, []).map(Number).filter(Number.isFinite)
}

export function nudgeState(): State {
  const s = read<State>(local, STATE, {})
  if (!s.firstVisit) {
    s.firstVisit = Date.now()
    write(local, STATE, s)
  }
  return s
}

function update(patch: Partial<State>) {
  write(local, STATE, { ...nudgeState(), ...patch })
}

export function snooze(kind: NudgeKind) {
  update(kind === 'pro' ? { proUntil: Date.now() + SNOOZE_MS.pro } : { emailUntil: Date.now() + SNOOZE_MS.email })
}

export function markEmailDone() {
  update({ emailDone: true })
}

/** The nudge already shown in this visit, if any. One per visit. */
export function shownThisVisit(): NudgeKind | null {
  return read<NudgeKind | null>(session, SHOWN, null)
}
export function markShown(kind: NudgeKind) {
  write(session, SHOWN, kind)
}

/** Whether this visit started after an earlier one (a session ago or more). */
export function returning(s: State, visitStart: number): boolean {
  return Boolean(s.firstVisit && s.firstVisit < visitStart - 30 * 60 * 1000)
}

/** Ask the header to open a nudge card (gallery.tsx listens). The request is
 *  also held until taken, in case the header mounts after it was made. */
export const NUDGE_EVENT = 'hl:nudge'
let pending: NudgeKind | null = null
export function requestNudge(kind: NudgeKind) {
  pending = kind
  window.dispatchEvent(new CustomEvent<NudgeKind>(NUDGE_EVENT, { detail: kind }))
}
/** The request waiting for the header, if any; taking it clears it. */
export function takeNudge(): NudgeKind | null {
  const k = pending
  pending = null
  return k
}
