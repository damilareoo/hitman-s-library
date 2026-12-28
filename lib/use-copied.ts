'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSoundsContext } from '@/contexts/sounds-context'
import { announce } from './announce'
import { copiedMessage, writeClipboard } from './copy'

/** How long a "Copied" stays in place before the control returns to itself. */
export const COPIED_MS = 1500

// Shared copy-feedback state: which id shows a check, auto-resets after 1.5s.
export function useCopied() {
  const [copiedId, setCopiedId] = useState<number | string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const markCopied = useCallback((id: number | string) => {
    setCopiedId(id)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopiedId(null), COPIED_MS)
  }, [])

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  return { copiedId, markCopied }
}

/**
 * The whole copy gesture in one call: clipboard, the copy sound, the in-place
 * "Copied" (via copiedId) and a screen-reader announcement. Every swatch and
 * typeface name on the site copies through this, so they all answer alike.
 */
export function useCopy() {
  const { copiedId, markCopied } = useCopied()
  const { playCopy } = useSoundsContext()

  const copy = useCallback(async (id: number | string, text: string, what = text) => {
    if (!(await writeClipboard(text))) return false
    playCopy()
    markCopied(id)
    announce(copiedMessage(what))
    return true
  }, [markCopied, playCopy])

  return { copiedId, copy }
}
