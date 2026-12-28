'use client'

// components/nudge.tsx
//
// Decides when to nudge; shows nothing itself. It asks the header to open one
// of the cards that already live there (NUDGE_EVENT, handled in gallery.tsx):
//   - pro: the Pro card under the header's Pro word, its mark built from the
//     colours of the sites they opened. For everyone not on Pro, signed in or
//     not, once they have opened three sites in this visit and the site panel
//     is closed again. Closing it holds it back for the rest of the visit only.
//   - email: the Digest popover, tuned to the sites they opened or hearted.
//     Signed-in members only, on a deep scroll down the grid, at least a
//     minute after the Pro card; closing it holds it back for two weeks.
// The rules live in lib/nudge.ts › pickNudge. Home grid only. `?nudge=pro`
// or `?nudge=email` opens one at once, for previews.

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { useAccount } from '@/lib/account-client'
import { track } from '@/lib/analytics'
import { OPENED_EVENT, markShown, pickNudge, requestNudge } from '@/lib/nudge'

const SCREENS = 3

function hearts(): number {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem('hl:favorites') || '[]')
    return Array.isArray(parsed) ? parsed.length : 0
  } catch {
    return 0
  }
}

// A site's panel lives at /site/<name> (older links: ?site=).
const paneOpen = () => location.pathname.startsWith('/site/') || new URLSearchParams(location.search).has('site')

export function Nudges() {
  const pathname = usePathname()
  const onGrid = pathname === '/'
  const account = useAccount()
  const depth = useRef(0)

  // Preview: ?nudge=pro or ?nudge=email opens that card once the header is ready.
  useEffect(() => {
    const forced = new URLSearchParams(location.search).get('nudge')
    if (forced === 'pro' || forced === 'email') {
      const t = setTimeout(() => requestNudge(forced), 600)
      return () => clearTimeout(t)
    }
  }, [])

  useEffect(() => {
    if (account.status === 'loading' || !onGrid) return
    const tryNudge = () => {
      const kind = pickNudge({
        signedIn: account.status === 'signed-in',
        pro: Boolean(account.pro),
        deep: depth.current >= SCREENS,
        paneOpen: paneOpen(),
        hearts: hearts(),
      })
      if (!kind) return false
      markShown(kind)
      track('nudge_shown', { surface: kind })
      requestNudge(kind)
      return true
    }
    // Coalesced to one check a frame: tryNudge reads storage, and a fling
    // fires dozens of scroll events a second.
    let frame = 0
    let pending: Element | null = null
    const onScroll = (e: Event) => {
      pending = e.target instanceof Element ? e.target : document.scrollingElement
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0
        if (!pending) return
        depth.current = Math.max(depth.current, pending.scrollTop / innerHeight)
        tryNudge()
      })
    }
    // A site was opened: its panel is open now, so wait for it to close
    // before showing anything.
    let watch: ReturnType<typeof setInterval> | undefined
    const onOpened = () => {
      clearInterval(watch)
      let ticks = 0
      watch = setInterval(() => {
        if (++ticks > 600 || (!paneOpen() && (tryNudge() || true))) clearInterval(watch)
      }, 1000)
    }
    tryNudge()
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener(OPENED_EVENT, onOpened)
    return () => {
      clearInterval(watch)
      cancelAnimationFrame(frame)
      document.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener(OPENED_EVENT, onOpened)
    }
  }, [onGrid, account.status, account.pro])

  return null
}
