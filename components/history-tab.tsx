// components/history-tab.tsx
// Per-site time travel: the old and new look of a site in one drag slider,
// stepped one look at a time, with a quiet line on what changed.
'use client'

import { useState, useEffect, useCallback } from 'react'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { CompareSlider } from './compare-slider'
import { TabEmptyState } from './tab-empty-state'
import { Spinner } from './ui/spinner'
import { BTN, CARD, ICON } from './member-card'
import { useAccount, openSignIn, noteTry } from '@/lib/account-client'
import { openProOffer, lockSeen, tryUsed } from '@/lib/pro-offer'

interface HistorySnapshot {
  id: number
  captured_at: string
  screenshot_url: string | null
  mobile_screenshot_url: string | null
  palette: Array<{ hex: string; oklch: string }>
  typography: Array<{ fontFamily: string; role: string; googleFontsUrl: string | null; primaryWeight: number }>
  extractor_version: string | null
  redesigned_vs_previous: boolean | null
}

interface PairDiff {
  appeared: Array<{ hex: string; oklch: string }>
  vanished: Array<{ hex: string; oklch: string }>
  typoChanges: Array<{
    role: string
    beforeFamily: string | null
    afterFamily: string | null
    beforeWeight: number | null
    afterWeight: number | null
    familyChanged: boolean
    weightChanged: boolean
  }>
  paletteTurnover: number
  screenshotChanged: boolean | null
  redesigned: boolean
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return iso
  }
}

export function HistoryTab({ siteId }: { siteId: number }) {
  const [snapshots, setSnapshots] = useState<HistorySnapshot[] | null>(null)
  const [aId, setAId] = useState<number | null>(null)
  const [bId, setBId] = useState<number | null>(null)
  const [pair, setPair] = useState<PairDiff | null>(null)
  const [pairLoading, setPairLoading] = useState(false)
  // Not Pro: how many looks are on record, and since when.
  const [locked, setLocked] = useState<{ count: number; since: string } | null>(null)
  // This site's timeline is open on the account's free try.
  const [trial, setTrial] = useState(false)
  const { status, pro } = useAccount()

  useEffect(() => {
    let cancelled = false
    setLocked(null)
    setTrial(false)
    fetch(`/api/design/${siteId}/history`)
      .then(r => r.json())
      .then(raw => {
        if (cancelled) return
        if (raw.pro === false) { setLocked({ count: raw.count, since: raw.since }); setSnapshots([]); lockSeen('history', Boolean(raw.tried)); return }
        if (!Array.isArray(raw.snapshots)) return
        if (raw.trial) { setTrial(true); noteTry('history', String(siteId)); tryUsed('history') }
        const list: HistorySnapshot[] = raw.snapshots
        setSnapshots(list)
        // Default view: newest against its predecessor.
        if (list.length >= 2) {
          setAId(list[list.length - 2].id)
          setBId(list[list.length - 1].id)
        } else if (list.length === 1) {
          setBId(list[0].id)
        }
      })
      .catch(() => { if (!cancelled) setSnapshots([]) })
    return () => { cancelled = true }
  }, [siteId, pro, status])

  useEffect(() => {
    if (aId == null || bId == null || aId === bId) { setPair(null); return }
    let cancelled = false
    setPairLoading(true)
    fetch(`/api/design/${siteId}/history?a=${aId}&b=${bId}`)
      .then(r => r.json())
      .then(raw => { if (!cancelled) setPair(raw.pair ?? null) })
      .catch(() => { if (!cancelled) setPair(null) })
      .finally(() => { if (!cancelled) setPairLoading(false) })
    return () => { cancelled = true }
  }, [siteId, aId, bId])

  const selectB = useCallback((id: number) => {
    if (!snapshots) return
    const idx = snapshots.findIndex(s => s.id === id)
    setBId(id)
    setAId(idx > 0 ? snapshots[idx - 1].id : null)
  }, [snapshots])

  if (snapshots === null) {
    return (
      <div className="flex items-center justify-center flex-1">
        <Spinner />
      </div>
    )
  }

  if (locked) {
    return (
      <div className="flex flex-1 items-start justify-center p-4">
        <section className={CARD.shell + ' w-full max-w-[360px]'}>
          <div className={CARD.head}>
            <span>History</span>
            <span className={CARD.proPill}>Pro</span>
          </div>
          <div className={CARD.pad + ' py-4'}>
            <p className={CARD.title}>{locked.count} looks on record</p>
            <p className={CARD.body + ' mt-1'}>Every version of this site since {formatDate(locked.since)}: captures side by side, and the colours and type that changed.</p>
            <p className={CARD.meta + ' mt-2'}>
              {status === 'signed-in'
                ? 'You’ve used your free History on another site. Pro opens it on every site.'
                : 'Your first site’s History is free with an account.'}
            </p>
          </div>
          <div className={CARD.foot + ' justify-end'}>
            {status === 'signed-in'
              ? <button
                  onClick={e => openProOffer({ surface: 'history', title: `${locked.count} looks of this site on record.`, anchor: e.currentTarget })}
                  className={BTN.primary}>Get Pro</button>
              : <button onClick={() => openSignIn('join', 'try')} className={BTN.primary}>Sign in to see it free</button>}
          </div>
        </section>
      </div>
    )
  }

  if (snapshots.length < 2) {
    return (
      <TabEmptyState
        message={snapshots.length === 0
          ? 'No snapshots yet'
          : `Tracking since ${formatDate(snapshots[0].captured_at)}. We re-check every week and keep each new look here.`}
      />
    )
  }

  const snapA = snapshots.find(s => s.id === aId) ?? null
  const snapB = snapshots.find(s => s.id === bId) ?? null
  const idx = snapshots.findIndex(s => s.id === bId)
  // Step through looks; the oldest has nothing before it, so stop one short.
  const step = (by: number) => {
    const to = Math.min(Math.max(idx + by, 1), snapshots.length - 1)
    if (to !== idx) selectB(snapshots[to].id)
  }
  const stepBtn = BTN.icon + ' !w-7 !h-7 disabled:opacity-30 disabled:pointer-events-none relative after:absolute after:inset-[-8px] after:content-[\'\']'

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto" data-lenis-prevent>
      {trial && (
        <p className="shrink-0 px-4 py-2.5 border-b border-edge text-[12.5px] leading-[1.4] text-ink-3">
          This is your free History. Pro opens it on every site.
        </p>
      )}

      {/* Same strip as the Colors and Type tabs. */}
      <div className="sticky top-0 z-10 bg-background px-4 pt-3 pb-1 h-10 flex items-center justify-between gap-2 shrink-0">
        <span className="text-[12px] font-[500] text-ink-3">Looks on record <span className="text-ink-4 tabular-nums">{snapshots.length}</span></span>
        <span className="flex items-center gap-0.5 -mr-1.5">
          <button type="button" onClick={() => step(-1)} disabled={idx <= 1} aria-label="Earlier look" className={stepBtn}>
            <CaretLeft weight="bold" className={ICON.inline} />
          </button>
          <span className="text-[12px] text-ink-4 tabular-nums min-w-[44px] text-center" aria-live="polite">
            {idx + 1} of {snapshots.length}
          </span>
          <button type="button" onClick={() => step(1)} disabled={idx >= snapshots.length - 1} aria-label="Later look" className={stepBtn}>
            <CaretRight weight="bold" className={ICON.inline} />
          </button>
        </span>
      </div>

      {snapA && snapB ? (
        <div className="px-3 pt-2 pb-6">
          {snapA.screenshot_url && snapB.screenshot_url ? (
            <CompareSlider
              key={`${snapA.id}-${snapB.id}`}
              before={snapA.screenshot_url}
              after={snapB.screenshot_url}
              labels={[`Old · ${formatDate(snapA.captured_at)}`, `New · ${formatDate(snapB.captured_at)}`]}
              alt="This site"
              ratio="3 / 4"
            />
          ) : (
            <p className="text-meta text-ink-4 py-10 text-center">No capture for one of these dates.</p>
          )}
          <div aria-busy={pairLoading} className="px-1 pt-3 transition-opacity duration-[var(--dur-2)] aria-busy:opacity-55">
            {pair && <Changes pair={pair} />}
          </div>
        </div>
      ) : (
        <p className="text-meta text-ink-4 p-4">Pick a look to compare.</p>
      )}
    </div>
  )
}

/** One or two quiet lines: what moved between the two looks, or that nothing did. */
function Changes({ pair }: { pair: PairDiff }) {
  const fonts = pair.typoChanges.filter(t => t.familyChanged)
  const colours = pair.appeared.length + pair.vanished.length > 0
  if (!colours && !fonts.length) {
    return <p className="text-[12.5px] text-ink-4">Same colours and fonts as the look before.</p>
  }
  return (
    <div className="flex flex-col gap-2 text-[12.5px] text-ink-3">
      {colours && (
        <p className="flex flex-wrap items-center gap-1.5">
          <span className="text-ink-4 mr-1">Colours</span>
          <span className="sr-only">from {pair.vanished.map(c => c.hex).join(', ') || 'none'} to {pair.appeared.map(c => c.hex).join(', ') || 'none'}</span>
          {pair.vanished.map(c => <Swatch key={'v' + c.hex} hex={c.hex} old />)}
          <span aria-hidden="true" className="text-ink-4 px-0.5">→</span>
          {pair.appeared.map(c => <Swatch key={'a' + c.hex} hex={c.hex} />)}
        </p>
      )}
      {fonts.map(t => (
        <p key={t.role}>
          <span className="text-ink-4 mr-1 capitalize">{t.role}</span>{' '}
          <span className="text-ink-4">{t.beforeFamily ?? 'None'}</span>
          <span aria-hidden="true" className="text-ink-4"> → </span><span className="sr-only"> to </span>
          <span className="text-ink">{t.afterFamily ?? 'None'}</span>
        </p>
      ))}
    </div>
  )
}

function Swatch({ hex, old }: { hex: string; old?: boolean }) {
  return (
    <span
      aria-hidden="true"
      title={hex}
      className={'w-3.5 h-3.5 rounded-full border border-black/[0.06] dark:border-white/[0.22] shrink-0' + (old ? ' opacity-40' : '')}
      style={{ backgroundColor: hex }}
    />
  )
}
