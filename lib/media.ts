// lib/media.ts
// Where our own images live. Captures and thumbnails are moving from Vercel
// Blob to Cloudflare R2 (served from media.hitmanslibrary.xyz); both count as
// "ours" while old links stay valid, so the optimizer and capture checks treat
// them the same.
export const MEDIA_HOST = 'media.hitmanslibrary.xyz'
export const MEDIA_ORIGIN = `https://${MEDIA_HOST}`
const BLOB_HOST = '.public.blob.vercel-storage.com'

export function isOwnMedia(url: string | null | undefined): boolean {
  if (!url) return false
  try {
    const h = new URL(url).hostname
    return h === MEDIA_HOST || h.endsWith(BLOB_HOST)
  } catch { return false }
}

/**
 * A capture that no longer exists. Vercel blocked our Blob store in December
 * 2026 (every URL answers 403); current captures were moved to R2, but older
 * History snapshots kept their Blob URLs and those images are gone. Treat them
 * as "no capture" rather than showing a broken image.
 */
export function liveCapture(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).hostname.endsWith(BLOB_HOST) ? null : url
  } catch { return null }
}
