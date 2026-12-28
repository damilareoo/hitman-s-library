import { expect, test } from 'bun:test'
import { movers } from './movers'
import { highlights } from './highlights'

const ex = (thumb: string | null = 'https://x/y.png') => [{ slug: 'a.com', thumb }, { slug: 'b.com', thumb: null }]
const base = (over: any = {}) => ({
  recentCount: 20, earlierCount: 100, fonts: [], hues: [],
  serif: { recent: 0.1, earlier: 0.1 }, dark: { recent: 0.5, earlier: 0.5 }, ...over,
}) as any

test('top five each way, the rest folded, nothing empty, no headline repeat', () => {
  const fonts = [
    { name: 'Head', recent: 14, earlier: 1, examples: ex() },                                   // the headline
    ...Array.from({ length: 7 }, (_, i) => ({ name: `Up${i}`, recent: 2 + i, earlier: 0, examples: ex() })),
    ...Array.from({ length: 6 }, (_, i) => ({ name: `Down${i}`, recent: 0, earlier: 10 + i, examples: ex() })),
    { name: 'Lonely', recent: 1, earlier: 0, examples: ex() },                                  // one site, ever
    { name: 'Nothing', recent: 0, earlier: 0, examples: ex() },                                 // says nothing
    { name: 'Steady', recent: 2, earlier: 10, examples: ex() },
  ]
  const t = base({ fonts })
  const r = movers(t, highlights(t)).fonts
  expect(r.rising.length).toBe(5)
  expect(r.falling.length).toBe(5)
  expect(r.rising[0].name).toBe('Up6')
  expect(r.falling[0].name).toBe('Down5')
  const all = [...r.rising, ...r.falling, ...r.rest].map(x => x.name)
  expect(all).not.toContain('Head')
  expect(all).not.toContain('Nothing')
  expect(all).not.toContain('Lonely')
  expect(r.rest.map(x => x.name)).toContain('Steady')
  // Examples without a picture are dropped, not shown broken.
  expect(r.rising[0].examples.every(e => e.thumb)).toBe(true)
})

test('colours: headline pair is not repeated', () => {
  const hues = [
    { name: 'Red', recent: 0.3, earlier: 0.1, hex: '#d00', examples: [] },
    { name: 'Blue', recent: 0.0, earlier: 0.2, hex: '#00d', examples: [] },
    { name: 'Green', recent: 0.15, earlier: 0.05, hex: '#0d0', examples: [] },
    { name: 'Neutral', recent: 0.5, earlier: 0.5, hex: null, examples: [] },
  ]
  const t = base({ hues })
  const r = movers(t, highlights(t)).hues
  expect(r.rising.map(x => x.name)).toEqual(['Green'])
  expect([...r.rising, ...r.falling, ...r.rest].map(x => x.name)).toEqual(['Green'])
})

test('small moves and one-site moves are dropped, not listed', () => {
  const fonts = [
    { name: 'Head', recent: 14, earlier: 1, examples: ex() },
    { name: 'Slight', recent: 2, earlier: 8, examples: ex() },   // 10% vs 8%: under three points
    { name: 'Faded', recent: 0, earlier: 2, examples: ex() },    // 0% vs 2%: under three points
    { name: 'Gone', recent: 0, earlier: 9, examples: ex() },     // 9 points, nine sites
  ]
  const t = base({ fonts })
  const r = movers(t, highlights(t)).fonts
  expect(r.rising).toEqual([])
  expect(r.falling.map(x => x.name)).toEqual(['Gone'])
  const hues = [
    { name: 'Red', recent: 0.5, earlier: 0.1, hex: '#d00', examples: [] },
    { name: 'Blue', recent: 0.0, earlier: 0.3, hex: '#00d', examples: [] },
    { name: 'Teal', recent: 0.05, earlier: 0.0, hex: '#0dd', examples: [] }, // one new site
  ]
  const h = movers(base({ hues }), highlights(base({ hues }))).hues
  expect(h.rising).toEqual([])
})
