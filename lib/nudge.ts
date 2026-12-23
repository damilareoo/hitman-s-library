// lib/nudge.ts
//
// Memory for the two nudges (components/nudge.tsx decides, gallery.tsx shows): which sites this browser
// has opened (ever, and in this visit), when the digest card was last
// dismissed, and which cards have already shown in this visit. All of it lives in this browser only, and every read
// and write survives blocked storage (private windows): the card then just
// behaves as if it were the first visit.

const OPENED = 'hl:opened'
const STATE = 'hl:nudge'
const SHOWN = 'hl:nudge:visit'
const VISIT_OPENS = 'hl:nudge:opens'
const MAX_OPENED = 20
export const OPENED_EVENT = 'hl:site-opened'
const DAY = 24 * 60 * 60 * 1000
/** How long a closed digest card stays away. A closed Pro card only stays away for the rest of the visit. */
export const SNOOZE_MS = { email: 14 * DAY } as const
/** Sites opened in one visit before the Pro card shows. */
export const PRO_AFTER_OPENS = 3
/** Gap after one card before the other may show in the same visit. */
export const BETWEEN_MS = 60 * 1000

export type NudgeKind = 'pro' | 'email'
interface State {
  /** When this browser was first seen; a later visit may show the Pro card. */
  firstVisit?: number
  /** Digest dismissed until (ms since epoch). */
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
  write(session, VISIT_OPENS, visitOpens() + 1)
  window.dispatchEvent(new Event(OPENED_EVENT))
}

/** Sites opened in this visit (tab session), repeats included. */
export function visitOpens(): number {
  const n = Number(read<unknown>(session, VISIT_OPENS, 0))
  return Number.isFinite(n) ? n : 0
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

/** A closed digest card stays away for two weeks. (A closed Pro card is only
 *  held back for the visit, which markShown already records.) */
export function snooze(kind: NudgeKind) {
  if (kind === 'email') update({ emailUntil: Date.now() + SNOOZE_MS.email })
}

export function markEmailDone() {
  update({ emailDone: true })
}

interface Shown { kinds: NudgeKind[]; at: number }
function shown(): Shown {
  const v = read<unknown>(session, SHOWN, null)
  // Older pages stored just the one kind shown.
  if (v === 'pro' || v === 'email') return { kinds: [v], at: 0 }
  const o = v as Partial<Shown> | null
  return { kinds: Array.isArray(o?.kinds) ? o!.kinds.filter(k => k === 'pro' || k === 'email') : [], at: Number(o?.at) || 0 }
}
/** The cards already shown in this visit. Each shows at most once per visit. */
export function shownThisVisit(): NudgeKind[] {
  return shown().kinds
}
export function markShown(kind: NudgeKind, now = Date.now()) {
  const s = shown()
  write(session, SHOWN, { kinds: s.kinds.includes(kind) ? s.kinds : [...s.kinds, kind], at: now })
}

export interface NudgeInput {
  signedIn: boolean
  pro: boolean
  /** Scrolled far enough down the grid for the digest's trigger. */
  deep: boolean
  /** A site's panel is open right now (/site/<name>); never cover it. */
  paneOpen: boolean
  /** Sites hearted in this browser; counts toward the digest's taste. */
  hearts?: number
  now?: number
}

/**
 * Which card to show now, if any. Pro comes first for everyone not on Pro,
 * signed in or not, once they have opened a few sites in this visit. The
 * digest (signed-in members with some taste, on a deep scroll) comes after,
 * at least a minute later. Each at most once per visit.
 */
export function pickNudge(o: NudgeInput): NudgeKind | null {
  if (o.paneOpen) return null
  const now = o.now ?? Date.now()
  const { kinds, at } = shown()
  if (kinds.length && now - at < BETWEEN_MS) return null
  if (!o.pro && !kinds.includes('pro') && visitOpens() >= PRO_AFTER_OPENS) return 'pro'
  if (!o.signedIn || !o.deep || kinds.includes('email')) return null
  const s = nudgeState()
  const taste = openedSites().length + (o.hearts ?? 0)
  if (!s.emailDone && now >= (s.emailUntil ?? 0) && taste > 0) return 'email'
  return null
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
