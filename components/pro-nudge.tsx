'use client'

// components/pro-nudge.tsx
//
// The Pro nudge: the Membership card's moment, made personal. It drops from
// the header's Pro word like the Digest popover drops from Digest. The mark
// is built from the colours of the sites this visitor opened (topped up from
// the newest sites), so the first thing Pro shows them is their own taste:
// it gathers, sorts, takes a lens on hover, and a square dragged out copies
// its colour. Opened by components/nudge.tsx; gallery.tsx mounts it.

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { motion } from 'motion/react'
import { X } from '@phosphor-icons/react'
import { ProMark } from '@/components/pro-mark'
import { BTN, CARD } from '@/components/member-card'
import { MENU } from '@/lib/motion'
import { openedSites } from '@/lib/nudge'

export function ProNudge({ onClose }: { onClose: (how: 'dismissed' | 'clicked') => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const ids = useRef(openedSites().slice(-40).reverse()).current
  // Phones can't hover; say what works there.
  const canHover = useRef(typeof window === 'undefined' || matchMedia('(hover: hover)').matches).current

  // The popover contract: Esc or a click outside closes it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose('dismissed') }
    const onDown = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose('dismissed') }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [onClose])

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-label="Hitman’s Library Pro"
      {...MENU}
      style={{ transformOrigin: 'top right' }}
      className={CARD.shell + ' fixed z-[60] top-14 right-3 left-3 sm:left-auto sm:right-4 sm:w-[360px] shadow-[0_24px_56px_-20px_rgba(0,0,0,0.35)]'}
    >
      <div className={CARD.head + ' pr-1'}>
        <span>Membership</span>
        <button type="button" onClick={() => onClose('dismissed')} aria-label="Close" className={BTN.icon}>
          <X className="w-3.5 h-3.5" weight="bold" />
        </button>
      </div>
      <div className="px-4 pt-4 pb-4 grid gap-3">
        <ProMark ids={ids.length ? ids : undefined} label={ids.length ? 'Pro, built from the colours of the sites you opened' : undefined} />
        <div className="grid gap-1">
          <p className={CARD.title}>{ids.length ? 'Built from the sites you opened' : 'Every style in the library'}</p>
          <p className={CARD.body}>{canHover ? 'Hover' : 'Touch it'} to look closer. Drag a square out to copy it. Pro searches the whole library by colour and font like this.</p>
        </div>
      </div>
      <div className={CARD.foot}>
        <button type="button" onClick={() => onClose('dismissed')} className={CARD.footBtn}>Not now</button>
        <Link href="/pro" onClick={() => onClose('clicked')} className={BTN.primary + ' ml-auto mr-1'}>See Pro</Link>
      </div>
    </motion.div>
  )
}
