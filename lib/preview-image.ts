// lib/preview-image.ts
// Image URLs the panel's preview asks for, shared with the gallery so a card
// hover can warm the exact picture the panel will open on.
import { isOwnMedia } from './media'

/**
 * q must be 75. Next 16 validates quality against `images.qualities`, which
 * defaults to [75], and anything else is a 400 INVALID_IMAGE_OPTIMIZE_REQUEST.
 * Only our own captures go through the optimizer; anything else is as-is.
 */
export function optimized(url: string, width: number): string {
  if (!isOwnMedia(url)) return url
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`
}

/** The underlay only has to suggest the page through a 14px blur. */
export const BLUR_WIDTH = 640

/** Fetch and decode the panel's first picture before it is asked for. */
export function warmUnderlay(url: unknown) {
  if (typeof url !== 'string' || !url || typeof Image === 'undefined') return
  const img = new Image()
  img.decoding = 'async'
  img.src = optimized(url, BLUR_WIDTH)
}
