// lib/read/site-page.ts
// What a site's own page (/site/plastic.audio) tells search engines and link
// cards: name, kind, its palette in plain hex, its typefaces, and a cropped
// image. Built from stored rows only; the panel still loads the full detail.
import { cache } from 'react'
import { getSql } from '@/lib/db'
import { liveCapture } from '@/lib/media'
import { resolveSite } from '@/lib/read/resolve-site'
import { getSiteDetail } from '@/lib/read/site-detail'
import { nameColors } from '@/lib/tokens/roles'
import { kitFonts } from '@/lib/tokens/files'
import { displayKind, UNSORTED } from '@/lib/categories'
import { getDomain } from '@/lib/get-domain'
import { fontName } from '@/lib/font-name'
import { siteName, shortName } from '@/lib/short-name'

export { siteName, shortName }

export interface SitePage {
  id: string
  /** The name alone: "Cotool", not "Cotool — AI SOC and Agent-Native SIEM". */
  name: string
  slug: string
  title: string
  url: string
  domain: string
  kind: string | null
  image: string | null
  addedAt: string
  /** Named palette, background and text first. */
  colors: { name: string; role: string; hex: string }[]
  fonts: { role: string; family: string }[]
}

const toHttps = (u: unknown) => (typeof u === 'string' && u ? u.replace(/^http:\/\//, 'https://') : null)

/** One lookup per request, shared by the metadata and the page body. */
export const loadSitePage = cache(async (slug: string): Promise<SitePage | null> => {
  const resolved = await resolveSite(slug).catch(() => null)
  if (!resolved) return null
  const id = Number(resolved.id)
  const [detail, rows] = await Promise.all([
    getSiteDetail(id),
    getSql()`SELECT ds.kind, ds.thumbnail_optimized_url, ds.thumbnail_url, xc.image_url AS card_url FROM design_sources ds LEFT JOIN site_cards xc ON xc.source_id = ds.id WHERE ds.id = ${id}`,
  ])
  if (!detail) return null
  const row: any = rows[0] ?? {}
  const colors = nameColors(detail.colors).map(c => ({ name: c.name, role: c.role, hex: c.hex }))
  const fonts = kitFonts(detail).map(f => ({ role: f.role, family: f.family }))
  return {
    id: resolved.id,
    slug: resolved.slug,
    name: siteName(resolved.title, detail.url),
    title: resolved.title,
    url: detail.url,
    domain: getDomain(detail.url),
    kind: row.kind && row.kind !== UNSORTED ? displayKind(row.kind) : null,
    // Our card first (the capture on its own colour), then what the site had.
    image: toHttps(liveCapture(row.card_url)) ?? toHttps(row.thumbnail_optimized_url) ?? toHttps(row.thumbnail_url) ?? detail.screenshot_url,
    addedAt: detail.created_at,
    colors,
    fonts,
  }
})

/** "Background #0b0b0c, text #f4f4f5, accent #5e6ad2. Set in Inter." */
export function describeSite(s: SitePage): string {
  const by = (r: string) => s.colors.find(c => c.role === r)?.hex
  const parts: string[] = []
  const roles = (['background', 'text', 'accent'] as const).map(r => [r, by(r)] as const).filter(([, h]) => h)
  if (roles.length) parts.push(roles.map(([r, h]) => `${r} ${h}`).join(', ').replace(/^./, c => c.toUpperCase()) + '.')
  const families = [...new Set(s.fonts.map(f => fontName(f.family)))]
  if (families.length) parts.push(`Set in ${families.slice(0, 2).join(' and ')}.`)
  return parts.join(' ')
}
