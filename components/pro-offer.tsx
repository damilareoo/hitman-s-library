'use client'

// components/pro-offer.tsx
//
// The Pro offer beside a locked control. Someone has used their free try and
// pressed again: the Membership card drops from that control, says what they
// just did, and takes the payment in Bachs' overlay over the same page. When
// the webhook lands the account turns Pro, the card says so, and the locked
// view fills in behind it. Mounted once in the layout; opened through
// lib/pro-offer.ts. The checkout lives here, not in the card, so closing the
// card mid-payment still finishes the job.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, X } from '@phosphor-icons/react'
import { ProMark } from '@/components/pro-mark'
import { BTN, CARD } from '@/components/member-card'
import { MENU } from '@/lib/motion'
import { openedSites } from '@/lib/nudge'
import { track } from '@/lib/analytics'
import { useCheckout, type Interval } from '@/lib/bachs/use-checkout'
import { DEFAULT_INTERVAL, PRICES } from '@/data/price-groups'
import { PRO_OFFER_EVENT, type ProOfferDetail } from '@/lib/pro-offer'

const NAME: Record<ProOfferDetail['surface'], string> = { refine: 'Refine', history: 'History', watch: 'redesign alerts' }
const W = 360
const GAP = 8

type Place = { top?: number; bottom?: number; left: number; origin: string }

function placeFor(anchor: Element | null | undefined): Place {
  const vw = window.innerWidth, vh = window.innerHeight
  if (!anchor) return { top: 64, left: Math.max(12, vw - W - 16), origin: 'top right' }
  const r = anchor.getBoundingClientRect()
  // Right edges line up with the control, kept inside the screen.
  const left = Math.min(Math.max(12, r.right - W), Math.max(12, vw - W - 12))
  // Below the control if the card fits there, else above it.
  return r.bottom + GAP + 440 <= vh || r.top < vh / 2
    ? { top: Math.min(r.bottom + GAP, vh - 120), left, origin: 'top right' }
    : { bottom: vh - r.top + GAP, left, origin: 'bottom right' }
}

export function ProOfferHost() {
  const [offer, setOffer] = useState<ProOfferDetail | null>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [interval, setInterval_] = useState<Interval>(DEFAULT_INTERVAL)
  const { phase, open, pro } = useCheckout(offer?.surface ?? 'offer')
  const pending = useRef<(() => void) | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const ids = useRef<number[]>([])

  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<ProOfferDetail>).detail
      ids.current = openedSites().slice(-40).reverse()
      pending.current = d.onPro ?? null
      setOffer(d)
      track('pro_offer_opened', { surface: d.surface })
    }
    window.addEventListener(PRO_OFFER_EVENT, onOpen)
    return () => window.removeEventListener(PRO_OFFER_EVENT, onOpen)
  }, [])

  useLayoutEffect(() => {
    if (!offer) return setPlace(null)
    const put = () => setPlace(placeFor(offer.anchor))
    put()
    window.addEventListener('resize', put)
    return () => window.removeEventListener('resize', put)
  }, [offer])

  // Paid: do what they asked for, say so, then step aside.
  useEffect(() => {
    if (!pro) return
    const run = pending.current
    pending.current = null
    run?.()
    const t = window.setTimeout(() => setOffer(null), 2400)
    return () => window.clearTimeout(t)
  }, [pro])

  const busy = phase === 'opening' || phase === 'finishing'
  const close = useCallback(() => { if (!busy) setOffer(null) }, [busy])

  // The popover contract: Esc or a click outside closes it. Not while the
  // overlay is up: its clicks land outside this card.
  useEffect(() => {
    if (!offer || busy) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    const onDown = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close() }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  }, [offer, busy, close])

  const save = Math.round((1 - PRICES.year / (PRICES.month * 12)) * 100)
  const name = offer ? NAME[offer.surface] : ''

  return (
    <AnimatePresence>
      {offer && place && (
        <motion.div
          key="pro-offer"
          ref={ref}
          role="dialog"
          aria-label="Hitman’s Library Pro"
          {...MENU}
          style={{ transformOrigin: place.origin, top: place.top, bottom: place.bottom, left: place.left }}
          className={CARD.shell + ' fixed z-[70] w-[360px] max-sm:!left-3 max-sm:w-[calc(100vw-24px)] shadow-[0_24px_56px_-20px_rgba(0,0,0,0.35)]'}
        >
          <div className={CARD.head + ' pr-1'}>
            <span>Membership</span>
            <button type="button" onClick={close} disabled={busy} aria-label="Close" className={BTN.icon}>
              <X className="w-3.5 h-3.5" weight="bold" />
            </button>
          </div>
          <div className="px-4 pt-4 pb-4 grid gap-3">
            <ProMark ids={ids.current.length ? ids.current : undefined} label={ids.current.length ? 'Pro, built from the colours of the sites you opened' : undefined} />
            <div className="grid gap-1" aria-live="polite">
              <p className={CARD.title}>{pro ? 'You’re Pro.' : phase === 'finishing' ? 'Finishing up…' : offer.title}</p>
              <p className={CARD.body}>
                {pro
                  ? `${name[0].toUpperCase() + name.slice(1)} is open, with everything else in Pro. Thanks for backing the library.`
                  : `You’ve used your free try. Pro keeps ${name} open, with History, redesign alerts, monthly trends and the library in your AI tools.`}
              </p>
            </div>
            {!pro && (
              <div className="flex items-end justify-between gap-3">
                <p className="flex items-baseline gap-1">
                  <span className="text-[22px] font-[640] tracking-[-0.03em] text-ink">${PRICES[interval] / 100}</span>
                  <span className="text-[13px] text-ink-3">/ {interval === 'month' ? 'month' : 'year'}</span>
                </p>
                <div role="radiogroup" aria-label="Billing" className="flex gap-1.5 pb-0.5">
                  {(['month', 'year'] as const).map(i => (
                    <button key={i} type="button" role="radio" aria-checked={interval === i} onClick={() => setInterval_(i)} className={BTN.chip(interval === i)}>
                      {i === 'month' ? 'Monthly' : `Yearly −${save}%`}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {phase === 'failed' && <p role="status" className="text-[12.5px] text-error-ink">Checkout didn&apos;t open. Try again.</p>}
          </div>
          <div className={CARD.foot}>
            {pro ? (
              <button type="button" onClick={() => setOffer(null)} className={BTN.primary + ' ml-auto mr-1'}>Done</button>
            ) : (
              <>
                <button type="button" onClick={close} disabled={busy} className={CARD.footBtn}>Not now</button>
                <button type="button" onClick={() => void open(interval)} disabled={busy} className={BTN.primary + ' ml-auto mr-1'}>
                  {phase === 'opening' ? 'Opening…' : phase === 'finishing' ? 'Finishing up…' : <>Get Pro <ArrowRight className="w-3.5 h-3.5" weight="bold" /></>}
                </button>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
