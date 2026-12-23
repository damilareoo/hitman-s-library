// lib/short-name.ts
// A site's name for small places (grid cards, the Pro demo): the part of its
// page title before a separator. The full title stays in the site panel.

/** "Funner | Professional…" → "Funner": the name before a title's separator. */
export function shortName(title: string, url = ''): string {
  const name = title.split(/\s+[|·—–:-]\s+/)[0].trim()
  // A page title, not a name ("Homepage"): the address reads better.
  if (!name || /^(home|homepage|home page|index|welcome|untitled)$/i.test(name)) {
    try { return new URL(url).hostname.replace(/^www\./, '') } catch { return name || title }
  }
  return name
}
