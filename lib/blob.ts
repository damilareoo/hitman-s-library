// lib/blob.ts
//
// Where the app saves the images it makes (captures, thumbnails, clips).
// New files go to the Cloudflare R2 bucket bound as MEDIA and are served from
// media.hitmanslibrary.xyz. Vercel blocked the old Blob store in December
// 2026, so its plain-fetch client stays only as a fallback for runs that have
// no bucket binding (local scripts with a token) and to delete old files.
import { MEDIA_ORIGIN } from '@/lib/media'

const API = 'https://vercel.com/api/blob'
const API_VERSION = '12'

/** The slice of an R2 bucket binding this file uses. */
export interface MediaBucket {
  put(key: string, value: BodyInit | Uint8Array | ArrayBuffer, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>
  delete(keys: string | string[]): Promise<void>
}

interface Opts { token?: string; fetch?: typeof fetch; bucket?: MediaBucket | null }

/** The MEDIA bucket when running inside the Worker, otherwise null. */
async function mediaBucket(o: Opts): Promise<MediaBucket | null> {
  if (o.bucket !== undefined) return o.bucket
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const env = getCloudflareContext().env as unknown as { MEDIA?: MediaBucket }
    return env.MEDIA ?? null
  } catch {
    return null
  }
}

function auth(o: Opts) {
  const token = o.token ?? process.env.BLOB_READ_WRITE_TOKEN
  if (!token) throw new Error('BLOB_READ_WRITE_TOKEN is not configured')
  return { authorization: `Bearer ${token}`, 'x-api-version': API_VERSION }
}

export async function put(
  pathname: string,
  body: BodyInit | Uint8Array,
  options: { access: 'public'; contentType?: string },
  o: Opts = {},
): Promise<{ url: string; pathname: string }> {
  const bucket = await mediaBucket(o)
  if (bucket) {
    // Every name carries a timestamp, so a file never changes once written.
    await bucket.put(pathname, body as BodyInit, {
      httpMetadata: { contentType: options.contentType, cacheControl: 'public, max-age=31536000, immutable' },
    })
    return { url: `${MEDIA_ORIGIN}/${pathname}`, pathname }
  }
  const headers: Record<string, string> = { ...auth(o), 'x-vercel-blob-access': options.access }
  if (options.contentType) headers['x-content-type'] = options.contentType
  const res = await (o.fetch ?? fetch)(`${API}/?${new URLSearchParams({ pathname })}`, { method: 'PUT', headers, body: body as BodyInit })
  if (!res.ok) throw new Error(`blob put ${pathname} → ${res.status}`)
  return res.json() as Promise<{ url: string; pathname: string }>
}

export async function del(urlOrUrls: string | string[], o: Opts = {}): Promise<void> {
  const urls = Array.isArray(urlOrUrls) ? urlOrUrls : [urlOrUrls]
  const ours = urls.filter(u => u.startsWith(MEDIA_ORIGIN + '/'))
  const old = urls.filter(u => !u.startsWith(MEDIA_ORIGIN + '/'))
  if (ours.length) {
    const bucket = await mediaBucket(o)
    if (!bucket) throw new Error('MEDIA bucket is not bound')
    await bucket.delete(ours.map(u => u.slice(MEDIA_ORIGIN.length + 1)))
  }
  if (!old.length) return
  const res = await (o.fetch ?? fetch)(`${API}/delete`, {
    method: 'POST', headers: { ...auth(o), 'content-type': 'application/json' }, body: JSON.stringify({ urls: old }),
  })
  if (!res.ok) throw new Error(`blob delete → ${res.status}`)
}
