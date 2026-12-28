import { describe, expect, test } from 'bun:test'
import { lifetimeSeatsLeft, grantLifetime } from './lifetime'

const fake = (rows: unknown[][]) => {
  let i = 0
  const sql: any = () => Promise.resolve(rows[i++] ?? [])
  return sql
}

describe('lifetimeSeatsLeft', () => {
  test('100 minus active grants', async () => expect(await lifetimeSeatsLeft(fake([[{ taken: 63 }]]))).toBe(37))
  test('never below zero, even past the cap', async () => expect(await lifetimeSeatsLeft(fake([[{ taken: 104 }]]))).toBe(0))
  test('sold out at exactly 100', async () => expect(await lifetimeSeatsLeft(fake([[{ taken: 100 }]]))).toBe(0))
  test('no grants yet', async () => expect(await lifetimeSeatsLeft(fake([[{ taken: 0 }]]))).toBe(100))
})

describe('grantLifetime result', () => {
  const p = { userId: '0f8e6c2a-1b3d-4e5f-8a9b-0c1d2e3f4a5b', checkoutId: 'chk_1', chargeId: null, amount: '59.00', currency: 'USD' }
  test('a fresh row → granted', async () => expect(await grantLifetime(fake([[{ new_event: 1, fresh: true }]]), 'e', p)).toBe('granted'))
  test('a seen event → duplicate', async () => expect(await grantLifetime(fake([[{ new_event: 0, fresh: null }]]), 'e', p)).toBe('duplicate'))
  test('a new event for a checkout already held → duplicate', async () => expect(await grantLifetime(fake([[{ new_event: 1, fresh: false }], [{ '?column?': 1 }]]), 'e', p)).toBe('duplicate'))
  test('a new paid checkout that could not grant → unmatched', async () => expect(await grantLifetime(fake([[{ new_event: 1, fresh: null }], []]), 'e', p)).toBe('unmatched'))
})
