// lib/bachs/use-checkout.ts
//
// Checkout from anywhere on the site: a session our server makes for your
// account, opened in Bachs' overlay over the page you're on (or its hosted
// page, if the overlay can't load). After payment it waits for the webhook,
// so the account turns Pro without a reload. Used by the /pro card and the
// Pro offer that opens beside a locked control.
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAccount, openSignIn, ACCOUNT_EVENT } from '@/lib/account-client'
import { loadBachs, onBachsEvent } from '@/lib/bachs/client'
import { track } from '@/lib/analytics'
import type { Plan } from '@/data/price-groups'

export type CheckoutPhase = 'idle' | 'opening' | 'finishing' | 'failed'
export type { Plan }

export function useCheckout(surface: string) {
  const { status, pro, lifetime, billing } = useAccount()
  const [phase, setPhase] = useState<CheckoutPhase>('idle')
  // The last lifetime seat went while this page was open: stays true.
  const [soldOut, setSoldOut] = useState(false)

  // After payment, ask who is signed in until the webhook has landed.
  const finishing = useCallback(() => {
    setPhase('finishing')
    let tries = 0
    const t = window.setInterval(() => {
      window.dispatchEvent(new Event(ACCOUNT_EVENT))
      if (++tries > 15) window.clearInterval(t)
    }, 1500)
  }, [])

  // Only the card that opened the overlay answers its events.
  const mine = useRef(false)
  useEffect(() => onBachsEvent(type => {
    if (!mine.current) return
    if (type === 'checkout.completed') { mine.current = false; track('upgraded', { surface }); finishing() }
    if (type === 'checkout.closed' || type === 'checkout.failed' || type === 'checkout.expired') { mine.current = false; setPhase(p => (p === 'opening' ? 'idle' : p)) }
  }), [surface, finishing])

  // The account turned Pro: the wait is over.
  useEffect(() => { if (pro) setPhase('idle') }, [pro])

  const manage = useCallback(async () => {
    const res = await fetch('/api/billing/portal', { method: 'POST' }).catch(() => null)
    const body = res?.ok ? await res.json() : null
    if (body?.url) window.location.href = body.url
  }, [])

  const open = useCallback(async (interval: Plan) => {
    if (status !== 'signed-in') return openSignIn('join')
    setPhase('opening')
    track('checkout_opened', { interval, surface })
    try {
      const [B, res] = await Promise.all([
        loadBachs().catch(() => null),
        fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ interval }) }),
      ])
      if (res.status === 409) {
        const { error } = await res.json().catch(() => ({})) as { error?: string }
        if (error === 'sold-out') { setSoldOut(true); setPhase('idle'); return }
        // Already lifetime: reload the account, and the card says so.
        if (error === 'already-lifetime') { setPhase('idle'); window.dispatchEvent(new Event(ACCOUNT_EVENT)); return }
        // A subscription that's past due: fix the card in the portal, don't buy twice.
        setPhase('idle'); return manage()
      }
      if (!res.ok) throw new Error(String(res.status))
      const { checkoutUrl } = await res.json() as { checkoutUrl: string }
      // No overlay (blocked script, old browser): the same checkout as a page.
      if (!B) { window.location.href = checkoutUrl; return }
      mine.current = true
      await B.Checkout.open({ checkoutUrl })
    } catch {
      setPhase('failed')
    }
  }, [status, surface, manage])

  return { phase, soldOut, open, manage, finishing, pro, lifetime: Boolean(lifetime), billing: Boolean(billing), status }
}
