// lib/copy.ts
// What a click on a swatch or a typeface name puts on the clipboard, and the
// one way the site copies anything. Pure formatting lives here so it can be
// tested; the feedback (the in-place "Copied", the sound, the announcement)
// lives in useCopy (lib/use-copied.ts).
import { fontName } from './font-name'

/** Families CSS knows by keyword. Quoting one turns it into a font name that does not exist. */
const GENERIC = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'math', 'emoji', 'fangsong',
  'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded',
  '-apple-system', 'blinkmacsystemfont',
])

const FALLBACK: Record<string, string> = {
  mono: 'monospace',
  heading: 'sans-serif',
  body: 'sans-serif',
}

/** "#ABC" → "#aabbcc", "1a2b3c" → "#1a2b3c". Anything that is not a hex comes back as given. */
export function hexValue(raw: string): string {
  const s = (raw ?? '').trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{3}$/.test(s)) return '#' + s.split('').map(c => c + c).join('')
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(s)) return '#' + s
  return (raw ?? '').trim()
}

/** One family, quoted the way CSS wants it. */
function family(raw: string): string {
  const bare = (raw ?? '').replace(/^["']|["']$/g, '').trim()
  if (GENERIC.has(bare.toLowerCase())) return bare.toLowerCase()
  // The name a person would type: build-tool hashes (__Inter_f367f3) do not
  // exist outside the site that shipped them.
  const name = fontName(bare).replace(/["\\]/g, '')
  return `"${name}"`
}

/**
 * The line a typeface name copies: `font-family: "Inter", sans-serif;`.
 * The fallback follows the role, and a generic family stands alone.
 */
export function fontFamilyLine(raw: string, role = 'body'): string {
  const first = family(raw)
  const fallback = FALLBACK[role] ?? 'sans-serif'
  const stack = first === fallback || GENERIC.has(first) ? first : `${first}, ${fallback}`
  return `font-family: ${stack};`
}

/** The words a screen reader hears after a copy. */
export function copiedMessage(what: string): string {
  return `Copied ${what}`
}

/** Writes to the clipboard; false when the browser refuses (permissions, insecure context). */
export async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
