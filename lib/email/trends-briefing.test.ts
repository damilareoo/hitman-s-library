import { expect, test } from 'bun:test'
import { findings, rankedFindings, strongestFinding } from './trends-briefing'

const base = (over: any = {}) => ({
  recentCount: 20, earlierCount: 20,
  fonts: [], hues: [],
  serif: { recent: 0.1, earlier: 0.1 }, dark: { recent: 0.5, earlier: 0.5 },
  ...over,
}) as any

test('one site is not a trend; two are', () => {
  expect(findings(base({ fonts: [{ name: 'Doto', recent: 1, earlier: 0 }] })).some(f => f.includes('Doto'))).toBe(false)
  expect(findings(base({ fonts: [{ name: 'Doto', recent: 3, earlier: 0 }] }))[0]).toBe('Doto is new this month: 15% of new sites already use it.')
  expect(findings(base({ fonts: [{ name: 'Inter', recent: 6, earlier: 2 }] }))[0]).toBe('Inter is spreading: 30% of new sites use it, up from 10%.')
})

test('a colour that vanished fades out instead of reading 0%', () => {
  const f = findings(base({ hues: [{ name: 'Red', recent: 0.27, earlier: 0.13 }, { name: 'Green', recent: 0, earlier: 0.11 }] }))
  expect(f[0]).toBe('Red accents are up (27% from 13%); green has faded out (it was 11%).')
})

test('the strongest finding is the biggest move', () => {
  const t = base({ fonts: [{ name: 'Inter', recent: 3, earlier: 2 }], hues: [{ name: 'Red', recent: 0.4, earlier: 0.1 }, { name: 'Blue', recent: 0.1, earlier: 0.2 }] })
  expect(rankedFindings(t).length).toBe(3)
  expect(strongestFinding(t)).toContain('Red accents are up')
})
