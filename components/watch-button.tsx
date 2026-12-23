// components/watch-button.tsx
// Watch a site for redesigns: one row in the site's History tab, where each
// new look lands (components/history-tab.tsx). Pro members tick it on any site. A free
// account's first watch is its free try; a second site opens the Pro offer
// beside the row. Signed out, the row signs you in and then watches the site.
'use client'

import { useEffect } from 'react'
import { Check } from '@phosphor-icons/react'
import { useAccount, setWatching, openSignIn } from '@/lib/account-client'
import { openProOffer, lockSeen, rememberWatch, takeWatch, tryUsed } from '@/lib/pro-offer'
import { CARD } from '@/components/member-card'

/** Back from signing in to watch this site: watch it. Mounted with the site panel. */
export function useResumeWatch(siteId: number) {
  const { status } = useAccount()
  useEffect(() => {
    if (status !== 'signed-in' || !takeWatch(siteId)) return
    void setWatching(siteId, true).then(r => {
      if (r === 'trial') tryUsed('watch')
      // The free watch went to another site, maybe on another device.
      if (r === 'locked') openProOffer({ surface: 'watch', title: 'Watch this site and every site you pick.', onPro: () => void setWatching(siteId, true) })
    })
  }, [status, siteId])
}

export function WatchRow({ siteId, siteName }: { siteId: number; siteName: string }) {
  const { status, pro, watching, tries } = useAccount()
  // The free watch: unspent, or spent on this very site.
  const free = !pro && (!tries?.watch || tries.watch === String(siteId))
  // A lapsed member's other watches stay on file but send nothing: shown off.
  const on = Boolean((pro || free) && watching?.includes(siteId))

  async function act(e: React.MouseEvent<HTMLButtonElement>) {
    const anchor = e.currentTarget
    if (status !== 'signed-in') {
      lockSeen('watch', false)
      rememberWatch(siteId)
      return openSignIn('join', 'try')
    }
    const offer = () => openProOffer({
      surface: 'watch',
      title: `Watch ${siteName} and every site you pick.`,
      anchor,
      onPro: () => void setWatching(siteId, true),
    })
    if (!pro && !free) { lockSeen('watch', true); return offer() }
    const r = await setWatching(siteId, !on)
    if (r === 'trial') tryUsed('watch')
    if (r === 'locked') { lockSeen('watch', true); offer() }
  }

  // Only say Pro when it's locked; a free try needs no badge.
  const tag = pro || free ? null : 'Pro'

  return (
    <button
      onClick={act}
      aria-pressed={pro || free ? on : undefined}
      title={on ? `Watching ${siteName}: we email you if it redesigns` : pro || free ? 'We re-check weekly and email a before and after' : 'Redesign alerts are part of Pro'}
      className="w-full h-9 px-2.5 flex items-center gap-2 rounded-[10px] text-left text-[13.5px] font-[500] text-ink hover:bg-foreground/[0.045] transition-colors"
    >
      <span className={'w-4 h-4 shrink-0 grid place-items-center rounded-[5px] border ' + (on ? 'bg-foreground border-foreground text-background' : 'border-edge-strong')}>
        {on && <Check className="w-2.5 h-2.5" weight="bold" />}
      </span>
      <span className="flex-1 truncate">Email me if it redesigns</span>
      {tag && <span className={CARD.proPill + ' !px-1.5'}>{tag}</span>}
    </button>
  )
}
