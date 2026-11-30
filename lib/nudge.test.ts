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

  test('Pro comes back after a day, the digest after two weeks; signing up settles the digest', () => {
    const before = Date.now()
    n.snooze('pro')
    expect(n.nudgeState().proUntil).toBeGreaterThanOrEqual(before + n.SNOOZE_MS.pro)
    expect(n.nudgeState().proUntil).toBeLessThan(before + 2 * n.SNOOZE_MS.pro)
    n.snooze('email')
    expect(n.nudgeState().emailUntil).toBeGreaterThanOrEqual(before + n.SNOOZE_MS.email)
    n.markEmailDone()
    expect(n.nudgeState().emailDone).toBe(true)
    expect(n.nudgeState().proUntil).toBeGreaterThanOrEqual(before + n.SNOOZE_MS.pro)
  })

  test('one per visit', () => {
    expect(n.shownThisVisit()).toBeNull()
    n.markShown('email')
    expect(n.shownThisVisit()).toBe('email')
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
