import { describe, expect, test } from 'bun:test'
import { headAsGet, withoutBody } from './head'

describe('headAsGet', () => {
  test('a HEAD becomes the same GET, headers kept', () => {
    const get = headAsGet(new Request('https://hitmanslibrary.xyz/pro', { method: 'HEAD', headers: { 'user-agent': 'checker' } }))
    expect(get?.method).toBe('GET')
    expect(get?.url).toBe('https://hitmanslibrary.xyz/pro')
    expect(get?.headers.get('user-agent')).toBe('checker')
  })
  test('anything else is left alone', () => {
    expect(headAsGet(new Request('https://hitmanslibrary.xyz/'))).toBeNull()
    expect(headAsGet(new Request('https://hitmanslibrary.xyz/api/a', { method: 'POST', body: '{}' }))).toBeNull()
  })
})

describe('withoutBody', () => {
  test('same status and headers, no body', async () => {
    const res = withoutBody(new Response('<html>', { status: 404, headers: { 'content-type': 'text/html', 'cache-control': 'public' } }))
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toBe('text/html')
    expect(res.headers.get('cache-control')).toBe('public')
    expect(await res.text()).toBe('')
  })
})
