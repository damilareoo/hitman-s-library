'use client'

// components/nudge.tsx
//
// Decides when to nudge; shows nothing itself. Once a visitor has scrolled
// about three screens down the grid, it asks the header to open one of the
// cards that already live there (NUDGE_EVENT, handled in gallery.tsx):
//   - email: the Digest popover, tuned to the sites they opened or hearted.
//   - pro: the Pro card under the header's Pro word, its mark built from the
//     colours of the sites they opened. Never for Pro members.
// Signed-in free members only: signed-out visitors get the join wall in the
// grid instead (components/join-wall.tsx). At most one per visit. The digest
// comes first for someone new; Pro on a later visit or once the digest is
// settled. Closing the Pro card hides it for a day, the digest for two
// weeks. `?nudge=pro` or `?nudge=email` opens one at once, for previews.

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { useAccount } from '@/lib/account-client'
import { track } from '@/lib/analytics'
import {
  markShown, nudgeState, openedSites, requestNudge, returning, shownThisVisit, type NudgeKind,
} from '@/lib/nudge'

const SCREENS = 3

function hearts(): number {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem('hl:favorites') || '[]')
    return Array.isArray(parsed) ? parsed.length : 0
  } catch {
    return 0
  }
}

export function Nudges() {
  const pathname = usePathname()
  const onGrid = pathname === '/'
  const account = useAccount()
  const visitStart = useRef(0)
  const depth = useRef(0)

  // Preview: ?nudge=pro or ?nudge=email opens that card once the header is ready.
  useEffect(() => {
    visitStart.current = Date.now()
    const forced = new URLSearchParams(location.search).get('nudge')
    if (forced === 'pro' || forced === 'email') {
      const t = setTimeout(() => requestNudge(forced), 600)
      return () => clearTimeout(t)
    }
  }, [])

  useEffect(() => {
    if (account.status === 'loading' || !onGrid) return
    const decide = (): NudgeKind | null => {
      // Signed-out visitors get the join wall in the grid instead (join-wall.tsx).
      if (account.status === 'signed-out') return null
      const now = Date.now()
      const s = nudgeState()
      const taste = openedSites().length + hearts()
      if (!s.emailDone && now >= (s.emailUntil ?? 0) && taste > 0) return 'email'
      const digestSettled = s.emailDone || (s.emailUntil ?? 0) > now
      if (!account.pro && now >= (s.proUntil ?? 0) && (digestSettled || returning(s, visitStart.current))) return 'pro'
      return null
    }
    const onScroll = (e: Event) => {
      if (shownThisVisit()) return
      const el = e.target instanceof Element ? e.target : document.scrollingElement
      if (!el) return
      depth.current = Math.max(depth.current, el.scrollTop / innerHeight)
      if (depth.current < SCREENS) return
      const kind = decide()
      if (!kind) return
      markShown(kind)
      track('nudge_shown', { surface: kind })
      requestNudge(kind)
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', onScroll, { capture: true })
  }, [onGrid, account.status, account.pro])

  return null
}
