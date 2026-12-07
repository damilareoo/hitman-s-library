// lib/pro-offer.ts
//
// The Pro offer opens beside the control that was locked, not on another page.
// Any control calls openProOffer with what the visitor just tried to do; the
// host (components/pro-offer.tsx, mounted once in the layout) shows the card
// under that control and takes the payment in place.
//
// Signed out, the controls offer a free try instead, through sign-in. Refine
// and History keep their state in the URL, so the round trip lands on the same
// search or tab by itself. Watch remembers its site here for half an hour.
'use client'

import { track } from '@/lib/analytics'

export type ProSurface = 'refine' | 'history' | 'watch'
export const PRO_OFFER_EVENT = 'hl:pro-offer'

export interface ProOfferDetail {
  surface: ProSurface
  /** One line about what they just did: "Refine found 14 sites in your palette." */
  title: string
  /** The control pressed: the card hangs from it. */
  anchor?: Element | null
  /** Run once the account turns Pro, e.g. watch the site they asked to. */
  onPro?: () => void
}

export function openProOffer(detail: ProOfferDetail) {
  window.dispatchEvent(new CustomEvent<ProOfferDetail>(PRO_OFFER_EVENT, { detail }))
}

/** Counted once per surface per page view: a locked control was met. */
const seen = new Set<string>()
export function lockSeen(surface: ProSurface, signedIn: boolean) {
  const key = surface + signedIn
  if (seen.has(key)) return
  seen.add(key)
  track('pro_lock_seen', { surface: signedIn ? surface : `${surface}-signed-out` })
}

export function tryUsed(surface: ProSurface) {
  track('pro_try_used', { surface })
}

// ── Watch, across the sign-in round trip ────────────────────────────────────

const INTENT_KEY = 'hl:pro-intent'
const INTENT_MS = 30 * 60 * 1000

export function rememberWatch(siteId: number) {
  try { localStorage.setItem(INTENT_KEY, JSON.stringify({ siteId, at: Date.now() })) } catch { /* storage unavailable */ }
}

/** True once, if this site was being watched when sign-in began. */
export function takeWatch(siteId: number): boolean {
  try {
    const raw = localStorage.getItem(INTENT_KEY)
    if (!raw) return false
    const it = JSON.parse(raw) as { siteId?: number; at?: number }
    if (it.siteId !== siteId) return false
    localStorage.removeItem(INTENT_KEY)
    return typeof it.at === 'number' && Date.now() - it.at < INTENT_MS
  } catch { return false }
}
