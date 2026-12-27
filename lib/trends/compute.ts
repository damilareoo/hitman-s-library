// lib/trends/compute.ts
//
// Trends: what the newest sites do differently from the ones before them.
// The last 30 days of additions against everything added earlier, so a rise
// is a real rise. System fallback faces (Georgia, SFMono…) are not design
// choices and never count. Each typeface and colour row brings three of the
// newest sites that show it, so a trend can be seen, not just read. Pure; the
// loader feeds it one row per site.
import { hsl } from '@/lib/pro/palette'
import { hexToOklab } from '@/lib/tokens/color'

export interface TrendSite { id?: number; slug?: string; thumb?: string | null; capture?: string | null; addedAt: string; fonts: string[]; headingFonts?: string[]; colors: string[]; kind: string }
export interface Example { slug: string; thumb: string | null }
/** A real capture of a site using a typeface, to crop its top (where headings usually sit). */
export interface Specimen { slug: string; image: string; heading: boolean }
export interface Share { recent: number; earlier: number }
/** One site in the colour census: its most vivid colour, or its ground when it has none. */
export interface Sliver { slug: string; hex: string; vivid: boolean; family: string | null }
export interface TrendRow { name: string; recent: number; earlier: number; examples: Example[]; specimen?: Specimen | null }
export interface Trends {
  recentCount: number
  earlierCount: number
  serif: Share
  dark: Share
  /** Counts of sites using each face (not shares). */
  fonts: TrendRow[]
  /** Shares of sites by accent family; hex is a real accent from the family, for search. */
  hues: (TrendRow & { hex: string | null })[]
  /** Every site as one sliver of its colour, ordered by hue: this month's, then the ones before. */
  census: { recent: Sliver[]; earlier: Sliver[] }
  /** When the first site was added: the issue number counts months from it. */
  firstAt: string | null
}

export { isSystemFont, isSerif } from '@/lib/tokens/font-kind'
import { isSerif } from '@/lib/tokens/font-kind'
import { familyName, familyKey } from '@/lib/font-name'

/**
 * A site's typefaces as readable names, one per family: junk, icon fonts and
 * system faces dropped, spellings of one family ("suisseIntl", "Suisse Intl")
 * merged under the name the library sees most.
 */
function cleanFonts(sites: TrendSite[]) {
  const seen = new Map<string, Map<string, number>>()
  const named = sites.map(s => {
    const pick = (list: string[] = []) => {
      const out = new Map<string, string>()
      for (const raw of list) {
        const n = familyName(raw)
        if (!n) continue
        const k = familyKey(n)
        out.set(k, n)
      }
      return out
    }
    const fonts = pick(s.fonts), heading = pick(s.headingFonts)
    for (const [k, n] of fonts) { const m = seen.get(k) ?? new Map(); m.set(n, (m.get(n) ?? 0) + 1); seen.set(k, m) }
    return { s, fonts, heading }
  })
  // The common spelling wins; ties go to the one with spaces and capitals.
  const label = new Map([...seen].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1] || (b[0].match(/[\sA-Z]/g)?.length ?? 0) - (a[0].match(/[\sA-Z]/g)?.length ?? 0))[0][0]]))
  return named.map(({ s, fonts, heading }) => ({
    ...s,
    fonts: [...fonts.keys()].map(k => label.get(k)!),
    headingFonts: [...heading.keys()].filter(k => fonts.has(k)).map(k => label.get(k)!),
  }))
}

const FAMILIES: [string, number][] = [['Red', 10], ['Orange', 45], ['Yellow', 70], ['Green', 160], ['Teal', 195], ['Blue', 250], ['Purple', 290], ['Pink', 340], ['Red', 360]]
/** The typical shade of each family, for picking a representative real accent. */
const TYPICAL: Record<string, string> = { Red: '#d9412b', Orange: '#e8862a', Yellow: '#e2b52a', Green: '#3f9d5a', Teal: '#2a9d9a', Blue: '#2f6be0', Purple: '#7a4fd6', Pink: '#d65a9a' }
const dist = (a: string, b: string) => { const x = hexToOklab(a), y = hexToOklab(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) }

export function hueFamily(hex: string): string {
  const [h, s, l] = hsl(hex)
  if (s < 0.25 || l < 0.12 || l > 0.92) return 'Neutral'
  return FAMILIES.find(([, upTo]) => h < upTo)?.[0] ?? 'Red'
}

/** A site's accent: its most saturated colour that isn't near black or white. */
function accentOf(colors: string[]): string | null {
  let best: string | null = null, bestS = 0.25
  for (const c of colors) { const [, s, l] = hsl(c); if (l > 0.12 && l < 0.92 && s > bestS) { best = c; bestS = s } }
  return best
}

const share = (n: number, of: number) => (of ? n / of : 0)

/**
 * The census: each site as a sliver of its accent, ordered round the colour
 * wheel from red (pinks wrap back to sit after purple), then the sites with
 * no vivid colour at the end as their own ground, dark to light.
 */
export function censusOf(list: TrendSite[]): Sliver[] {
  const rows = list.filter(x => x.slug).map(x => {
    const a = accentOf(x.colors)
    return { slug: x.slug!, hex: (a ?? x.colors[0] ?? '#808080').toLowerCase(), vivid: Boolean(a), family: a ? hueFamily(a) : null }
  })
  const key = (r: Sliver) => { const [h, , l] = hsl(r.hex); return r.vivid ? (h + 20) % 360 : 1000 + l }
  return rows.sort((a, b) => key(a) - key(b) || a.slug.localeCompare(b.slug))
}

export function computeTrends(sites: TrendSite[], now = new Date()): Trends {
  const cutoff = now.getTime() - 30 * 864e5
  const clean = cleanFonts(sites)
  const recent = clean.filter(s => new Date(s.addedAt).getTime() > cutoff)
  const earlier = clean.filter(s => new Date(s.addedAt).getTime() <= cutoff)
  const count = <K extends string>(list: TrendSite[], keys: (s: TrendSite) => K[]) => {
    const m = new Map<K, number>()
    for (const s of list) for (const k of new Set(keys(s))) m.set(k, (m.get(k) ?? 0) + 1)
    return m
  }
  // Newest first, so examples are the latest sites showing each trend.
  const newest = [...recent].sort((x, y) => y.addedAt.localeCompare(x.addedAt))
  const examplesOf = (keys: (s: TrendSite) => string[], name: string): Example[] =>
    newest.filter(x => x.slug && keys(x).includes(name)).slice(0, 3).map(x => ({ slug: x.slug!, thumb: x.thumb ?? null }))
  const table = (keys: (s: TrendSite) => string[], asShare: boolean, top: number): TrendRow[] => {
    const r = count(recent, keys), e = count(earlier, keys)
    return [...new Set([...r.keys(), ...e.keys()])]
      .map(name => ({ name, recent: asShare ? share(r.get(name) ?? 0, recent.length) : r.get(name) ?? 0, earlier: asShare ? share(e.get(name) ?? 0, earlier.length) : e.get(name) ?? 0, examples: examplesOf(keys, name) }))
      .sort((a, b) => b.recent - a.recent || b.earlier - a.earlier)
      .slice(0, top)
  }
  // A capture to crop for a face: newest first, a site that sets its headings
  // in it before one that only uses it somewhere, from the whole library
  // (most of this month's additions only have a share image).
  const byNewest = [...clean].sort((x, y) => y.addedAt.localeCompare(x.addedAt))
  const specimenOf = (name: string): Specimen | null => {
    const withCapture = byNewest.filter(x => x.slug && x.capture && x.fonts.includes(name))
    const hit = withCapture.find(x => x.headingFonts.includes(name)) ?? withCapture[0]
    return hit ? { slug: hit.slug!, image: hit.capture!, heading: hit.headingFonts.includes(name) } : null
  }
  const pct = (pred: (s: TrendSite) => boolean): Share => ({
    recent: share(recent.filter(pred).length, recent.length),
    earlier: share(earlier.filter(pred).length, earlier.length),
  })
  const family = (x: TrendSite) => { const a = accentOf(x.colors); return a ? [hueFamily(a)] : [] }
  return {
    recentCount: recent.length,
    earlierCount: earlier.length,
    census: { recent: censusOf(recent), earlier: censusOf(earlier) },
    firstAt: clean.reduce<string | null>((m, x) => (!m || x.addedAt < m ? x.addedAt : m), null),
    serif: pct(x => x.fonts.some(isSerif)),
    dark: pct(x => Boolean(x.colors[0]) && hsl(x.colors[0])[2] < 0.3),
    // Every face more than one site uses (or any new one), for the movers.
    fonts: table(x => x.fonts, false, 60)
      .filter(f => f.recent >= 1 || f.earlier >= 2)
      .map(f => ({ ...f, specimen: specimenOf(f.name) })),
    // A real accent from the family, the one nearest its typical shade, so the
    // search it opens finds the family rather than one odd tint of it.
    hues: table(family, true, 9).map(row => {
      const accents = clean.map(x => accentOf(x.colors)).filter((c): c is string => Boolean(c) && hueFamily(c!) === row.name)
      const typical = TYPICAL[row.name]
      const hex = typical && accents.length ? accents.reduce((best, c) => (dist(c, typical) < dist(best, typical) ? c : best)) : null
      return { ...row, hex }
    }),
  }
}
