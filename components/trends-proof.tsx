// components/trends-proof.tsx
// The Pro page's Trends card, as evidence rather than a sentence: the accent
// colours new sites use, each as a share of the last 30 days' additions with
// a tick where it stood before, and the typeface rising fastest. Built from
// the cached trends report (lib/read/pro-sample.ts › trendView).
import Link from 'next/link'
import { ArrowRight } from '@phosphor-icons/react'
import { CARD } from '@/components/member-card'
import type { TrendMove, TrendView } from '@/lib/read/pro-sample'

const pct = (n: number) => `${Math.round(n * 100)}%`

function Bar({ m, scale }: { m: TrendMove; scale: number }) {
  return (
    <span aria-hidden className="relative block h-1.5 rounded-full bg-foreground/[0.07]">
      <span className="absolute inset-y-0 left-0 rounded-full bg-ink-3" style={{ width: `${(m.now / scale) * 100}%` }} />
      {/* Where it stood before the last 30 days. */}
      <span className="absolute -top-[3px] -bottom-[3px] w-px bg-ink-4" style={{ left: `${(m.before / scale) * 100}%` }} />
    </span>
  )
}

function Row({ m, scale, swatch }: { m: TrendMove; scale: number; swatch?: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,120px)_minmax(0,1fr)_auto] items-center gap-3 h-7">
      <span className="flex items-center gap-2 min-w-0">
        {swatch && <span aria-hidden className="size-3 rounded-full shrink-0 border border-black/10 dark:border-white/15" style={{ background: swatch }} />}
        <span className="text-[13px] text-ink truncate">{m.name}</span>
      </span>
      <Bar m={m} scale={scale} />
      <span className="text-right text-[12px] whitespace-nowrap">
        <span className="text-ink">{pct(m.now)}</span> <span className="text-ink-4">was {pct(m.before)}</span>
      </span>
    </li>
  )
}

export function TrendsProof({ t }: { t: TrendView }) {
  const scale = Math.max(...t.hues.flatMap(h => [h.now, h.before]), t.font?.now ?? 0, t.font?.before ?? 0, 0.01)
  return (
    <section className={CARD.shell} aria-label="Monthly trends">
      <div className={CARD.head}><span>Monthly trends</span><span className="text-ink-4">Last 30 days</span></div>
      <div className={CARD.pad + ' py-4 grid gap-3'}>
        <div>
          <p className={CARD.title}>What new sites use</p>
          <p className={CARD.meta + ' mt-0.5'}>Share of the {t.recentCount} sites added this month. The tick marks the share before.</p>
        </div>
        <ul className="grid gap-1" aria-label="Accent colours">
          {t.hues.map(h => <Row key={h.name} m={h} scale={scale} swatch={h.hex} />)}
        </ul>
        {t.font && (
          <ul className="grid gap-1 pt-2 border-t border-edge-faint" aria-label="Rising typeface">
            <Row m={t.font} scale={scale} />
          </ul>
        )}
      </div>
      <div className={CARD.foot + ' pl-4 pr-2'}>
        <span className={CARD.meta + ' truncate'}>Emailed to you each month</span>
        <Link href="/trends" className={CARD.footBtn + ' ml-auto shrink-0'}>
          See the page <ArrowRight className="w-3.5 h-3.5" weight="bold" />
        </Link>
      </div>
    </section>
  )
}
