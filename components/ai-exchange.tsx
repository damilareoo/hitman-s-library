// components/ai-exchange.tsx
// The Pro page's AI tools card for visitors: one real exchange. A short
// request as you'd type it in Claude or Cursor, and the library's answer: a
// real site from today's colour search (lib/read/pro-sample.ts › loadDemo),
// with its palette and type. No new query; the demo already carries them.
// Members see the real setup card (ai-tools-card.tsx) in this slot instead.
import Image from 'next/image'
import Link from 'next/link'
import { CARD } from '@/components/member-card'
import { isOwnMedia } from '@/lib/media'
import type { DemoColour, DemoSite } from '@/lib/read/pro-sample'

/** The first colour with a site whose palette and type are both on record. */
export function pickExchange(demo: DemoColour[]): { colour: DemoColour; site: DemoSite } | null {
  for (const colour of demo) {
    const site = colour.sites.find(s => s.colors.length >= 3 && s.fonts.length >= 1)
    if (site) return { colour, site }
  }
  return null
}

export function AiExchange({ colour, site }: { colour: DemoColour; site: DemoSite }) {
  return (
    <section className={CARD.shell} aria-label="The library inside your AI tools, an example">
      <div className={CARD.head}><span className="truncate">Inside your AI tools</span><span className="text-ink-4 truncate max-sm:hidden">Claude, Cursor and more</span></div>
      <div className={CARD.pad + ' py-4 grid gap-3'}>
        <div className="grid gap-1">
          <span className={CARD.meta}>You ask</span>
          <p className="justify-self-start max-w-[44ch] rounded-[10px] bg-foreground/[0.05] px-3 py-2 text-[13.5px] leading-[1.45] text-ink text-pretty">
            Find a site with a {colour.name.toLowerCase()} palette, and tell me its type.
          </p>
        </div>
        <div className="grid gap-1">
          <span className={CARD.meta}>The library answers</span>
          <Link href={`/site/${site.slug}`} className="group grid grid-cols-[88px_minmax(0,1fr)] gap-3 items-center rounded-[10px] border border-edge p-2 hover:border-foreground/25 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pro">
            <span className="relative block aspect-[16/10] rounded-[6px] overflow-hidden bg-foreground/[0.05]">
              <Image src={site.image} alt="" fill sizes="88px" unoptimized={!isOwnMedia(site.image)} className="object-cover object-top" />
            </span>
            <span className="min-w-0 grid gap-1.5">
              <span className="text-[13.5px] font-[600] text-ink truncate">{site.name}</span>
              <span className="flex items-center gap-1" aria-label={`Colours ${site.colors.join(', ')}`}>
                {site.colors.map((h, i) => (
                  <span key={h + i} className="size-4 rounded-full border border-black/10 dark:border-white/15" style={{ background: h }} />
                ))}
              </span>
              <span className="text-[12.5px] text-ink-3 truncate">{site.fonts.join(', ')}</span>
            </span>
          </Link>
        </div>
      </div>
      <div className={CARD.foot + ' pl-4 pr-2'}>
        <span className={CARD.meta + ' truncate'}>One line connects it, with the key Pro gives you</span>
      </div>
    </section>
  )
}
