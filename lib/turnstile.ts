// lib/turnstile.ts
//
// Cloudflare Turnstile: proof a person sent the site request form.
// The site key is public by design; the secret lives only on the Worker.

export const TURNSTILE_SITE_KEY = '0x4AAAAAAGyMsGQJfXQfj1Ix'

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/**
 * True when Cloudflare confirms the token. With no secret set (local dev,
 * tests) the check is off, so the form still works there.
 */
export async function verifyTurnstile(
  token: string,
  ip: string,
  secret = process.env.TURNSTILE_SECRET_KEY,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (!secret) return true
  if (!token || token.length > 2048) return false
  try {
    const body = new FormData()
    body.append('secret', secret)
    body.append('response', token)
    if (ip && ip !== 'unknown') body.append('remoteip', ip)
    const res = await fetcher(VERIFY_URL, { method: 'POST', body })
    if (!res.ok) return false
    const data = (await res.json()) as { success?: boolean }
    return data.success === true
  } catch {
    return false
  }
}
