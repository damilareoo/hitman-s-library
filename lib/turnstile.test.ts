import { expect, test } from 'bun:test'
import { verifyTurnstile } from './turnstile'

const ok = (success: boolean) =>
  (async () => new Response(JSON.stringify({ success }))) as unknown as typeof fetch

test('off when no secret is set', async () => {
  expect(await verifyTurnstile('', '1.2.3.4', '')).toBe(true)
})

test('rejects a missing token without calling Cloudflare', async () => {
  let called = false
  const f = (async () => { called = true; return new Response('{}') }) as unknown as typeof fetch
  expect(await verifyTurnstile('', '1.2.3.4', 's', f)).toBe(false)
  expect(called).toBe(false)
})

test('follows Cloudflare', async () => {
  expect(await verifyTurnstile('t', '1.2.3.4', 's', ok(true))).toBe(true)
  expect(await verifyTurnstile('t', '1.2.3.4', 's', ok(false))).toBe(false)
})

test('fails closed when Cloudflare is unreachable', async () => {
  const f = (async () => { throw new Error('down') }) as unknown as typeof fetch
  expect(await verifyTurnstile('t', '1.2.3.4', 's', f)).toBe(false)
})
