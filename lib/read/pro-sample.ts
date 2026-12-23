// lib/read/pro-sample.ts
// Live data for the Pro page's examples: this month's strongest trend finding,
// and a palette search run on today's library for a few set colours (the
// Refine demo). The colours are fixed so the demo shows Pro working without
// opening Pro search to everyone.
import { getSql } from '@/lib/db'
import { driftBetween, isConfirmedRedesign } from '@/lib/drift'
import { liveCapture } from '@/lib/media'
import { fontName } from '@/lib/font-name'
import { trendsCached } from '@/lib/trends/load'
import { strongestFinding } from '@/lib/email/trends-briefing'
import { searchIndexCached } from '@/lib/search/load'
import { searchIndex } from '@/lib/search/search'
import { cleanTitle } from '@/lib/clean-title'
import { siteSlug } from '@/lib/site-slug'
import { shortName } from '@/lib/short-name'
import { DEMO_COLOURS } from '@/lib/search/demo-colours'


export interface DemoSite { slug: string; name: string; image: string }
export interface DemoColour { hex: string; name: string; total: number; sites: DemoSite[] }
/** A real redesign the library caught: what the colours and type became. */
export interface DemoRedesign {
  slug: string
  name: string
  /** When the new look was found (ISO). */
  at: string
  before: { colors: string[]; fonts: string[] }
  after: { colors: string[]; fonts: string[]; capture: string | null }
}
export interface ProSample { trends: string[]; demo: DemoColour[]; redesign: DemoRedesign | null }

const PER_COLOUR = 6


export async function loadDemo(): Promise<DemoColour[]> {
  const index = await searchIndexCached()
  const runs = DEMO_COLOURS.map(c => ({ ...c, ids: searchIndex(index, { palette: [c.hex], font: '', contrast: null, empty: false }) }))
  const wanted = [...new Set(runs.flatMap(r => r.ids.slice(0, PER_COLOUR * 2)))]
  if (!wanted.length) return []
  const rows = await getSql()`
    SELECT id, source_url, source_name, COALESCE(thumbnail_optimized_url, screenshot_url) AS image
    FROM design_sources WHERE id = ANY(${wanted}) AND COALESCE(thumbnail_optimized_url, screenshot_url) IS NOT NULL`
  const byId = new Map((rows as any[]).map(r => [Number(r.id), r]))
  return runs.map(r => ({
    hex: r.hex,
    name: r.name,
    total: r.ids.length,
    sites: r.ids.map(id => byId.get(id)).filter(Boolean).slice(0, PER_COLOUR)
      .map((s: any) => ({ slug: siteSlug(s.source_url), name: shortName(cleanTitle(s.source_name, s.source_url), s.source_url), image: s.image as string })),
  })).filter(c => c.sites.length >= 3)
}

const hexes = (p: unknown): string[] =>
  (Array.isArray(p) ? p : []).map((c: any) => String(c?.hex ?? '').toLowerCase()).filter(h => /^#[0-9a-f]{6}$/.test(h))
const families = (t: unknown): string[] =>
  [...new Set((Array.isArray(t) ? t : []).map((x: any) => fontName(String(x?.fontFamily ?? ''))).filter(f => f.length > 1))]

/**
 * The clearest redesign on record from the last ninety days: a confirmed one
 * (lib/drift.ts) where the typeface changed name and most of the palette
 * turned over. One query for every site with two or more checks.
 */
export async function loadRedesign(): Promise<DemoRedesign | null> {
  const rows = await getSql()`
    SELECT eh.site_id, eh.captured_at, eh.screenshot_url, eh.palette, eh.typography, eh.screenshot_hash,
           ds.source_url, ds.source_name
    FROM extraction_history eh JOIN design_sources ds ON ds.id = eh.site_id
    WHERE eh.site_id IN (SELECT site_id FROM extraction_history GROUP BY 1 HAVING count(*) >= 2)
      AND ds.screenshot_url IS NOT NULL
    ORDER BY eh.site_id, eh.captured_at, eh.id` as any[]
  const since = Date.now() - 90 * 86_400_000
  let best: { score: number; r: DemoRedesign } | null = null
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i]
    if (a.site_id !== b.site_id || new Date(b.captured_at).getTime() < since) continue
    const pa = Array.isArray(a.palette) ? a.palette : [], pb = Array.isArray(b.palette) ? b.palette : []
    const ta = Array.isArray(a.typography) ? a.typography : [], tb = Array.isArray(b.typography) ? b.typography : []
    const d = driftBetween({ palette: pa, typography: ta, screenshotHash: a.screenshot_hash }, { palette: pb, typography: tb, screenshotHash: b.screenshot_hash })
    if (!isConfirmedRedesign(d)) continue
    const before = { colors: hexes(pa).slice(0, 6), fonts: families(ta).slice(0, 2) }
    const after = { colors: hexes(pb).slice(0, 6), fonts: families(tb).slice(0, 2), capture: liveCapture(b.screenshot_url) }
    // A rename (Lausanne → TWK Lausanne) is not a new face.
    const newFace = after.fonts.some(f => !before.fonts.some(g => g.toLowerCase().includes(f.toLowerCase()) || f.toLowerCase().includes(g.toLowerCase())))
    if (!newFace || before.colors.length < 3 || after.colors.length < 3) continue
    // Show only the faces that changed: one kept on both sides is not news.
    const kept = (f: string, list: string[]) => list.some(g => g.toLowerCase() === f.toLowerCase())
    const gone = before.fonts.filter(f => !kept(f, after.fonts)), came = after.fonts.filter(f => !kept(f, before.fonts))
    if (gone.length && came.length) { before.fonts = gone; after.fonts = came }
    const score = d.paletteTurnover + (after.capture ? 0.2 : 0)
    if (!best || score > best.score) {
      best = { score, r: { slug: siteSlug(b.source_url), name: shortName(cleanTitle(b.source_name, b.source_url), b.source_url), at: new Date(b.captured_at).toISOString(), before, after } }
    }
  }
  return best?.r ?? null
}

export async function loadProSample(): Promise<ProSample> {
  const [trends, demo, redesign] = await Promise.all([
    trendsCached().then(t => { const f = strongestFinding(t); return f ? [f] : [] }).catch(() => [] as string[]),
    loadDemo().catch(() => [] as DemoColour[]),
    loadRedesign().catch(() => null),
  ])
  return { trends, demo, redesign }
}
