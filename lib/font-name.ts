// lib/font-name.ts
// The name a person should read for a font. Sites often ship fonts under
// build-tool names: Next.js writes `__favoritMono_f9aea8`, Framer and others
// `Geist-2834beb400d960cd` or `typefolder-font-471220555`. The stored name
// stays as it is (the type specimen loads the font by it); this is only for
// labels and for matching what someone types.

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
