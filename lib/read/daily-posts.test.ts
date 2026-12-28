import { describe, expect, test } from 'bun:test'
import { released, releaseTime, type DailyPost } from './daily-posts'

const post = (day: number, date: string) => ({ day, date, site: `s${day}` }) as DailyPost

describe('daily posts release', () => {
  const posts = [post(1, '2026-12-29'), post(2, '2026-12-30'), post(3, '2026-12-31')]

  test('nothing before the first post time', () => {
    expect(released(posts, releaseTime('2026-12-29') - 1)).toEqual([])
  })
  test('one post on its first day, at 09:00 Lagos', () => {
    expect(released(posts, Date.parse('2026-12-29T08:00:00Z')).map(p => p.day)).toEqual([1])
  })
  test('newest first, never a future post', () => {
    expect(released(posts, Date.parse('2026-12-30T12:00:00Z')).map(p => p.day)).toEqual([2, 1])
  })
  test('ignores malformed dates and keeps the newest N', () => {
    const many = [...posts, post(9, 'soon')]
    expect(released(many, Date.parse('2027-06-01T00:00:00Z'), 2).map(p => p.day)).toEqual([3, 2])
  })
})
