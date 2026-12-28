import { expect, test } from 'bun:test'
import { copiedMessage, fontFamilyLine, hexValue } from './copy'

test('hex values are normalised to lowercase six-digit with a hash', () => {
  expect(hexValue('#ABC')).toBe('#aabbcc')
  expect(hexValue('1A2B3C')).toBe('#1a2b3c')
  expect(hexValue(' #0f0f0fcc ')).toBe('#0f0f0fcc')
  expect(hexValue('oklch(50% 0.1 20)')).toBe('oklch(50% 0.1 20)')
})

test('a typeface copies as a font-family line with a fallback by role', () => {
  expect(fontFamilyLine('Inter')).toBe('font-family: "Inter", sans-serif;')
  expect(fontFamilyLine('JetBrains Mono', 'mono')).toBe('font-family: "JetBrains Mono", monospace;')
  expect(fontFamilyLine('"Playfair Display"', 'heading')).toBe('font-family: "Playfair Display", sans-serif;')
})

test('build-tool names copy as the real family', () => {
  expect(fontFamilyLine('__Inter_f367f3')).toBe('font-family: "Inter", sans-serif;')
  expect(fontFamilyLine('Geist-2834beb400d960cd')).toBe('font-family: "Geist", sans-serif;')
})

test('generic families are keywords, never quoted', () => {
  expect(fontFamilyLine('system-ui')).toBe('font-family: system-ui;')
  expect(fontFamilyLine('ui-monospace', 'mono')).toBe('font-family: ui-monospace;')
  expect(fontFamilyLine('monospace', 'mono')).toBe('font-family: monospace;')
})

test('quotes inside a name cannot break the declaration', () => {
  expect(fontFamilyLine('Bad"Name')).toBe('font-family: "BadName", sans-serif;')
})

test('the announcement names what was copied', () => {
  expect(copiedMessage('#aabbcc')).toBe('Copied #aabbcc')
})
