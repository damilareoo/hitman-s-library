// lib/trends/highlights.ts
// The three free trends as data, so the page can show each one rather than
// say it: the typeface spreading fastest, the accent colours that rose and
// fell, and the serif and dark-page shares. The email's sentences are written
// from the same picks (lib/email/trends-briefing.ts), so the two never disagree.
// Pure; works on the cached report, so it costs no extra query.
import type { Example, Share, Specimen, Trends } from './compute'

export interface Move { now: number; before: number }
export interface FontHighlight extends Move { name: string; examples: Example[]; specimen: Specimen | null }
export interface HueHighlight extends Move { name: string; hex: string | null; examples: Example[] }
export interface Highlights {
  /** A face used by at least two new sites, gaining share. */
  font: FontHighlight | null
  /** The family that rose most and the one that fell most. */
  colour: { up: HueHighlight; down: HueHighlight } | null
  serif: Share
  dark: Share
}

const shareOf = (n: number, of: number) => (of ? n / of : 0)

export function highlights(t: Trends): Highlights {
  const rising = t.fonts
    .filter(f => f.recent >= 2)
    .map(f => ({ name: f.name, now: shareOf(f.recent, t.recentCount), before: shareOf(f.earlier, t.earlierCount), examples: (f.examples ?? []).slice(0, 3), specimen: f.specimen ?? null }))
    .sort((a, b) => (b.now - b.before) - (a.now - a.before))[0]
  const hues = t.hues
    .filter(h => h.name !== 'Neutral')
    .map(h => ({ name: h.name, hex: h.hex ?? null, now: h.recent, before: h.earlier, examples: (h.examples ?? []).slice(0, 3) }))
  const d = (h: Move) => h.now - h.before
  const up = [...hues].sort((a, b) => d(b) - d(a))[0]
  const down = [...hues].sort((a, b) => d(a) - d(b))[0]
  return {
    font: rising && d(rising) > 0.01 ? rising : null,
    colour: up && down && d(up) > 0.01 ? { up, down } : null,
    serif: t.serif,
    dark: t.dark,
  }
}
