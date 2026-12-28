'use client'

// components/count-up.tsx
// Numbers that arrive: a figure counts up, or a bar draws, the first time it
// scrolls into view — once, and never under reduced motion.
//
// The server renders the final value, so it is in the HTML for crawlers,
// no-JS visitors and screen readers. Before hydration it is held invisible
// (html.js, set in the layout's head script, plus a CSS fallback that shows it
// anyway after 1.6s), so a figure already on screen counts from zero instead
// of flashing its total first. Width is reserved by an invisible copy of the
// final text: the line around a counting number never moves.
//
// Reusable on any page: <CountUp value={1042} />, <DrawBar value={3} max={8} />.
// The arithmetic is lib/count-up.ts. Styles: app/globals.css › NUMBERS.

import { useEffect, useRef, type CSSProperties } from 'react'
import { barScale, countAt, countDuration, formatCount } from '@/lib/count-up'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Runs `start` the first time `el` is well inside the viewport. A figure that
 * was already revealed by the CSS fallback (hydration came late) is left
 * alone: counting it again from zero would be the flash this exists to avoid.
 */
function useArrival(ref: React.RefObject<HTMLElement | null>, start: (el: HTMLElement) => () => void) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const done = () => el.setAttribute('data-arrived', '')
    if (reduced() || performance.now() > 1500 && getComputedStyle(el).opacity !== '0') { done(); return }
    el.setAttribute('data-armed', '')
    let stop: (() => void) | null = null
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      io.disconnect()
      done()
      stop = start(el)
    }, { threshold: 0.6 })
    io.observe(el)
    return () => { io.disconnect(); stop?.(); done() }
    // start is stable per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

export function CountUp({ value, decimals = 0, from = 0, className = '', locale = 'en-US' }: {
  value: number
  decimals?: number
  from?: number
  className?: string
  locale?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const final = formatCount(value, decimals, locale)

  useArrival(ref, () => {
    const text = textRef.current
    if (!text) return () => {}
    const duration = countDuration(value)
    const t0 = performance.now()
    let raf = 0
    // textContent, not state: one write per frame, no React render.
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / duration)
      text.textContent = formatCount(countAt(value, t, from, decimals), decimals, locale)
      if (t < 1) raf = requestAnimationFrame(frame)
    }
    text.textContent = formatCount(from, decimals, locale)
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); text.textContent = final }
  })

  return (
    <span ref={ref} className={'count-up relative inline-grid tabular-nums ' + className}>
      {/* Holds the final width so nothing beside the number moves. */}
      <span aria-hidden="true" className="invisible [grid-area:1/1]">{final}</span>
      <span ref={textRef} aria-hidden="true" className="[grid-area:1/1] justify-self-end">{final}</span>
      <span className="sr-only">{final}</span>
    </span>
  )
}

/**
 * A bar that draws from its start to its value, once, on arrival. The track
 * and colour are the caller's (className / style); this only owns the length,
 * as a transform, so it never triggers layout.
 */
export function DrawBar({ value, max, className = '', style, delay = 0 }: {
  value: number
  max: number
  className?: string
  style?: CSSProperties
  /** ms, for a column of bars that should land in sequence (keep it under 40ms a bar). */
  delay?: number
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const scale = barScale(value, max)

  useArrival(ref, el => {
    el.style.transitionDelay = `${delay}ms`
    el.setAttribute('data-drawn', '')
    return () => {}
  })

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={'draw-bar block origin-left ' + className}
      style={{ ...style, ['--bar' as string]: scale }}
    />
  )
}
