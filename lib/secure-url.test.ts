import { expect, test } from 'bun:test'
import { cleanImageUrl, toHttps } from './secure-url'

test('upgrades http', () => {
  expect(toHttps('http://a.com/x.png')).toBe('https://a.com/x.png')
})

test('decodes entities left in scraped image URLs', () => {
  expect(cleanImageUrl('https://images.prismic.io/v/a.jpg?auto=format%2Ccompress&amp;w=2400&amp;h=1260'))
    .toBe('https://images.prismic.io/v/a.jpg?auto=format%2Ccompress&w=2400&h=1260')
  expect(cleanImageUrl('http://gob.earth/a.png')).toBe('https://gob.earth/a.png')
  expect(cleanImageUrl('')).toBe(null)
  expect(cleanImageUrl(null)).toBe(null)
})
