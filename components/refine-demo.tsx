'use client'

// components/refine-demo.tsx
// The Pro page's first proof: a palette search that already ran on today's
// library (lib/read/pro-sample.ts › loadDemo). Pick a colour, see the sites
// that use it. The colours are fixed; "Search it" opens the same search in the
// grid, where the visitor's own free try (or Pro) takes over.

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from '@phosphor-icons/react'
import { CARD } from '@/components/member-card'
import { isOwnMedia } from '@/lib/media'
import { EASE } from '@/lib/motion'
import { track } from '@/lib/analytics'
import type { DemoColour } from '@/lib/read/pro-sample'

export function RefineDemo({ colours }: { colours: DemoColour[] }) {
  const [i, setI] = useState(0)
  const reduce = useReducedMotion()
  const c = colours[i]
  if (!c) return null

  const pick = (n: number) => {
    if (n === i) return
    setI(n)
    track('pro_demo_colour', { surface: colours[n].name.toLowerCase() })
  }

  return (
    <section className={CARD.shell} aria-label="Search by colour, a Pro example">
      <div className={CARD.head}><span>Search by colour</span><span className="text-ink-4">Pro</span></div>

      <div className={CARD.pad + ' py-4 grid gap-3.5'}>
        <div role="radiogroup" aria-label="Colour" className="flex items-center gap-2"
          onKeyDown={e => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
            e.preventDefault()
            const n = (i + (e.key === 'ArrowRight' ? 1 : colours.length - 1)) % colours.length
            pick(n)
            ;(e.currentTarget.children[n] as HTMLElement | undefined)?.focus()
          }}>
          {colours.map((x, n) => (
            <button key={x.hex} type="button" role="radio" aria-checked={n === i} aria-label={x.name}
              tabIndex={n === i ? 0 : -1} onClick={() => pick(n)}
              className="relative w-8 h-8 rounded-full grid place-items-center transition-transform duration-150 ease-[var(--ease-hover)] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pro">
              <span className="w-6 h-6 rounded-full border border-black/10" style={{ background: x.hex }} />
              {n === i && (
                <motion.span layoutId="demo-ring" aria-hidden
                  transition={reduce ? { duration: 0 } : { duration: 0.22, ease: EASE }}
                  className="absolute inset-0 rounded-full border-[1.5px] border-foreground/70" />
              )}
            </button>
          ))}
          <span className="ml-auto text-[12px] text-ink-4 tabular-nums" aria-live="polite">{c.total} sites</span>
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.ul key={c.hex} className="grid grid-cols-3 gap-2"
            initial={reduce ? false : { opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={reduce ? undefined : { opacity: 0, filter: 'blur(4px)' }}
            transition={{ duration: 0.2, ease: EASE }}>
            {c.sites.map(s => (
              <li key={s.slug} className="min-w-0">
                <Link href={`/site/${s.slug}`} className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pro rounded-[8px]">
                  <span className="relative block aspect-[16/10] rounded-[8px] overflow-hidden bg-foreground/[0.05] border border-edge">
                    <Image src={s.image} alt="" fill sizes="120px" unoptimized={!isOwnMedia(s.image)}
                      className="object-cover object-top transition-transform duration-200 ease-[var(--ease-hover)] group-hover:scale-[1.03]" />
                  </span>
                  <span className="mt-1 block truncate text-[11.5px] text-ink-3 group-hover:text-ink transition-colors">{s.name}</span>
                </Link>
              </li>
            ))}
          </motion.ul>
        </AnimatePresence>
      </div>

      <div className={CARD.foot + ' pl-4 pr-2'}>
        <span className={CARD.meta + ' truncate'}>Any colour, font or contrast with Pro</span>
        <Link href={`/?pal=${c.hex.slice(1)}`} onClick={() => track('pro_demo_search', { surface: c.name.toLowerCase() })}
          className={CARD.footBtn + ' ml-auto shrink-0'}>
          Search it <ArrowRight className="w-3.5 h-3.5" weight="bold" />
        </Link>
      </div>
    </section>
  )
}
