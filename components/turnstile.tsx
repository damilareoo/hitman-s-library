'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { TURNSTILE_SITE_KEY } from '@/lib/turnstile'

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window { turnstile?: TurnstileApi }
}

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loading: Promise<void> | null = null

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SRC
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { loading = null; reject(new Error('turnstile')) }
    document.head.appendChild(s)
  })
  return loading
}

export type TurnstileHandle = { reset: () => void }

/**
 * Cloudflare's person check. Stays invisible unless Cloudflare needs a click.
 * Hands back a single-use token; reset() asks for a fresh one.
 */
export const Turnstile = forwardRef<TurnstileHandle, { onToken: (token: string | null) => void }>(
  function Turnstile({ onToken }, ref) {
    const el = useRef<HTMLDivElement>(null)
    const id = useRef<string | null>(null)
    const cb = useRef(onToken)
    cb.current = onToken

    useImperativeHandle(ref, () => ({
      reset: () => {
        cb.current(null)
        if (id.current && window.turnstile) window.turnstile.reset(id.current)
      },
    }), [])

    useEffect(() => {
      let gone = false
      loadScript().then(() => {
        if (gone || !el.current || !window.turnstile) return
        id.current = window.turnstile.render(el.current, {
          sitekey: TURNSTILE_SITE_KEY,
          // Invisible unless Cloudflare actually needs a click, and then in
          // the page's own theme rather than a bright box on a dark page.
          appearance: 'interaction-only',
          theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
          size: 'flexible',
          'refresh-expired': 'auto',
          callback: (t: string) => cb.current(t),
          'expired-callback': () => cb.current(null),
          'error-callback': () => cb.current(null),
        })
      }).catch(() => {})
      return () => {
        gone = true
        if (id.current && window.turnstile) window.turnstile.remove(id.current)
        id.current = null
      }
    }, [])

    return <div ref={el} className="empty:hidden mt-3" />
  },
)
