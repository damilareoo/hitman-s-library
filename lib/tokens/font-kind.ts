// lib/tokens/font-kind.ts
// What kind of typeface a family name is. System fallbacks (Georgia, SFMono,
// sans-serif…) are not choices a site made; serif and mono are read from the
// name, the way designers say them.
const SYSTEM = /^(sfmono|sf mono|sf pro|menlo|monaco|consolas|courier|georgia|times|times new roman|arial|helvetica|helvetica neue|system-ui|-apple-system|blinkmacsystemfont|segoe ui|roboto|ui-monospace|ui-sans-serif|ui-serif|monospace|sans-serif|serif|cursive|fantasy|liberation|dejavu|andale mono|ms sans serif|lucida|apple color emoji|noto color emoji)/i
const SERIFS = /serif|playfair|garamond|georgia|times|fraunces|newsreader|lora|merriweather|baskerville|caslon|cormorant|crimson|tiempos|sectra|canela|domaine|ogg|recoleta|editorial|didot|bodoni|freight|lyon|spectral|literata|source serif|pt serif|ibm plex serif|gt alpina|reckless|signifier|epicene|tobias|financier|noe display|ivar|gt super|saol|kepler|minion|mercury|chronicle|plantin|sabon/i

export const isSystemFont = (font: string) => SYSTEM.test(font.trim())
export const isSerif = (font: string) => !isSystemFont(font) && SERIFS.test(font) && !/sans/i.test(font)
export const isMono = (font: string) => !isSystemFont(font) && /mono|code|courier/i.test(font)
export const isSans = (font: string) => !isSystemFont(font) && !isSerif(font) && !isMono(font)

/**
 * Values the extractor read as a font family that are not typefaces at all:
 * CSS that leaked in (`var(--font-body)`, `sans-serif}}body{font`, a selector),
 * form-field and script names (countryCode, shopId), generic words (sans,
 * mono, font), icon and maths fonts (webflow-icons, KaTeX_AMS) and the
 * `… Fallback` faces build tools generate.
 */
const NOT_FONT_WORDS = /^(true|false|null|undefined|inherit|initial|unset|font|fonts|sans|serif|mono|script|props|unicode|adaptive|countrycode|postalcode|shopid|easestandard|fontsans|basesans|brandbody|body|heading|display|text)$/i
const ICON_OR_MATHS = /(^katex_|icons?$|icon-?font|^icomoon|^fontawesome|^font awesome|^material (icons|symbols)|^glyphicons|^dashicons|^fontello|^remixicon|^bootstrap-icons|^swiper-icons|^judgemestar|emoji$)/i
export function isNotAFont(raw: string): boolean {
  const s = (raw ?? '').trim().replace(/^["']|["']$/g, '')
  if (s.length < 2) return true
  if (/[(){};:!*>,.\/=]/.test(s.replace(/\.(?=\d)/g, '')) && !/^[\w\s.'&-]+$/.test(s)) return true
  if (/^\./.test(s) || /\bvar\(/.test(s)) return true
  if (/\bfallback$/i.test(s)) return true
  return NOT_FONT_WORDS.test(s) || ICON_OR_MATHS.test(s)
}
