import { expect, test } from 'bun:test'
import { highlights } from './highlights'

const base = (over: any = {}) => ({
  recentCount: 20, earlierCount: 20, fonts: [], hues: [],
  serif: { recent: 0.1, earlier: 0.1 }, dark: { recent: 0.5, earlier: 0.5 }, ...over,
}) as any
const ex = (n: number) => Array.from({ length: n }, (_, i) => ({ slug: `s${i}.com`, thumb: null }))

test('picks the fastest-spreading face with its sites, at most three', () => {
  const h = highlights(base({ fonts: [{ name: 'Inter', recent: 3, earlier: 2, examples: ex(5) }, { name: 'Doto', recent: 6, earlier: 0, examples: ex(1) }] }))
  expect(h.font?.name).toBe('Doto')
  expect(h.font?.now).toBe(0.3)
  expect(highlights(base({ fonts: [{ name: 'Inter', recent: 3, earlier: 0, examples: ex(5) }] })).font?.examples.length).toBe(3)
})

test('no colour pair unless something rose', () => {
  expect(highlights(base({ hues: [{ name: 'Red', recent: 0.1, earlier: 0.1, hex: '#d00000', examples: [] }] })).colour).toBe(null)
  const c = highlights(base({ hues: [{ name: 'Red', recent: 0.3, earlier: 0.1, hex: '#d00000', examples: [] }, { name: 'Blue', recent: 0, earlier: 0.2, hex: null, examples: [] }] })).colour
  expect(c?.up.name).toBe('Red')
  expect(c?.down.name).toBe('Blue')
})
