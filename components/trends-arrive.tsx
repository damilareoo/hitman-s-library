// components/trends-arrive.tsx
// "Numbers that arrive", for Trends only (a shared version may replace it):
// a figure counts up to its value and a bar draws to its length, once, when
// it first scrolls into view. One IntersectionObserver per element, no scroll
// listeners; the count runs on requestAnimationFrame for 450ms (a rare reveal)
// and only touches text content and a transform. The figure's width is held
// at its final value, so nothing beside it moves. Reduced motion (and no
// JavaScript) shows the final value at once.
'use client'

import { useEffect, useRef, useState } from 'react'

const MS = 450
const ease = (x: number) => 1 - Math.pow(1 - x, 3) // ease-out cubic: fast start, soft landing

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Calls back once when the element is a little way into the viewport. */
export function useFirstSight<T extends Element>(onSight: () => void) {
  const ref = useRef<T>(null)
  const cb = useRef(onSight)
  cb.current = onSight
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); cb.current() }
    }, { rootMargin: '0px 0px -10% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

/** A share as a whole percentage that counts up from 0 the first time it is seen. */
export function ArrivePct({ value, className = '' }: { value: number; className?: string }) {
  const target = Math.round(value * 100)
  // Rendered only on the client (the report is fetched after mount), so the
  // first paint can already be 0 when the count will run.
  const [animate] = useState(() => !reduced() && target > 0)
  const span = useRef<HTMLSpanElement | null>(null)
  const ref = useFirstSight<HTMLSpanElement>(() => {
    const el = span.current
    if (!el || !animate) return
    const t0 = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / MS)
      el.textContent = String(Math.round(target * ease(p)))
      if (p < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
  return (
    <span ref={ref} className={'tabular-nums whitespace-nowrap ' + className}>
      <span className="sr-only">{target}%</span>
      {/* The final value sits invisibly under the count, holding its exact
          width, so the figure never nudges what sits beside it. */}
      <span aria-hidden="true" className="inline-grid">
        <span className="invisible col-start-1 row-start-1">{target}</span>
        <span ref={span} className="col-start-1 row-start-1 text-right">{animate ? 0 : target}</span>
      </span>
      <span aria-hidden="true">%</span>
    </span>
  )
}

/** A bar that draws from the left to `fraction` of its track the first time it is seen. */
export function ArriveBar({ fraction, className = '' }: { fraction: number; className?: string }) {
  const [shown, setShown] = useState(reduced)
  const ref = useFirstSight<HTMLSpanElement>(() => setShown(true))
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={'block h-full origin-left rounded-full transition-transform duration-[450ms] ease-[var(--ease-sig)] ' + className}
      style={{ transform: `scaleX(${shown ? Math.max(0, Math.min(1, fraction)) : 0})` }}
    />
  )
}

/**
 * Reveals its child from left to right, once, over 400ms when first seen: a
 * clip that opens, so the slivers inside grow in order without each being
 * animated. Reduced motion shows it whole.
 */
export function ArriveReveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const [shown, setShown] = useState(reduced)
  // Once open, the clip comes off entirely, so focus rings outside the box show.
  const [done, setDone] = useState(reduced)
  const ref = useFirstSight<HTMLDivElement>(() => setShown(true))
  return (
    <div
      ref={ref}
      onTransitionEnd={e => { if (e.target === e.currentTarget && shown) setDone(true) }}
      className={'transition-[clip-path] duration-[400ms] ease-[var(--ease-sig)] ' + className}
      style={done ? undefined : { clipPath: shown ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)' }}
    >
      {children}
    </div>
  )
}
