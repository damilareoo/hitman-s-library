// lib/read/pro-sample.ts
// Live data for the Pro page's examples: this month's strongest trend finding,
// and a palette search run on today's library for a few set colours (the
// Refine demo). The colours are fixed so the demo shows Pro working without
// opening Pro search to everyone.
import { getSql } from '@/lib/db'
import { trendsCached } from '@/lib/trends/load'
import { findings } from '@/lib/email/trends-briefing'
import { searchIndexCached } from '@/lib/search/load'
import { searchIndex } from '@/lib/search/search'
import { cleanTitle } from '@/lib/clean-title'
import { siteSlug } from '@/lib/site-slug'

export const DEMO_COLOURS = [
  { hex: '#ff4f00', name: 'Vermilion' },
  { hex: '#2f5bff', name: 'Cobalt' },
  { hex: '#1f8a4c', name: 'Green' },
  { hex: '#f2c94c', name: 'Yellow' },
  { hex: '#7c3aed', name: 'Violet' },
] as const

export interface DemoSite { slug: string; name: string; image: string }
export interface DemoColour { hex: string; name: string; total: number; sites: DemoSite[] }
export interface ProSample { trends: string[]; demo: DemoColour[] }

const PER_COLOUR = 6

/** "Funner | Professional…" → "Funner": the name before a title's separator. */
export function shortName(title: string, url = ''): string {
  const name = title.split(/\s+[|·—–:-]\s+/)[0].trim()
  // A page title, not a name ("Homepage"): the address reads better.
  if (!name || /^(home|homepage|home page|index|welcome|untitled)$/i.test(name)) {
    try { return new URL(url).hostname.replace(/^www\./, '') } catch { return name || title }
  }
  return name
}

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

export async function loadProSample(): Promise<ProSample> {
  const [trends, demo] = await Promise.all([
    trendsCached().then(findings).catch(() => [] as string[]),
    loadDemo().catch(() => [] as DemoColour[]),
  ])
  return { trends, demo }
}
