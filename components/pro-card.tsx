// components/pro-card.tsx
//
// The membership card on /pro: the Pro mark, one promise, the plan switch
// with one large price under it (components/plan-picker.tsx), and one
// action. What Pro does is shown, not listed, in the proof cards beside
// it (components/pro-extras.tsx). On desktop this card stays pinned while
// those scroll. Checkout is a session our server made for your account;
// Bachs' overlay takes the payment (or its hosted page, if the overlay
// can't load).
'use client'

import { useEffect, useState } from 'react'
import { ArrowRight } from '@phosphor-icons/react'
import { ProMark } from '@/components/pro-mark'
import { CARD, BTN } from '@/components/member-card'
import { useCheckout } from '@/lib/bachs/use-checkout'
import { DEFAULT_PLAN, type Plan } from '@/data/price-groups'
import { PlanPicker, PlanPrice, plansFor, useLifetimeSeats } from '@/components/plan-picker'
import { track } from '@/lib/analytics'

/**
 * `preview` (the design system page): no analytics, and the action goes to /pro instead of checkout.
 * `seatsLeft`: founding lifetime seats, read with the page (null when unknown).
 */
export function ProCard({ preview = false, seatsLeft: initialSeats }: { preview?: boolean; seatsLeft?: number | null } = {}) {
  const [plan, setPlan] = useState<Plan>(DEFAULT_PLAN)
  const { phase, soldOut, open, manage, finishing, pro, lifetime, billing, status } = useCheckout('pro-page')
  const seatsLeft = useLifetimeSeats(initialSeats, !preview)
  const plans = plansFor(seatsLeft, soldOut)

  // Lifetime sold out under them: fall back to yearly, and say so below.
  useEffect(() => { if (!plans.includes(plan)) setPlan(DEFAULT_PLAN) }, [plans.length, plan]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (preview) return
    track('pricing_viewed')
    // Back from the hosted page after paying: wait for the webhook the same way.
    if (new URLSearchParams(location.search).has('welcome')) finishing()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function getPro() {
    if (preview) { window.location.href = '/pro'; return }
    void open(plan)
  }

  return (
    <div className="w-full">
      <section className={CARD.shell + ' shadow-[0_28px_70px_-28px_rgba(0,0,0,0.35)]'}>
        <div className={CARD.head}>
          <span>Membership</span>
          {pro && <span className={CARD.proPill}>{lifetime ? 'Lifetime' : 'Active'}</span>}
        </div>

        <ProMark />
        <div className="px-4 pt-1 pb-4">
          <h1 className="text-[20px] font-[630] tracking-[-0.025em] leading-[1.2] text-ink text-balance">
            {pro || phase === 'finishing' ? (pro ? (lifetime ? "You're Pro for good. Thanks for backing the library." : "You're Pro. Thanks for backing the library.") : 'Finishing up…') : 'Every style in the library, ready to build with.'}
          </h1>

          {/* Bought lifetime while a subscription still runs: one line, so it isn't billed again. */}
          {pro && lifetime && billing && (
            <p className="mt-4 text-[12.5px] leading-[1.45] text-ink-3">Your subscription still renews. Cancel it in Manage subscription.</p>
          )}

          {!pro && (
            <>
              <div className="mt-5 grid gap-3">
                <PlanPicker plan={plan} onChange={setPlan} plans={plans} />
                <PlanPrice plan={plan} seatsLeft={seatsLeft} />
              </div>
              <p className="mt-3 text-[12.5px] leading-[1.45] text-ink-3 text-pretty">Your site requests are reviewed first.</p>
              {phase === 'failed' && <p role="status" className="mt-2 text-[12.5px] text-error-ink">Checkout didn&apos;t open. Try again.</p>}
              {soldOut && <p role="status" className="mt-2 text-[12.5px] text-ink-3">Lifetime just sold out. Yearly is still open.</p>}
            </>
          )}
        </div>

        <div className={CARD.foot + ' pl-4 pr-2'}>
          {pro ? (
            <>
              <span className={CARD.meta}>{lifetime && !billing ? 'One payment, nothing renews' : 'Everything here is yours'}</span>
              {billing && <button onClick={manage} className={CARD.footBtn + ' ml-auto'}>Manage subscription</button>}
            </>
          ) : (
            <>
              <span className={CARD.meta}>{plan === 'lifetime' ? 'One payment' : 'Cancel any time'} · <a href="/terms" className="underline underline-offset-2 hover:text-ink">Terms</a></span>
              <button
                onClick={getPro} disabled={phase === 'opening' || phase === 'finishing'}
                className={BTN.primary + ' ml-auto'}
              >
                {phase === 'opening' ? 'Opening…' : status === 'signed-in' ? <>Get Pro <ArrowRight className="w-3.5 h-3.5" weight="bold" /></> : <>Sign in to get Pro <ArrowRight className="w-3.5 h-3.5" weight="bold" /></>}
              </button>
            </>
          )}
        </div>
      </section>
      {!pro && <p className="mt-3 text-center text-[12.5px] text-ink-4">Browsing, hearts and sets stay free.</p>}
    </div>
  )
}
