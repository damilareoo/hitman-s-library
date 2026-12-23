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
