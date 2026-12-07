// components/history-tab.tsx
// Per-site time travel: a dated timeline of every look, the chosen look and
// the one before it in one before/after slider, and a What changed card
// (colours removed and added, each type role before and after).
'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { CompareSlider } from './compare-slider'
import { TabEmptyState } from './tab-empty-state'
import { Spinner } from './ui/spinner'
import { BTN, CARD } from './member-card'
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

  // Keep the After stop in view; no smooth scroll, arrow keys move it often.
  const track = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = track.current?.querySelector<HTMLElement>(`[data-stop="${bId}"]`)
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [bId, snapshots])

  function scrubKeyDown(e: React.KeyboardEvent) {
    if (!snapshots || snapshots.length < 2) return
    const idx = snapshots.findIndex(s => s.id === bId)
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? Math.min(idx + 1, snapshots.length - 1)
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? Math.max(idx - 1, 0)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? snapshots.length - 1
      : null
    if (to == null) return
    e.preventDefault()
    selectB(snapshots[to].id)
    track.current?.querySelector<HTMLElement>(`[data-stop="${snapshots[to].id}"]`)?.focus()
  }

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
  const anyRedesign = snapshots.some(s => s.redesigned_vs_previous)
  const labels = stopLabels(snapshots)

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto" data-lenis-prevent>
      {trial && (
        <p className="shrink-0 px-4 py-2.5 border-b border-edge text-[12.5px] leading-[1.4] text-ink-3">
          This is your free History. Pro opens it on every site.
        </p>
      )}

      {/* Timeline: one stop per look, oldest on the left. A stop becomes
          After; Before is always the look just before it. */}
      <div className="shrink-0 border-b border-edge pt-3 pb-1">
        <div className={CARD.pad + ' flex items-center justify-between gap-3 mb-1'}>
          <span className={CARD.label}>{snapshots.length} looks</span>
          {anyRedesign && (
            <span className={CARD.meta + ' inline-flex items-center gap-1.5'}>
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-ink-3" />Redesign
            </span>
          )}
        </div>
        <div
          ref={track}
          role="radiogroup"
          aria-label="Pick a date to compare with the one before it"
          onKeyDown={scrubKeyDown}
          className="overflow-x-auto no-scrollbar px-2"
        >
          <div className="relative flex w-max">
          {/* The rail, drawn through the centre of the stops. */}
          <span aria-hidden="true" className="absolute left-[38px] right-[38px] top-[18px] h-px bg-edge" />
          {snapshots.map((s, i) => {
            const after = s.id === bId
            const before = s.id === aId
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={after}
                tabIndex={after ? 0 : -1}
                data-stop={s.id}
                onClick={() => selectB(s.id)}
                aria-label={`${formatDate(s.captured_at)}${s.redesigned_vs_previous ? ', redesigned' : ''}${before ? ', before' : ''}`}
                title={formatDate(s.captured_at)}
                className="relative shrink-0 w-[76px] h-14 flex flex-col items-center gap-1.5 pt-[13px] rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-pro group"
              >
                <span
                  aria-hidden="true"
                  className={[
                    'relative w-[11px] h-[11px] rounded-full border-2 transition-colors',
                    after ? 'bg-foreground border-foreground'
                      : before ? 'bg-background border-foreground'
                      : 'bg-background border-foreground/25 group-hover:border-foreground/50',
                  ].join(' ')}
                >
                  {s.redesigned_vs_previous && i > 0 && (
                    <span className="absolute -top-[7px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-ink-3" />
                  )}
                </span>
                <span className={[
                  'flex flex-col items-center gap-1 text-[12px] leading-none tabular-nums whitespace-nowrap',
                  after || before ? 'text-ink font-[500]' : 'text-ink-4 group-hover:text-ink-3',
                ].join(' ')}>
                  <span>{labels[i].day}</span>
                  {labels[i].time && <span className="text-ink-4 font-[400]">{labels[i].time}</span>}
                </span>
              </button>
            )
          })}
          </div>
        </div>
      </div>

      {/* Comparison */}
      {!snapB ? (
        <p className="text-meta text-ink-4 p-4">Pick a date to compare.</p>
      ) : !snapA ? (
        <div className="flex flex-col gap-2 p-4">
          <Capture snap={snapB} />
          <p className={CARD.meta}>The first look on record. Pick a later date to see what changed.</p>
        </div>
      ) : pairLoading && !pair ? (
        <div className="flex items-center justify-center flex-1 py-10">
          <Spinner />
        </div>
      ) : (
        <div
          aria-busy={pairLoading}
          className="flex flex-col gap-4 p-4 transition-opacity duration-[var(--dur-2)] aria-busy:opacity-55"
        >
          <section aria-label="Screenshots">
            {snapA.screenshot_url && snapB.screenshot_url ? (
              <CompareSlider
                key={`${snapA.id}-${snapB.id}`}
                before={snapA.screenshot_url}
                after={snapB.screenshot_url}
                alt={`This site on ${formatDate(snapA.captured_at)} and ${formatDate(snapB.captured_at)}`}
                ratio="16 / 11"
              />
            ) : (
              <Capture snap={snapB.screenshot_url ? snapB : snapA} />
            )}
            <div className={CARD.meta + ' flex justify-between gap-3 mt-2 tabular-nums'}>
              <span>Before · {formatDate(snapA.captured_at)}</span>
              <span>After · {formatDate(snapB.captured_at)}</span>
            </div>
          </section>

          {pair && <WhatChanged pair={pair} siteId={siteId} />}
        </div>
      )}
    </div>
  )
}

/** Stop labels: the day, and the time under it when two looks share a day. */
function stopLabels(snaps: HistorySnapshot[]): Array<{ day: string; time: string | null }> {
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const days = snaps.map(s => day(s.captured_at))
  const anyShared = days.some((d, i) => days.indexOf(d) !== i)
  return snaps.map((s, i) => ({
    day: days[i],
    time: anyShared ? new Date(s.captured_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : null,
  }))
}

/** One capture in the slider's frame, for when there is nothing to compare it with. */
function Capture({ snap }: { snap: HistorySnapshot }) {
  return (
    <div className="relative w-full overflow-hidden rounded-[10px] border border-edge bg-muted" style={{ aspectRatio: '16 / 11' }}>
      {snap.screenshot_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={snap.screenshot_url} alt={`This site on ${formatDate(snap.captured_at)}`} loading="lazy" className="absolute inset-0 w-full h-full object-cover object-top" />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-meta text-ink-4">No capture for this date</span>
      )}
    </div>
  )
}

function Dot({ hex, gone }: { hex: string; gone?: boolean }) {
  return (
    <span
      title={hex}
      className={'relative w-4 h-4 rounded-full border border-black/[0.06] dark:border-white/[0.22] shrink-0' + (gone ? ' opacity-45' : '')}
      style={{ backgroundColor: hex }}
    >
      {gone && <span aria-hidden="true" className="absolute left-1/2 top-[-2px] bottom-[-2px] w-px -translate-x-1/2 rotate-45 bg-foreground" />}
    </span>
  )
}

/** The card: colours, then one line per type role, before → after. */
function WhatChanged({ pair, siteId }: { pair: PairDiff; siteId: number }) {
  const coloursSame = pair.appeared.length === 0 && pair.vanished.length === 0
  return (
    <section aria-label="What changed" className={CARD.shell}>
      <div className={CARD.head}>
        <span>What changed</span>
        {pair.redesigned && <span className={CARD.pill}>Redesign</span>}
      </div>
      <dl className={CARD.pad + ' py-3 grid grid-cols-[72px_1fr] gap-x-3 gap-y-2.5 items-center text-[13.5px] leading-[1.35]'}>
        <dt className={CARD.meta}>Colours</dt>
        <dd className="min-w-0">
          {coloursSame ? (
            <span className="text-ink-4">Unchanged</span>
          ) : (
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="sr-only">Removed {pair.vanished.map(c => c.hex).join(', ') || 'none'}. Added {pair.appeared.map(c => c.hex).join(', ') || 'none'}.</span>
              {pair.vanished.map(c => <Dot key={'v' + c.hex} hex={c.hex} gone />)}
              {pair.vanished.length > 0 && pair.appeared.length > 0 && <span aria-hidden="true" className="text-ink-4 px-0.5">→</span>}
              {pair.appeared.map(c => <Dot key={'a' + c.hex} hex={c.hex} />)}
            </span>
          )}
        </dd>
        {pair.typoChanges.length === 0 ? (
          <>
            <dt className={CARD.meta}>Type</dt>
            <dd className="text-ink-4">Not recorded</dd>
          </>
        ) : pair.typoChanges.map(t => {
          const changed = t.familyChanged || t.weightChanged
          return (
            <Row key={t.role} label={t.role}>
              {changed ? (
                <span className="block">
                  <span className="text-ink-4">{t.beforeFamily ?? 'None'}{t.weightChanged && t.beforeWeight != null ? ` ${t.beforeWeight}` : ''}</span>
                  <span aria-hidden="true" className="text-ink-4"> → </span>
                  <span className="sr-only"> to </span>
                  <span className="text-ink">{t.afterFamily ?? 'None'}{t.weightChanged && t.afterWeight != null ? ` ${t.afterWeight}` : ''}</span>
                </span>
              ) : (
                <span className="block text-ink">{t.afterFamily ?? t.beforeFamily ?? 'None'}<span className="text-ink-4">, unchanged</span></span>
              )}
            </Row>
          )
        })}
      </dl>
      <div className={CARD.foot}>
        <a href={`/changelog?site=${siteId}`} className={CARD.footBtn + ' ml-auto'}>Open in changelog</a>
      </div>
    </section>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className={CARD.meta + ' capitalize'}>{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  )
}
