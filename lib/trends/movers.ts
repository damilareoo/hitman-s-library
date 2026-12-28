// lib/trends/movers.ts
// The rest of the issue, for Pro: the typefaces and accent colours that moved
// most, rising and falling, five of each, and everything else with a real
// share folded behind them. Rows that say nothing (0% now, ~0% before) are
// dropped, and the headline trends above are not repeated. Pure.
import type { Example, Specimen, Trends } from './compute'
import type { Highlights } from './highlights'

export interface MoverRow { name: string; now: number; before: number; examples: Example[]; specimen?: Specimen | null; hex?: string | null }
export interface MoverSet { rising: MoverRow[]; falling: MoverRow[]; rest: MoverRow[] }
export interface Report { fonts: MoverSet; hues: MoverSet }

const TOP = 5
/** A share this small (under half a percent) reads as nothing. */
const FLOOR = 0.005
/** A move smaller than three points is noise at this sample size. */
const MOVE = 0.03

const shareOf = (n: number, of: number) => (of ? n / of : 0)
const delta = (r: MoverRow) => r.now - r.before
const count = (r: MoverRow) => r as MoverRow & { recent: number; earlier: number }
const withImages = (r: MoverRow): MoverRow => ({ ...r, examples: r.examples.filter(e => e.thumb) })

function split(rows: MoverRow[], skip: Set<string>, canRise: (r: MoverRow) => boolean, keep: (r: MoverRow) => boolean = () => true): MoverSet {
  const live = rows.filter(r => !skip.has(r.name) && (r.now >= FLOOR || r.before >= FLOOR) && keep(r)).map(withImages)
  // A move resting on one site is that site, not a trend: the side it grew
  // on (now when rising, before when falling) needs two sites behind it.
  const rising = live.filter(r => delta(r) >= MOVE && canRise(r) && count(r).recent >= 2).sort((a, b) => delta(b) - delta(a)).slice(0, TOP)
  const falling = live.filter(r => delta(r) <= -MOVE && count(r).earlier >= 2).sort((a, b) => delta(a) - delta(b)).slice(0, TOP)
  const shown = new Set([...rising, ...falling].map(r => r.name))
  const rest = live.filter(r => !shown.has(r.name)).sort((a, b) => b.now - a.now || b.before - a.before)
  return { rising, falling, rest }
}

export function movers(t: Trends, h: Highlights): Report {
  const fonts: (MoverRow & { recent: number; earlier: number })[] = t.fonts.map(f => ({
    name: f.name, recent: f.recent, earlier: f.earlier,
    now: shareOf(f.recent, t.recentCount), before: shareOf(f.earlier, t.earlierCount),
    examples: f.examples ?? [], specimen: f.specimen ?? null,
  }))
  const hues: MoverRow[] = t.hues.filter(x => x.name !== 'Neutral').map(x => ({
    name: x.name, now: x.recent, before: x.earlier,
    recent: Math.round(x.recent * t.recentCount), earlier: Math.round(x.earlier * t.earlierCount), examples: x.examples ?? [], hex: x.hex ?? null,
  }))
  return {
    // One new site is not a trend: a face rises only once two use it (as in the headline).
    // and a face only one site has ever used is a single site, not a share worth listing.
    fonts: split(fonts, new Set(h.font ? [h.font.name] : []), r => count(r).recent >= 2, r => count(r).recent >= 2 || count(r).earlier >= 2),
    hues: split(hues, new Set(h.colour ? [h.colour.up.name, h.colour.down.name] : []), () => true),
  }
}
