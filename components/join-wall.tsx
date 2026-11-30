'use client'

// components/join-wall.tsx
//
// The soft wall at the end of a signed-out visitor's first five screens of
// the grid or index. It fades into the page and a Membership card sits on the
// fade: the sites this visitor hearted or opened (else the ones they just
// scrolled past) drop into a shelf and each gets a heart, which is what an
// account keeps. On a first visit "Keep browsing" lifts it for the visit;
// from the second visit on it stays until they join (or sign in). gallery.tsx decides when, and clips the grid above it.

import { useEffect } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, Heart } from '@phosphor-icons/react'
import { BTN, CARD } from '@/components/member-card'
import { FadeImg } from '@/components/fade-img'
import { EASE } from '@/lib/motion'
import { openSignIn } from '@/lib/account-client'
import { track } from '@/lib/analytics'

const LIFTED = 'hl:wall'
const VISIT = 'hl:visit-start'

export interface ShelfSite { id: string; title: string; thumbnail: string | null }

/** Whether this visit already chose "Keep browsing". */
export function wallLifted(): boolean {
  try { return sessionStorage.getItem(LIFTED) === 'lifted' } catch { return false }
}

/** When this visit (this tab's session) started; kept so a reload is the same visit. */
export function visitStart(): number {
  try {
    const kept = Number(sessionStorage.getItem(VISIT))
    if (kept > 0) return kept
    const now = Date.now()
    sessionStorage.setItem(VISIT, String(now))
    return now
  } catch {
    return Date.now()
  }
}

/** `hard`: a returning visitor; no way past it but joining or signing in. */
export function JoinWall({ sites, hard, onLift }: { sites: ShelfSite[]; hard: boolean; onLift: () => void }) {
  useEffect(() => { track('wall_shown', { hard }) }, [hard])

  const lift = () => {
    try { sessionStorage.setItem(LIFTED, 'lifted') } catch { /* blocked storage */ }
    track('wall_dismissed')
    onLift()
  }

  return (
    // Pulled up over the grid's faded last row (gallery.tsx masks it), so the
    // cards run out under the card rather than stopping at a line.
    <div className="relative -mt-[120px] pb-16 px-3 flex justify-center pointer-events-none">
      <motion.section
        aria-label="Join Hitman’s Library"
        initial={{ opacity: 0, transform: 'translateY(12px)' }}
        whileInView={{ opacity: 1, transform: 'translateY(0px)' }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.45, ease: EASE }}
        className={CARD.shell + ' pointer-events-auto w-full max-w-[380px] shadow-[0_28px_70px_-28px_rgba(0,0,0,0.35)]'}
      >
        <div className={CARD.head}>
          <span>Membership</span>
          <span className={CARD.pill}>Free</span>
        </div>

        <div className="px-4 pt-4 pb-4 grid gap-3">
          {sites.length > 0 && (
            <div className="flex gap-1.5" aria-hidden="true">
              {sites.map((s, i) => (
                <motion.span
                  key={s.id}
                  className="relative flex-1 h-[56px] rounded-[6px] overflow-hidden ring-1 ring-inset ring-foreground/10 bg-muted block"
                  initial={{ opacity: 0, transform: 'translateY(-10px) scale(0.96)' }}
                  whileInView={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, ease: EASE, delay: 0.15 + i * 0.07 }}
                >
                  {s.thumbnail ? <FadeImg src={s.thumbnail} className="w-full h-full object-cover object-top" /> : null}
                  <motion.span
                    className="absolute right-1 top-1 grid place-items-center w-5 h-5 rounded-full bg-background/90 text-ink"
                    initial={{ opacity: 0, transform: 'scale(0.4)' }}
                    whileInView={{ opacity: 1, transform: 'scale(1)' }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, ease: EASE, delay: 0.5 + i * 0.07 }}
                  >
                    <Heart className="w-3 h-3" weight="fill" />
                  </motion.span>
                </motion.span>
              ))}
            </div>
          )}
          <div className="grid gap-1">
            <p className={CARD.title}>Keep what you love</p>
            <p className={CARD.body}>Join free to keep your hearts and collections on every device, plus a weekly digest.</p>
          </div>
        </div>

        <div className={CARD.foot}>
          {hard
            ? <button type="button" onClick={() => openSignIn('signin')} className={CARD.footBtn}>Sign in</button>
            : <button type="button" onClick={lift} className={CARD.footBtn}>Keep browsing</button>}
          <button
            type="button"
            onClick={() => { track('wall_clicked', { hard }); openSignIn('join') }}
            className={BTN.primary + ' ml-auto mr-1'}
          >
            Join free
            <ArrowRight className="w-3.5 h-3.5" weight="bold" />
          </button>
        </div>
      </motion.section>
    </div>
  )
}
