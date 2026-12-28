import { describe, expect, test } from 'bun:test'
import { trendView } from './pro-sample'
import { pickExchange } from '@/components/ai-exchange'
import type { Trends } from '@/lib/trends/compute'

const row = (name: string, recent: number, earlier: number, hex: string | null = null) => ({ name, recent, earlier, examples: [], hex })
const t: Trends = {
  recentCount: 20, earlierCount: 200,
  serif: { recent: 0.2, earlier: 0.1 }, dark: { recent: 0.4, earlier: 0.3 },
  fonts: [row('Inter', 6, 80), row('Fragment Mono', 3, 4), row('Doto', 1, 0)],
  census: { recent: [], earlier: [] }, firstAt: null,
  hues: [row('Neutral', 0.4, 0.4), row('Red', 0.28, 0.13, '#d9412b'), row('Blue', 0.22, 0.25, '#2f6be0'), row('Teal', 0.1, 0.05, null), row('Yellow', 0.17, 0.1, '#e2b52a')],
}

describe('trendView', () => {
  test('accent families with a real hex, no Neutral, and the fastest-rising face used by 2+ new sites', () => {
    const v = trendView(t)!
    expect(v.hues.map(h => h.name)).toEqual(['Red', 'Blue', 'Yellow'])
    expect(v.font).toEqual({ name: 'Fragment Mono', now: 0.15, before: 0.02 })
    expect(v.recentCount).toBe(20)
  })
  test('nothing to show without both periods', () => expect(trendView({ ...t, recentCount: 0 })).toBeNull())
  test('a face that is not rising is left out', () => {
    expect(trendView({ ...t, fonts: [row('Inter', 2, 80)] })?.font).toBeNull()
  })
})

describe('pickExchange', () => {
  const site = (slug: string, colors: string[], fonts: string[]) => ({ slug, name: slug, image: 'x', colors, fonts })
  test('the first site with both a palette and a typeface', () => {
    const demo = [
      { hex: '#f00', name: 'Vermilion', total: 3, sites: [site('a', ['#111'], ['A']), site('b', ['#111', '#222', '#333'], [])] },
      { hex: '#00f', name: 'Cobalt', total: 3, sites: [site('c', ['#111', '#222', '#333'], ['Inter'])] },
    ]
    expect(pickExchange(demo)?.site.slug).toBe('c'); expect(pickExchange(demo)?.colour.name).toBe('Cobalt')
  })
  test('none fits → nothing', () => expect(pickExchange([])).toBeNull())
})
