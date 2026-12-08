import { describe, expect, test } from 'bun:test'
import { foldLooks, type CheckIn } from './history-looks'

const check = (id: number, redesigned: boolean | null = false, change: CheckIn['change'] = null): CheckIn =>
  ({ id, captured_at: `2026-10-${String(id).padStart(2, '0')}T00:00:00Z`, screenshot_url: `/s/${id}.png`, redesigned_vs_previous: redesigned, change })

describe('foldLooks', () => {
  test('repeat checks fold into one look', () => {
    const looks = foldLooks([check(1, null), check(2), check(3)])
    expect(looks).toHaveLength(1)
    expect(looks[0].first.id).toBe(1)
    expect(looks[0].last.id).toBe(3)
    expect(looks[0].checks).toBe(3)
    expect(looks[0].change).toBeNull()
  })

  test('a confirmed redesign starts a new look, newest first, with its change', () => {
    const change = { added: ['#ff5a1f'], removed: ['#2f6bff'], fonts: [{ role: 'heading', before: 'Inter', after: 'Fraunces' }] }
    const looks = foldLooks([check(1, null), check(2), check(3, true, change), check(4)])
    expect(looks.map(l => [l.first.id, l.last.id, l.checks])).toEqual([[3, 4, 2], [1, 2, 2]])
    expect(looks[0].change).toEqual(change)
    expect(looks[1].change).toBeNull()
  })

  test('no checks, no looks', () => {
    expect(foldLooks([])).toEqual([])
  })
})
