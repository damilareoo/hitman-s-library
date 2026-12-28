// lib/font-name.ts
// The name a person should read for a font. Sites often ship fonts under
// build-tool names: Next.js writes `__favoritMono_f9aea8`, Framer and others
// `Geist-2834beb400d960cd` or `typefolder-font-471220555`. The stored name
// stays as it is (the type specimen loads the font by it); this is only for
// labels and for matching what someone types.
import { isNotAFont, isSystemFont } from '@/lib/tokens/font-kind'

// Foundry prefixes that read in capitals (Dinamo's ABC, Grilli's GT, Pangram's PP…).
const FOUNDRY = /^(abc|gt|pp|tt|nb|ff|ft|sf|stk|bdo|ibm|ks)(?=[A-Z])/

/** "__favoritMono_f9aea8" → "Favorit Mono"; "Geist-2834beb400d960cd" → "Geist". */
export function fontName(raw: string): string {
  let s = (raw ?? '').replace(/^["']|["']$/g, '').trim()
  if (!s) return s
  const nextFont = /^__(.+?)(?:_Fallback)?_[0-9a-f]{6}$/i.exec(s)
  if (nextFont) s = nextFont[1]
  s = s
    .replace(/[-_ ](?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f]?)[0-9a-f]{8,}$/i, '')   // -2834beb400d960cd
    .replace(/[-_]\d{6,}$/, '')                                                // -471220555
    .replace(/[-_]?(?:Font)$/i, '')                                            // abcRoomFont
  if (!/\s/.test(s)) {
    // A variable named after the font: fontSeasonSans → Season Sans.
    s = s.replace(/^font(?=[A-Z])/, '')
    // A foundry prefix written in lowercase: ttNorms → TT Norms, abcRoom → ABC Room.
    s = s.replace(FOUNDRY, m => m.toUpperCase())
    s = s.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^([A-Z]{2,3})(?=[A-Z][a-z])/, '$1 ')
  }
  s = s.replace(/\s{2,}/g, ' ').trim()
  // A weight in the family name ("Matter Regular") is not part of the name.
  if (/\s/.test(s)) s = s.replace(/\s+(regular|book|roman|normal|medium|light|semibold|semi bold|bold)$/i, '')
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : raw
}

/**
 * A typeface as a person would name it, for counting and labels: the readable
 * name without the cut ("Inter Variable", "Saans VF" → Inter, Saans) or a
 * licence note ("ABC Diatype Trial", "Test Untitled Sans"). Null when the
 * value is not a typeface choice at all: junk, an icon font, or a system face.
 */
export function familyName(raw: string): string | null {
  if (!raw || isNotAFont(raw) || isSystemFont(raw)) return null
  let s = fontName(raw)
  s = s.replace(/^test\s+/i, '')
  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/[\s-]+(variable|var|vf|web xl|webxl|web|trial|unlicensed|app|regular|book|buch|roman|normal|medium|light|thin|semibold|semi bold|bold|[1-9]00)$/i, '')
      .replace(/(?<=[a-z]{3})variable$/i, '')
      .trim()
  }
  s = s.replace(/-+$/, '').trim()
  if (!s || isNotAFont(s) || isSystemFont(s)) return null
  return s
}

/** One key for the spellings of one family: "Suisse Intl", "suisseIntl", "SuisseIntl". */
export const familyKey = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, '')
