import { describe, expect, test } from 'bun:test'
import { PRICES, DEFAULT_PLAN, LIFETIME_CAP, YEARLY_SAVING, dollars } from './price-groups'

describe('Pro pricing', () => {
  test('one price everywhere: $3 a month, $29 a year, $59 once', () => {
    expect(PRICES).toEqual({ month: 300, year: 2900, lifetime: 5900 })
    expect([dollars('month'), dollars('year'), dollars('lifetime')]).toEqual(['$3', '$29', '$59'])
  })
  test('yearly saves 19%, rounded honestly', () => expect(YEARLY_SAVING).toBe(19))
  test('yearly is shown first', () => expect(DEFAULT_PLAN).toBe('year'))
  test('the first 100 lifetime members', () => expect(LIFETIME_CAP).toBe(100))
})
