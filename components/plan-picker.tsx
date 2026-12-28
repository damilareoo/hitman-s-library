// components/plan-picker.tsx
//
// The plan choice in the /pro membership card and the Pro offer: one
// segmented control (Monthly, Yearly, Lifetime) and the one price it picks.
// One track, one thumb, as in DESIGN.md › Segmented controls; a keyboard
// change jumps without animating. Lifetime is the founding offer: one
// payment, first 100 members. Its seats-left count shows beside its price
// only when it's picked; once sold out, the option goes.
'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { LIFETIME_CAP, YEARLY_SAVING, dollars, type Plan } from '@/data/price-groups'

const LABEL: Record<Plan, string> = { month: 'Monthly', year: 'Yearly', lifetime: 'Lifetime' }
const UNIT: Record<Plan, string> = { month: '/ month', year: '/ year', lifetime: 'once' }

/**
 * Founding seats left. `initial` comes with the page where it has one (the /pro
 * render); otherwise it's read once from the edge-cached /api/pro/seats.
 * null: not known (the read failed), so lifetime shows without a count.
 */
export function useLifetimeSeats(initial?: number | null, enabled = true): number | null {
  const [left, setLeft] = useState<number | null>(initial ?? null)
  useEffect(() => {
    if (initial !== undefined || !enabled) return
    let live = true
    fetch('/api/pro/seats').then(r => (r.ok ? r.json() : null)).then(b => {
      if (live && typeof b?.left === 'number') setLeft(b.left)
    }).catch(() => {})
    return () => { live = false }
  }, [initial, enabled])
  return left
}

export function PlanPicker({ plan, onChange, plans }: { plan: Plan; onChange: (p: Plan) => void; plans: Plan[] }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  // Keyboard changes jump; pointer changes slide.
  const [jump, setJump] = useState(false)
  const at = Math.max(0, plans.indexOf(plan))

  function onKey(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (at + step + plans.length) % plans.length
    setJump(true)
    onChange(plans[next])
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup" aria-label="Plan" onKeyDown={onKey}
      className="relative grid h-8 p-[3px] rounded-[10px] bg-foreground/[0.05] dark:bg-foreground/[0.07]"
      style={{ gridTemplateColumns: `repeat(${plans.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className={[
          'absolute top-[3px] left-[3px] h-[26px] rounded-[7px] bg-card pointer-events-none',
          'shadow-[0_1px_2px_rgba(0,0,0,0.06),0_0_0_1px_rgba(0,0,0,0.03)]',
          'dark:bg-[rgba(var(--foreground-rgb),0.12)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4)]',
          jump ? '' : 'transition-transform duration-[var(--dur-2)] ease-[var(--ease-sig)] motion-reduce:transition-none',
        ].join(' ')}
        style={{ width: `calc((100% - 6px) / ${plans.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {plans.map((p, i) => (
        <button
          key={p} ref={el => { refs.current[i] = el }}
          type="button" role="radio" aria-checked={plan === p} tabIndex={plan === p ? 0 : -1}
          onClick={() => { setJump(false); onChange(p) }}
          className={[
            'relative z-[1] h-[26px] rounded-[7px] text-[12px] leading-none',
            'transition-colors duration-[var(--dur-2)] ease-[var(--ease-sig)]',
            // Important: the global :focus-visible rule (globals.css) is unlayered and would win.
            'focus-visible:outline-2 focus-visible:outline-pro!',
            plan === p ? 'text-ink font-[600]' : 'text-ink-3 font-[500] hover:text-ink',
          ].join(' ')}
        >
          {LABEL[p]}
        </button>
      ))}
    </div>
  )
}

/** The price for the chosen plan, and one quiet fact beside it. */
export function PlanPrice({ plan, seatsLeft, size = 26 }: { plan: Plan; seatsLeft: number | null; size?: 22 | 26 }) {
  const note = plan === 'year' ? `Save ${YEARLY_SAVING}%`
    : plan === 'lifetime' ? (seatsLeft == null ? `First ${LIFETIME_CAP} members` : `${seatsLeft} of ${LIFETIME_CAP} left`)
    : null
  return (
    <div className="flex items-baseline justify-between gap-3">
      <p className="flex items-baseline gap-1">
        <span className={(size === 26 ? 'text-[26px]' : 'text-[22px]') + ' font-[640] tracking-[-0.03em] text-ink tabular-nums'}>{dollars(plan)}</span>
        <span className="text-[13px] text-ink-3">{UNIT[plan]}</span>
      </p>
      {note && <span className="text-[12px] text-ink-3">{note}</span>}
    </div>
  )
}

/** Which plans to offer: lifetime goes once it's sold out. */
export function plansFor(seatsLeft: number | null, soldOut: boolean): Plan[] {
  return soldOut || seatsLeft === 0 ? ['month', 'year'] : ['month', 'year', 'lifetime']
}

