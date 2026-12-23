// components/pro-card.tsx
//
// The Pro offer: one card in the member-card language. One price for
// everyone, in US dollars, a Monthly/Yearly switch, and one action. Checkout
// is a session our server made for your account; Bachs' overlay takes the
// payment (or its hosted page, if the overlay can't load).
'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, CaretDown } from '@phosphor-icons/react'
import { ProMark } from '@/components/pro-mark'
import { CARD, BTN, ICON } from '@/components/member-card'
import { useCheckout } from '@/lib/bachs/use-checkout'
import { DEFAULT_INTERVAL, PRICES } from '@/data/price-groups'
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

/** `preview` (the design system page): no analytics, and the action goes to /pro instead of checkout. */
export function ProCard({ preview = false }: { preview?: boolean } = {}) {
  const [interval, setInterval_] = useState<'month' | 'year'>(DEFAULT_INTERVAL)
  const { phase, open, manage, finishing, pro, status } = useCheckout('pro-page')

  useEffect(() => {
    if (preview) return
    track('pricing_viewed')
    // Back from the hosted page after paying: wait for the webhook the same way.
    if (new URLSearchParams(location.search).has('welcome')) finishing()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function getPro() {
    if (preview) { window.location.href = '/pro'; return }
    void open(interval)
  }

  const save = Math.round((1 - PRICES.year / (PRICES.month * 12)) * 100)
  const price = `$${PRICES[interval] / 100}`

  return (
    <div className="w-full max-w-[380px]">
      <section className={CARD.shell + ' shadow-[0_28px_70px_-28px_rgba(0,0,0,0.35)]'}>
        <div className={CARD.head}>
          <span>Membership</span>
          {pro ? <span className={CARD.proPill}>Active</span> : <span className="text-ink-4">Cancel any time</span>}
        </div>

        <ProMark />
        <div className="px-4 pt-1 pb-4">
          <h1 className="text-[20px] font-[630] tracking-[-0.025em] leading-[1.2] text-ink text-balance">
            {pro || phase === 'finishing' ? (pro ? "You're Pro. Thanks for backing the library." : 'Finishing up…') : 'Every style in the library, ready to build with.'}
          </h1>
          <ul className="mt-3 space-y-1.5">
            {FEATURES.map(text => (
              <li key={text} className="text-[13.5px] leading-[1.45] text-ink-2">{text}</li>
            ))}
          </ul>

          {!pro && (
            <>
              <div className="mt-5 flex items-end justify-between gap-3">
                <p className="flex items-baseline gap-1">
                  <span className="text-[26px] font-[640] tracking-[-0.03em] text-ink tabular-nums">{price}</span>
                  <span className="text-[13px] text-ink-3">/ {interval === 'month' ? 'month' : 'year'}</span>
                </p>
                <div role="radiogroup" aria-label="Billing" className="flex gap-1.5 pb-1">
                  {(['month', 'year'] as const).map(i => (
                    <button
                      key={i} role="radio" aria-checked={interval === i} onClick={() => setInterval_(i)}
                      className={BTN.chip(interval === i)}
                    >
                      {i === 'month' ? 'Monthly' : `Yearly −${save}%`}
                    </button>
                  ))}
                </div>
              </div>
              <p className={CARD.meta + ' mt-1'}>Billed in US dollars.</p>
              {phase === 'failed' && <p role="status" className="mt-2 text-[12.5px] text-error-ink">Checkout didn&apos;t open. Try again.</p>}
            </>
          )}
        </div>

        <div className={CARD.foot + ' pl-4 pr-2'}>
          {pro ? (
            <>
              <span className={CARD.meta}>Everything below is yours</span>
              <button onClick={manage} className={CARD.footBtn + ' ml-auto'}>Manage subscription</button>
            </>
          ) : (
            <>
              <span className={CARD.meta}><a href="/refunds" className="underline underline-offset-2 hover:text-ink">Payments are final</a> · <a href="/terms" className="underline underline-offset-2 hover:text-ink">Terms</a></span>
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
