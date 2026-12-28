'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const PAGES: { href: string; label: string; legal?: boolean }[] = [
  { href: '/', label: 'Gallery' },
  // First of the pages: it is the one that changes every month, so it leads.
  { href: '/trends', label: 'Trends' },
  { href: '/about', label: 'About' },
  { href: '/changelog', label: 'Changelog' },
  { href: '/submit', label: 'Submit' },
  { href: '/privacy', label: 'Privacy' },
  // The policies live with Privacy: listed only on the legal pages, so the
  // row everywhere else stays short. Privacy itself links to both.
  { href: '/terms', label: 'Terms', legal: true },
  { href: '/refunds', label: 'Refunds', legal: true },
]
const LEGAL = new Set(['/privacy', '/terms', '/refunds'])

interface SiteLinksProps {
  /** The mobile detail sheet covers this corner; nothing behind it is reachable. */
  hidden?: boolean
}

/**
 * The site's own pages, in the bottom-left corner of the window.
 *
 * Not in a rail and not in a menu: pinned to the corner with air above it, so
 * it reads as page furniture rather than another filter or a thing you have to
 * open. Always visible, nothing to discover.
 *
 * Lists the pages you are not on. The mark goes home too, but naming Gallery
 * here means the row always answers "where else can I go" without you having
 * to know the logo is a link.
 */
/**
 * Out of the way while you read down a page, back the moment you scroll up or
 * reach the end: it floats over the content, so it used to sit on top of the
 * last row of cards. Any scroller counts (the grid scrolls in its own box).
 */
function useTuckedOnScroll(): boolean {
  const [tucked, setTucked] = useState(false)
  useEffect(() => {
    const last = new WeakMap<Element, number>()
    // One read per frame, however many scroll events the frame brings.
    let frame = 0
    let pending: Element | null = null
    const onScroll = (e: Event) => {
      pending = e.target instanceof Element ? e.target : document.scrollingElement
      if (!frame) frame = requestAnimationFrame(read)
    }
    const read = () => {
      frame = 0
      const el = pending
      if (!el) return
      const y = el.scrollTop
      const prev = last.get(el) ?? y
      last.set(el, y)
      const atEnd = y + el.clientHeight >= el.scrollHeight - 48
      if (y < 120 || atEnd) return setTucked(false)
      if (Math.abs(y - prev) < 6) return
      setTucked(y > prev)
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => { cancelAnimationFrame(frame); document.removeEventListener('scroll', onScroll, { capture: true }) }
  }, [])
  return tucked
}

export function SiteLinks({ hidden = false }: SiteLinksProps) {
  const pathname = usePathname()
  const tucked = useTuckedOnScroll()
  const onLegal = LEGAL.has(pathname)
  const elsewhere = PAGES.filter(page => page.href !== pathname && (!page.legal || onLegal))

  return (
    <nav
      aria-label="Site"
      data-hidden={hidden || undefined}
      data-tucked={tucked || undefined}
      className={[
        'fixed bottom-0 left-0 z-30 flex items-center gap-4',
        'pl-5 pr-4 py-4 xl:pl-6',
        // On a phone this floats over cards, so it carries just enough ground
        // to stay readable against a screenshot.
        'bg-background/85 backdrop-blur-sm rounded-tr-[12px]',
        // From xl it is a full-width bar over the grid: near-solid instead of
        // frosted, so scrolling never re-blurs a row of screenshots behind it.
        'xl:bg-background/95 xl:backdrop-blur-none',
        'border-t border-r border-edge xl:border-r-0 xl:rounded-tr-none',
        // Below xl there is no rail to sit beside, so the row becomes a
        // capsule centred where a thumb already is rather than a bar wedged
        // into a corner it does not share with anything.
        'max-xl:left-1/2 max-xl:-translate-x-1/2 max-xl:w-auto max-xl:gap-0.5 max-xl:p-1 max-xl:rounded-full',
        // Six links run wider than a small phone: stay on screen and slide sideways.
        'max-xl:max-w-[calc(100vw-24px)] max-xl:overflow-x-auto max-xl:[scrollbar-width:none] max-xl:[&::-webkit-scrollbar]:hidden',
        // Sum, not max: the 12px is breathing room above the home indicator,
        // not a floor that the indicator itself is allowed to eat into.
        'max-xl:bottom-[calc(12px+env(safe-area-inset-bottom))] max-xl:border max-xl:border-edge max-xl:bg-card/85 max-xl:shadow-[0_4px_20px_-8px_rgba(0,0,0,0.22)]',
        'xl:w-full',
        'transition-[opacity,transform] duration-[var(--dur-2)] ease-[var(--ease-sig)]',
        'data-[hidden]:opacity-0 data-[hidden]:pointer-events-none',
        // Tucked: slides down and out; the capsule keeps its centring.
        'data-[tucked]:opacity-0 data-[tucked]:pointer-events-none data-[tucked]:translate-y-3 max-xl:data-[tucked]:-translate-x-1/2',
        'motion-reduce:data-[tucked]:translate-y-0',
      ].join(' ')}
    >
      {elsewhere.map(page => (
        <Link
          key={page.href}
          href={page.href}
          className={(page.legal ? "max-sm:hidden " : "") + "shrink-0 relative text-meta text-ink-4 hover:text-ink transition-colors rounded-[5px] max-xl:px-3 max-xl:py-1.5 max-xl:rounded-full max-xl:hover:bg-muted after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']"}
        >
          {page.label}
        </Link>
      ))}
    </nav>
  )
}
