// lib/site-transition.ts
// Grid → site and back: the card's screenshot becomes the panel's preview
// (and the panel's preview becomes the card again), so opening a site never
// loses your place in the grid. Built on the View Transitions API: the
// browser snapshots the two screenshots and morphs one into the other on the
// compositor while the page underneath swaps at once. The styling is in
// app/globals.css › GRID → SITE.
//
// Graceful by construction: no API, reduced motion, or a screenshot that is
// not on screen, and the update simply runs — the panel opens as it always did.
import { flushSync } from 'react-dom'

const SHOT = 'site-shot'
const PANEL = 'site-panel'

/** Set for the length of a morph: the panel skips its own entrance so the two don't fight. */
let morphing = false
export const isMorphing = () => morphing

type VTDocument = Document & { startViewTransition?: (cb: () => Promise<void> | void) => { finished: Promise<void>; ready: Promise<void> } }

function supported(): boolean {
  if (typeof document === 'undefined') return false
  if (!(document as VTDocument).startViewTransition) return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function visible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
}

/** The card screenshot for a site, if it is on screen. */
export function cardShot(id: string): HTMLElement | null {
  const el = document.querySelector(`[data-shot="${CSS.escape(id)}"]`)
  return visible(el) ? el : null
}

/** The open panel and its preview, whichever breakpoint is showing it. */
function openPanel(): { panel: HTMLElement | null; shot: HTMLElement | null } {
  const panel = [...document.querySelectorAll('[data-site-panel]')].find(visible) as HTMLElement | undefined
  const shot = panel ? [...panel.querySelectorAll('[data-site-shot]')].find(visible) as HTMLElement | undefined : undefined
  return { panel: panel ?? null, shot: shot ?? null }
}

/**
 * Waits briefly for something React mounts a beat later. Timers, not
 * requestAnimationFrame: while a view transition's update runs, the page does
 * not render, so frame callbacks would never fire and the wait would hang.
 */
function soon<T>(find: () => T | null, maxMs = 150): Promise<T | null> {
  const start = performance.now()
  return new Promise(resolve => {
    const tick = () => {
      const hit = find()
      if (hit || performance.now() - start > maxMs) return resolve(hit)
      setTimeout(tick, 8)
    }
    tick()
  })
}

function name(el: HTMLElement | null, value: string) {
  if (el) el.style.viewTransitionName = value
}

function run(update: () => void, before: () => void, after: () => Promise<HTMLElement[]>) {
  if (!supported()) { update(); return }
  const tagged: HTMLElement[] = []
  before()
  morphing = true
  let t: ReturnType<NonNullable<VTDocument['startViewTransition']>>
  try {
    t = (document as VTDocument).startViewTransition!(async () => {
      flushSync(update)
      tagged.push(...await after())
    })
  } catch {
    morphing = false
    update()
    return
  }
  const clear = () => {
    morphing = false
    for (const el of tagged) el.style.viewTransitionName = ''
  }
  t.finished.then(clear, clear)
}

/** Open a site from its card: the card's screenshot grows into the panel's. */
export function openFromCard(id: string, update: () => void) {
  const source = typeof document === 'undefined' ? null : cardShot(id)
  if (!source) { update(); return }
  const prev = openPanel()
  run(
    update,
    () => {
      name(source, SHOT)
      // Switching sites with the panel already open: the old panel fades out
      // under the morph instead of blinking.
      name(prev.panel, PANEL)
    },
    async () => {
      source.style.viewTransitionName = ''
      name(prev.panel, '')
      // The panel is a lazy chunk: even when it is already downloaded it
      // mounts a tick after the update, so wait for its body, not its frame.
      await soon(() => openPanel().panel?.querySelector('[data-detail]') ?? null)
      const next = openPanel()
      if (!next.panel) return []
      name(next.panel, PANEL)
      name(next.shot, SHOT)
      return [next.panel, next.shot].filter(Boolean) as HTMLElement[]
    },
  )
}

/** Close the panel: its preview shrinks back into the card it came from. */
export function closeToCard(id: string | null, update: () => void) {
  if (typeof document === 'undefined') { update(); return }
  const { panel, shot } = openPanel()
  if (!panel) { update(); return }
  run(
    update,
    () => {
      name(panel, PANEL)
      name(shot, SHOT)
    },
    async () => {
      name(panel, '')
      name(shot, '')
      // No card to land on (filtered away, scrolled off): the panel just fades.
      const card = id ? cardShot(id) : null
      if (!card || !shot) return []
      name(card, SHOT)
      return [card]
    },
  )
}
