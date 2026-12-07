import { describe, expect, test } from 'bun:test'
import { claimTry, proAccess, triesFor } from './tries'

// A stand-in for Neon's tagged template: one row per (user, feature).
function fakeSql() {
  const rows = new Map<string, string>()
  const sql = (async (strings: TemplateStringsArray, ...v: unknown[]) => {
    const q = strings.join('?')
    const key = `${v[0]}:${v[1]}`
    if (q.includes('INSERT INTO pro_tries')) {
      if (rows.has(key)) return []
      rows.set(key, String(v[2]))
      return [{ subject: v[2] }]
    }
    return rows.has(key) ? [{ subject: rows.get(key) }] : []
  }) as unknown as Parameters<typeof claimTry>[0]
  return sql
}

describe('claimTry', () => {
  test('first use claims it, the same subject stays open, another is locked', async () => {
    const sql = fakeSql()
    expect(await claimTry(sql, 'u', 'history', '415')).toBe(true)
    expect(await claimTry(sql, 'u', 'history', '415')).toBe(true)
    expect(await claimTry(sql, 'u', 'history', '600')).toBe(false)
  })
  test('each feature has its own try', async () => {
    const sql = fakeSql()
    expect(await claimTry(sql, 'u', 'history', '415')).toBe(true)
    expect(await claimTry(sql, 'u', 'watch', '600')).toBe(true)
  })
})

describe('proAccess', () => {
  test('Pro members never spend a try', async () => {
    let claimed = false
    const a = await proAccess('u', 'refine', 'q', { isPro: async () => true, claim: async () => (claimed = true) })
    expect(a).toBe('pro')
    expect(claimed).toBe(false)
  })
  test('free account: try, then locked', async () => {
    expect(await proAccess('u', 'refine', 'q', { isPro: async () => false, claim: async () => true })).toBe('try')
    expect(await proAccess('u', 'refine', 'q', { isPro: async () => false, claim: async () => false })).toBe('locked')
  })
})

describe('without the table (migration not applied)', () => {
  const broken = (async () => { throw new Error('relation "pro_tries" does not exist') }) as unknown as Parameters<typeof claimTry>[0]
  test('a try fails closed: locked, never an error', async () => {
    expect(await claimTry(broken, 'u', 'refine', 'q')).toBe(false)
  })
  test('the account still loads, with no tries', async () => {
    expect(await triesFor(broken, 'u')).toEqual({})
  })
})
