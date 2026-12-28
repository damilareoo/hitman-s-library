'use client'

import type { ReactNode } from 'react'
import { Check } from '@phosphor-icons/react'

/**
 * The in-place answer to a copy: the idle hint waits on hover (of the nearest
 * `group`), and "Copied" with a check replaces it for a moment. Both labels
 * share one grid cell, so the swap never moves anything beside it. Colour is
 * inherited (a swatch band sets its own ink). Screen readers hear the copy
 * through lib/announce, not this. Timing: app/globals.css › COPY.
 */
export function CopyMark({ copied, idle = 'Copy', done = 'Copied', className = 'text-micro', align = 'end' }: {
  copied: boolean
  idle?: ReactNode
  done?: ReactNode
  className?: string
  align?: 'start' | 'end'
}) {
  const self = align === 'end' ? 'justify-self-end' : 'justify-self-start'
  return (
    <span aria-hidden="true" className={'copy-mark grid min-w-0 ' + className} data-copied={copied || undefined}>
      <span className={'copy-mark-idle [grid-area:1/1] truncate ' + self}>{idle}</span>
      <span className={'copy-mark-done [grid-area:1/1] inline-flex items-center gap-1 min-w-0 ' + self}>
        <Check className="w-3 h-3 shrink-0" weight="bold" />
        <span className="truncate">{done}</span>
      </span>
    </span>
  )
}
