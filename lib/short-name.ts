// lib/short-name.ts
// What to call a site in small places: grid cards, the site panel, its /site
// page, the feed and the Pro page all use siteName, so a site has one name
// everywhere. No server imports: grid cards use it in the browser.

/**
 * What to call a site in a title or a post. Page titles are often taglines
 * ("Selected work", "Home", "Build AI that works."), so the cut title is used
 * only when it plausibly names the site: one of its words appears in the
 * address, or the address's name appears in it. Otherwise, the domain.
 */
export function siteName(title: string, url: string): string {
  const name = shortName(title)
  let host = ''
  try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, '') } catch { return name }
  const label = host.split('.').slice(0, -1).join('').replace(/[^a-z0-9]/g, '')
  const compact = name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
  const words = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length >= 3)
  // A name is short (three words at most) and not a sentence; a match in the
  // host counts, a match only in the path ("drum-pad") does not.
  const shape = name.length <= 32 && name.trim().split(/\s+/).length <= 3 && !/[.!?]$/.test(name)
  const fits = shape && ((label.length >= 3 && compact.includes(label)) || words.some(w => host.includes(w)))
  return fits ? name.replace(/^www\./i, '') : host
}

/** A page title cut to the name before its tagline. */
export function shortName(title: string): string {
  const cut = title.split(/\s+[—–|·:-]\s+|:\s+/)[0].trim()
  return cut.length >= 2 ? cut : title
}

