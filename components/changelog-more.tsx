'use client'

import { useRef, useState, type ReactNode } from 'react'
import { CaretDown } from '@phosphor-icons/react'

/** Expand in 250ms, collapse faster: exits are quicker than entrances. */
const OPEN_MS = 250
const CLOSE_MS = 200

/** Below the nav and the phone rail: the same line the month rail reads at. */
const READING_LINE = 96

interface ChangelogMoreProps {
  /** DOM id of the hidden list, for the button's aria-controls. */
  id: string
  /** How many lines are tucked away. */
  count: number
  /** The newest release opens; every other one starts folded. */
  defaultOpen?: boolean
  /**
   * What the folded part opens onto: a new group keeps the gap between
   * groups, the tail of a split group sits as close as its own lines.
   */
  lead?: 'group' | 'line'
  children: ReactNode
}

/**
 * The lines of a long release past its first three, folded behind one quiet
 * button.
 *
 * Height runs on grid rows (0fr to 1fr) so the list keeps its natural size
 * without being measured, and the server renders the folded state as-is:
 * nothing moves on hydration. Folded lines are inert, so they leave the tab
 * order and the accessibility tree, not just the screen. Reduced motion is
 * handled globally in globals.css: the row change jumps, the fade stays.
 */
export function ChangelogMore({ id, count, defaultOpen = false, lead = 'group', children }: ChangelogMoreProps) {
  const [open, setOpen] = useState(defaultOpen)
  const regionRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  function toggle() {
    const closing = open
    setOpen(!open)
    if (!closing) return

    // Folding a list you have scrolled into would pull the button up under
    // the sticky bars or off screen. If it would land above the reading line,
    // hold it where it is while the list shrinks above it.
    const region = regionRef.current
    const button = buttonRef.current
    if (!region || !button) return
    const anchor = button.getBoundingClientRect().top
    if (anchor - region.getBoundingClientRect().height >= READING_LINE) return
    const start = performance.now()
    const pin = (now: number) => {
      window.scrollBy(0, button.getBoundingClientRect().top - anchor)
      if (now - start < CLOSE_MS + 50) requestAnimationFrame(pin)
    }
    requestAnimationFrame(pin)
  }

  return (
    <>
      <div
        ref={regionRef}
        id={id}
        inert={!open}
        aria-hidden={!open}
        className="grid [overflow-anchor:none] transition-[grid-template-rows,opacity] ease-[var(--ease-sig)]"
        style={{
          gridTemplateRows: open ? '1fr' : '0fr',
          opacity: open ? 1 : 0,
          transitionDuration: `${open ? OPEN_MS : CLOSE_MS}ms`,
        }}
      >
        <div className="min-h-0 overflow-hidden">
          <div className={lead === 'group' ? 'pt-5' : 'pt-2'}>{children}</div>
        </div>
      </div>

      {/* The chevron sits in the dots' column and the label starts where the
          lines' text does, so the control reads as the list's last row. The
          chevron leads rather than trails: the label changes length, and
          nothing beside it should move when it does. */}
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={id}
        className={[
          'relative -ml-[3px] mt-3 flex items-center gap-[6px] rounded-[5px]',
          'text-meta text-ink-3 hover:text-ink',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pro',
          // Meta type is a small target. The overlay gives the row a 44px
          // reach without changing how it is drawn.
          "after:absolute after:-inset-x-2 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']",
        ].join(' ')}
      >
        <CaretDown
          aria-hidden="true"
          weight="bold"
          className="w-3 h-3 shrink-0 transition-transform ease-[var(--ease-sig)]"
          style={{
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transitionDuration: `${open ? OPEN_MS : CLOSE_MS}ms`,
          }}
        />
        {open ? 'Show less' : `Show ${count} more`}
      </button>
    </>
  )
}
