import { expect, test } from 'bun:test'
import { barScale, countAt, countDuration, easeOutQuart, formatCount } from './count-up'

test('the ease starts fast and lands exactly', () => {
  expect(easeOutQuart(0)).toBe(0)
  expect(easeOutQuart(1)).toBe(1)
  expect(easeOutQuart(0.5)).toBeGreaterThan(0.9)
  expect(easeOutQuart(-1)).toBe(0)
  expect(easeOutQuart(2)).toBe(1)
})

test('a count lands on its target and never passes it', () => {
  expect(countAt(1042, 0)).toBe(0)
  expect(countAt(1042, 1)).toBe(1042)
  for (let t = 0; t <= 1; t += 0.05) expect(countAt(1042, t)).toBeLessThanOrEqual(1042)
  expect(countAt(12.5, 1, 0, 1)).toBe(12.5)
  expect(countAt(10, 0.999, 20)).toBeGreaterThanOrEqual(10)
})

test('counts only climb', () => {
  let last = -1
  for (let t = 0; t <= 1.0001; t += 0.02) { const v = countAt(830, t); expect(v).toBeGreaterThanOrEqual(last); last = v }
})

test('numbers are grouped and keep fixed decimals', () => {
  expect(formatCount(1042)).toBe('1,042')
  expect(formatCount(7)).toBe('7')
  expect(formatCount(3.5, 1)).toBe('3.5')
  expect(formatCount(3, 1)).toBe('3.0')
})

test('bigger numbers take a little longer, within a cap', () => {
  expect(countDuration(7)).toBeLessThan(countDuration(1042))
  expect(countDuration(10 ** 9)).toBe(1100)
})

test('bar scale clamps to 0..1 and survives bad data', () => {
  expect(barScale(5, 10)).toBe(0.5)
  expect(barScale(20, 10)).toBe(1)
  expect(barScale(1, 0)).toBe(0)
  expect(barScale(NaN, 10)).toBe(0)
  expect(barScale(-1, 10)).toBe(0)
})
