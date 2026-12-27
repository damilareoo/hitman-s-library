// components/pro-card.tsx
//
// The Pro offer: one card in the member-card language. One price for
// everyone, in US dollars, a Monthly / Yearly / Lifetime choice
// (components/plan-picker.tsx), and one action. Checkout is a session our
// server made for your account; Bachs' overlay takes the payment (or its
// hosted page, if the overlay can't load).
'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, CaretDown } from '@phosphor-icons/react'
import { ProMark } from '@/components/pro-mark'
import { CARD, BTN, ICON } from '@/components/member-card'
import { useCheckout } from '@/lib/bachs/use-checkout'
import { DEFAULT_PLAN, type Plan } from '@/data/price-groups'
import { PlanPicker, PlanPrice, plansFor, useLifetimeSeats } from '@/components/plan-picker'
import { track } from '@/lib/analytics'

// Plain lines, no icons: five different pictures for five ideas only added
// noise. The words carry it.
const FEATURES = [
  'Search by palette, font and contrast',
  'The library inside Claude, Cursor and more',
  'Redesign alerts, and every site’s history',
  'Monthly trends: type and colour on the rise',
  'Your site requests reviewed first',
]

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
    <div className="w-full max-w-[380px]">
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
          <ul className="mt-3 space-y-1.5">
            {FEATURES.map(text => (
              <li key={text} className="text-[13.5px] leading-[1.45] text-ink-2">{text}</li>
            ))}
          </ul>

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
              {phase === 'failed' && <p role="status" className="mt-2 text-[12.5px] text-error-ink">Checkout didn&apos;t open. Try again.</p>}
              {soldOut && <p role="status" className="mt-2 text-[12.5px] text-ink-3">Lifetime just sold out. Yearly is still open.</p>}
            </>
          )}
        </div>

        <div className={CARD.foot + ' pl-4 pr-2'}>
          {pro ? (
            <>
              <span className={CARD.meta}>{lifetime && !billing ? 'One payment, nothing renews' : 'Everything below is yours'}</span>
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
      <p className="mt-4 text-center text-[12.5px] text-ink-4">
        {pro ? null : <>Browsing, hearts and sets stay free. </>}
        {/* The card fills the first screen; this says there is more below. */}
        <a href={pro ? '#ai-tools' : '#what-you-get'}
          onClick={e => { const el = document.getElementById(pro ? 'ai-tools' : 'what-you-get'); if (el) { e.preventDefault(); el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }) } }}
          className="inline-flex items-center gap-1 text-ink-2 hover:text-ink underline-offset-4 hover:underline">
          {pro ? 'Your AI tools' : 'See what you get'} <CaretDown className={ICON.micro} weight="bold" />
        </a>
      </p>
    </div>
  )
}
