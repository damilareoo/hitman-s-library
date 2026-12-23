import { expect, test } from 'bun:test'
import { siteName, shortName } from '@/lib/short-name'

test('a title cuts to the name before its tagline', () => {
  expect(shortName('Funner | Professional design tools')).toBe('Funner')
  expect(shortName('Giant Particle — Design Studio for Startups')).toBe('Giant Particle')
  expect(shortName('Poetry Camera: the instant camera that prints poems')).toBe('Poetry Camera')
})

test('a site has one name: its own, or its address when the title is a tagline', () => {
  expect(siteName('Odin | SPV and fund administration', 'https://www.joinodin.com/')).toBe('Odin')
  expect(siteName('Watts Pet - Real Meat', 'https://wattspet.com/')).toBe('Watts Pet')
  expect(siteName('Superintelligence for work', 'https://sanalabs.com/')).toBe('sanalabs.com')
  expect(siteName('Security Awareness and Developer Training', 'https://anagramsecurity.com/')).toBe('anagramsecurity.com')
  expect(siteName('Homepage', 'https://www.fleet.co/')).toBe('fleet.co')
})
