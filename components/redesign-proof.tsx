'use client'

// components/redesign-proof.tsx
// The Pro page's Watch and History card, from a real redesign the weekly
// check caught (lib/read/pro-sample.ts › loadRedesign): the palette and the
// typeface before and after. When it scrolls into view the new colours step
// in over the old ones, once, the way the change arrives in a Watch email.

import Link from 'next/link'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from '@phosphor-icons/react'
import { CARD } from '@/components/member-card'
import { EASE } from '@/lib/motion'
import type { DemoRedesign } from '@/lib/read/pro-sample'

const date = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

function Row({ label, colors, fonts, fresh }: { label: string; colors: string[]; fonts: string[]; fresh?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
      <span className={CARD.meta}>{label}</span>
      <span className="flex items-center gap-1">
        <span className="sr-only">Colours {colors.join(', ')}</span>
        {colors.map((h, i) => (
          <motion.span key={h + i} aria-hidden
            initial={fresh && !reduce ? { opacity: 0, scale: 0.6 } : { opacity: fresh ? 1 : 0.4 }}
            whileInView={{ opacity: fresh ? 1 : 0.4, scale: 1 }}
            viewport={{ once: true, amount: 0.8 }}
            transition={{ duration: 0.28, ease: EASE, delay: fresh ? 0.12 + i * 0.05 : 0 }}
            className="w-5 h-5 rounded-full border border-black/[0.08] dark:border-white/[0.18]"
            style={{ background: h }} />
        ))}
      </span>
      <span />
      <span className={'text-[13px] truncate ' + (fresh ? 'text-ink font-[560]' : 'text-ink-4 line-through decoration-ink-4/50')}>
        {fonts.join(', ') || '—'}
      </span>
    </div>
  )
}

export function RedesignProof({ r }: { r: DemoRedesign }) {
  return (
    <section className={CARD.shell} aria-label={`Watch and History: ${r.name}'s redesign`}>
      <div className={CARD.head}><span>Watch and History</span><span className="text-ink-4">Pro</span></div>
      <div className={CARD.pad + ' py-4 grid gap-3.5'}>
        <div className="flex items-center gap-3">
          {r.after.capture && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={r.after.capture} alt={`${r.name}'s new look`} loading="lazy"
              className="w-16 h-11 shrink-0 rounded-[6px] object-cover object-top border border-edge bg-foreground/[0.05]" />
          )}
          <div className="min-w-0">
            <p className={CARD.title}>{r.name} redesigned</p>
            <p className={CARD.meta + ' mt-0.5'}>Found by the weekly check, {date(r.at)}</p>
          </div>
        </div>
        <div className="grid gap-3">
          <Row label="Before" colors={r.before.colors} fonts={r.before.fonts} />
          <Row label="After" colors={r.after.colors} fonts={r.after.fonts} fresh />
        </div>
      </div>
      <div className={CARD.foot + ' pl-4 pr-2'}>
        <span className={CARD.meta + ' truncate'}>Watch a site; we email you the change</span>
        <Link href={`/?site=${r.slug}&tab=history`} className={CARD.footBtn + ' ml-auto shrink-0'}>
          Its History <ArrowRight className="w-3.5 h-3.5" weight="bold" />
        </Link>
      </div>
    </section>
  )
}
