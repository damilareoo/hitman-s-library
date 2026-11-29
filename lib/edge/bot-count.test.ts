import { expect, test } from 'bun:test'
import { botPath } from './bot-count'

const u = (p: string) => new URL('https://hitmanslibrary.xyz' + p)

test('counts pages and crawler files only', () => {
  expect(botPath('GET', u('/pro'))).toBe('/pro')
  expect(botPath('GET', u('/robots.txt'))).toBe('/robots.txt')
  expect(botPath('GET', u('/manifest.webmanifest'))).toBeNull()
  expect(botPath('GET', u('/api/designs'))).toBeNull()
  expect(botPath('POST', u('/pro'))).toBeNull()
})

test('Next prefetches and client navigations are not page loads', () => {
  expect(botPath('GET', u('/about?_rsc=abc'))).toBeNull()
  expect(botPath('GET', u('/about'), new Headers({ rsc: '1' }))).toBeNull()
  expect(botPath('GET', u('/about'), new Headers({ 'next-router-prefetch': '1' }))).toBeNull()
})
