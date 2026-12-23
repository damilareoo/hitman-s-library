import { expect, test } from 'bun:test'
import { shortName } from '@/lib/short-name'

test('a site title shortens to its name', () => {
  expect(shortName('Funner | Professional design tools')).toBe('Funner')
  expect(shortName('Sol · Your work, focused')).toBe('Sol')
  expect(shortName('Giant Particle — Design Studio for Startups')).toBe('Giant Particle')
  expect(shortName('basement.studio')).toBe('basement.studio')
  expect(shortName('Watts Pet - Real Meat')).toBe('Watts Pet')
  expect(shortName('Homepage', 'https://www.fleet.co/')).toBe('fleet.co')
})
