import { expect, test } from 'bun:test'
import { fontName } from './font-name'

test('build-tool names read as the font', () => {
  expect(fontName('__favoritMono_f9aea8')).toBe('Favorit Mono')
  expect(fontName('__ttNormsPro_6479f4')).toBe('TT Norms Pro')
  expect(fontName('__Inter_f367f3')).toBe('Inter')
  expect(fontName('__abcArizonaFlareFont_498f8e')).toBe('ABC Arizona Flare')
  expect(fontName('__abcRoomFont_38b1ae')).toBe('ABC Room')
  expect(fontName('__helveticaNeue_469822')).toBe('Helvetica Neue')
  expect(fontName('__ivyPresto_6eafe2')).toBe('Ivy Presto')
  expect(fontName('fontSeasonSans')).toBe('Season Sans')
  expect(fontName('suisseIntl')).toBe('Suisse Intl')
  expect(fontName('Geist-2834beb400d960cd')).toBe('Geist')
  expect(fontName('Paper Mono-71990c7b62f844cf')).toBe('Paper Mono')
  expect(fontName('STK Bureau Serif-a92c1ca5f7c25ad6')).toBe('STK Bureau Serif')
  expect(fontName('typefolder-font-471220555')).toBe('Typefolder')
})

test('ordinary names are left alone', () => {
  for (const f of ['Inter', 'Instrument Serif', 'PP Neue Montreal', 'Söhne', 'GT America Mono', 'Helvetica Neue']) expect(fontName(f)).toBe(f)
  expect(fontName('"Geist"')).toBe('Geist')
  expect(fontName('IBM Plex Sans')).toBe('IBM Plex Sans')
})

test('a weight is not part of the name', () => {
  expect(fontName('Die Grotesk D Regular')).toBe('Die Grotesk D')
  expect(fontName('Matter Medium')).toBe('Matter')
  expect(fontName('Inter Tight')).toBe('Inter Tight')
  expect(fontName('Bold')).toBe('Bold')
})

test('familyName: one readable name per typeface, or null when it is not one', async () => {
  const { familyName, familyKey } = await import('./font-name')
  // Not typefaces: leaked CSS, field names, generic words, icon and maths fonts, fallbacks, system faces.
  for (const junk of ['sans-serif)))', 'var(--font-body-family)', 'sans-serif!important} .ch2 .ch2-container *', '.product-grid-view-zoom-out--details span',
    'KaTeX_SansSerif', 'KaTeX_AMS', 'webflow-icons', 'swiper-icons', 'oke-widget-icons', 'JudgemeStar', 'countryCode', 'shopId', 'sans', 'mono', 'font',
    'body Fallback', 'Apple Color Emoji', 'SFMono-Regular', 'Sf Pro Display', 'Courier New', 'ui-monospace', 'Georgia']) expect(familyName(junk)).toBe(null)
  // The cut and licence notes are not part of the name.
  expect(familyName('Inter Variable')).toBe('Inter')
  expect(familyName('InterVariable')).toBe('Inter')
  expect(familyName('Saans VF')).toBe('Saans')
  expect(familyName('Raveo Variable Variable')).toBe('Raveo')
  expect(familyName('ABC Laica Mono Unlicensed Trial')).toBe('ABC Laica Mono')
  expect(familyName('Test Untitled Sans')).toBe('Untitled Sans')
  expect(familyName('Season Mix-TRIAL Regular')).toBe('Season Mix')
  expect(familyName('SuisseIntlMono-Regular-WebXL')).toBe('Suisse Intl Mono')
  expect(familyName('TWK Lausanne 400')).toBe('TWK Lausanne')
  // Real names survive.
  for (const f of ['Fragment Mono', 'Alliance No. 2', 'Unica 77 LL', 'PP Neue Montreal', 'Instrument Serif']) expect(familyName(f)).toBe(f)
  expect(familyName('fragmentMono')).toBe('Fragment Mono')
  expect(familyKey('Suisse Intl')).toBe(familyKey('SuisseIntl'))
})
