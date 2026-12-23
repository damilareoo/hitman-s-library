import { beforeEach, describe, expect, test } from 'bun:test'

class MemoryStorage {
  private m = new Map<string, string>()
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) { this.m.set(k, String(v)) }
  clear() { this.m.clear() }
}
const local = new MemoryStorage()
const session = new MemoryStorage()
const events: string[] = []
;(globalThis as any).window = {
  localStorage: local,
  sessionStorage: session,
  dispatchEvent: (e: Event) => { events.push(e.type); return true },
}
if (typeof (globalThis as any).CustomEvent === 'undefined') {
  ;(globalThis as any).CustomEvent = class extends Event { detail: unknown; constructor(t: string, o?: { detail?: unknown }) { super(t); this.detail = o?.detail } }
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const n = require('./nudge') as typeof import('./nudge')

beforeEach(() => { local.clear(); session.clear(); events.length = 0 })

describe('nudge memory', () => {
  test('opened sites are kept newest last, without repeats, capped at 20', () => {
    for (let i = 1; i <= 25; i++) n.recordOpen(i)
    n.recordOpen(10)
    const list = n.openedSites()
    expect(list).toHaveLength(20)
    expect(list.at(-1)).toBe(10)
    expect(list.filter(x => x === 10)).toHaveLength(1)
    n.recordOpen('nope')
    expect(n.openedSites()).toHaveLength(20)
  })

  test('the digest comes back after two weeks; a closed Pro card has no lasting break', () => {
    const before = Date.now()
    n.snooze('pro')
    expect((n.nudgeState() as any).proUntil).toBeUndefined()
    n.snooze('email')
    expect(n.nudgeState().emailUntil).toBeGreaterThanOrEqual(before + n.SNOOZE_MS.email)
    n.markEmailDone()
    expect(n.nudgeState().emailDone).toBe(true)
  })

  test('each card shows at most once per visit', () => {
    expect(n.shownThisVisit()).toEqual([])
    n.markShown('pro')
    n.markShown('pro')
    n.markShown('email')
    expect(n.shownThisVisit()).toEqual(['pro', 'email'])
  })

  test('an older page\'s single stored kind still reads', () => {
    session.setItem('hl:nudge:visit', JSON.stringify('email'))
    expect(n.shownThisVisit()).toEqual(['email'])
  })

  test('opens are counted per visit', () => {
    n.recordOpen(1); n.recordOpen(2); n.recordOpen(1)
    expect(n.visitOpens()).toBe(3)
    session.clear()
    expect(n.visitOpens()).toBe(0)
  })
  test('a later visit counts as returning; the first does not', () => {
    const s = n.nudgeState()
    expect(n.returning(s, Date.now())).toBe(false)
    expect(n.returning({ firstVisit: Date.now() - 2 * 60 * 60 * 1000 }, Date.now())).toBe(true)
  })

  test('a request waits for the header and is taken once', () => {
    n.requestNudge('pro')
    expect(events).toContain(n.NUDGE_EVENT)
    expect(n.takeNudge()).toBe('pro')
    expect(n.takeNudge()).toBeNull()
  })

  test('blocked storage never throws', () => {
    ;(globalThis as any).window.localStorage = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
    expect(() => { n.recordOpen(1); n.snooze('email'); n.nudgeState() }).not.toThrow()
    expect(n.openedSites()).toEqual([])
    ;(globalThis as any).window.localStorage = local
  })
})

describe('pickNudge', () => {
  const base = { signedIn: false, pro: false, deep: false, paneOpen: false }
  const open = (k: number) => { for (let i = 1; i <= k; i++) n.recordOpen(i) }
  const T = 1_800_000_000_000

  test('Pro shows to signed-out visitors after three opens, not before', () => {
    open(2)
    expect(n.pickNudge({ ...base, now: T })).toBeNull()
    open(1)
    expect(n.pickNudge({ ...base, now: T })).toBe('pro')
  })

  test('never over an open site panel, never for Pro members', () => {
    open(3)
    expect(n.pickNudge({ ...base, paneOpen: true, now: T })).toBeNull()
    expect(n.pickNudge({ ...base, signedIn: true, pro: true, now: T })).toBeNull()
  })

  test('Pro once per visit; a new visit can show it again', () => {
    open(3)
    n.markShown('pro', T)
    expect(n.pickNudge({ ...base, now: T + 10 * n.BETWEEN_MS })).toBeNull()
    session.clear()
    open(3)
    expect(n.pickNudge({ ...base, now: T })).toBe('pro')
  })

  test('Pro comes before the digest; the digest follows a minute later', () => {
    open(3)
    const member = { ...base, signedIn: true, deep: true }
    expect(n.pickNudge({ ...member, now: T })).toBe('pro')
    n.markShown('pro', T)
    expect(n.pickNudge({ ...member, now: T + 1000 })).toBeNull()
    expect(n.pickNudge({ ...member, now: T + n.BETWEEN_MS })).toBe('email')
  })

  test('the digest: members only, deep scroll, some taste, not while snoozed', () => {
    const member = { ...base, signedIn: true, deep: true, pro: true }
    expect(n.pickNudge({ ...member, now: T })).toBeNull()          // no taste yet
    expect(n.pickNudge({ ...member, hearts: 1, now: T })).toBe('email')
    expect(n.pickNudge({ ...base, deep: true, hearts: 1, now: T })).toBeNull() // signed out
    expect(n.pickNudge({ ...member, deep: false, hearts: 1, now: T })).toBeNull()
    n.snooze('email')
    expect(n.pickNudge({ ...member, hearts: 1 })).toBeNull()
  })
})
