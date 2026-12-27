'use client'

import { useRef, useState, type ReactNode } from 'react'

/** Expand in 250ms, collapse faster: exits are quicker than entrances. */
const OPEN_MS = 250
const CLOSE_MS = 200

interface ChangelogMoreProps {
  /** DOM id of the hidden list, for the button's aria-controls. */
  id: string
  /** How many lines are tucked away. */
  count: number
  /** The newest release opens; every other one starts folded. */
  defaultOpen?: boolean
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
export function ChangelogMore({ id, count, defaultOpen = false, children }: ChangelogMoreProps) {
  const [open, setOpen] = useState(defaultOpen)
  const regionRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  function toggle() {
    const closing = open
    setOpen(!open)
    if (!closing) return

    // Folding a list you have scrolled into would pull the button up and out
    // of sight. If the list's top is already above the viewport, hold the
    // button where it is while the list shrinks above it.
    const region = regionRef.current
    const button = buttonRef.current
    if (!region || !button || region.getBoundingClientRect().top >= 0) return
    const anchor = button.getBoundingClientRect().top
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
          <div className="pt-3 space-y-3">{children}</div>
        </div>
      </div>

      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={id}
        className={[
          'relative mt-3 text-meta tabular-nums text-ink-3 hover:text-ink-2 rounded-[5px]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pro',
          // Meta type is a small target. The overlay gives it a 44px reach
          // without changing how the line is drawn.
          "after:absolute after:left-1/2 after:top-1/2 after:h-11 after:w-[calc(100%+16px)] after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']",
        ].join(' ')}
      >
        {open ? 'Show less' : `${count} more`}
      </button>
    </>
  )
}
