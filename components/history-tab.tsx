// components/history-tab.tsx
// Per-site time travel, as a list to scroll: the current look on top, each
// earlier look under it, newest first. Weekly checks that found the same
// design fold into the look they repeat (lib/history-looks.ts), and each look
// says what changed from the one before. Nothing to drag or pick.
'use client'

import { fontName } from '@/lib/font-name'
import { Check } from '@phosphor-icons/react'
import { fontFamilyLine, hexValue } from '@/lib/copy'
import { useCopy } from '@/lib/use-copied'
import { useState, useEffect } from 'react'
import { Spinner } from './ui/spinner'
import { BTN, CARD } from './member-card'
import { useAccount, openSignIn, noteTry } from '@/lib/account-client'
import { openProOffer, lockSeen, tryUsed } from '@/lib/pro-offer'
import { WatchRow } from './watch-button'
import { foldLooks, type CheckIn, type Look, type LookChange } from '@/lib/history-looks'

type HistorySnapshot = CheckIn

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return iso
  }
}

export function HistoryTab({ siteId, siteName }: { siteId: number; siteName: string }) {
  const [snapshots, setSnapshots] = useState<HistorySnapshot[] | null>(null)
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
        setSnapshots(raw.snapshots)
      })
      .catch(() => { if (!cancelled) setSnapshots([]) })
    return () => { cancelled = true }
  }, [siteId, pro, status])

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
            <p className={CARD.body + ' mt-1'}>Every look since {formatDate(locked.since)}, with the colours and type that changed.</p>
            <p className={CARD.meta + ' mt-2'}>
              {status === 'signed-in'
                ? 'You’ve used your free History on another site. Pro opens it on every site.'
                : 'Your first site’s History is free with an account.'}
            </p>
          </div>
          {/* Watch has its own free try, so it stays open here. */}
          <div className="p-1.5 border-t border-edge"><WatchRow siteId={siteId} siteName={siteName} /></div>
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

  // Too soon for a second look: say what happens next, and offer the alert.
  if (snapshots.length < 2) {
    return (
      <div className="flex flex-1 items-start justify-center p-4">
        <section className={CARD.shell + ' w-full max-w-[360px]'}>
          <div className={CARD.head}><span>History</span><span className="text-ink-4">Checked weekly</span></div>
          <div className={CARD.pad + ' py-4'}>
            <p className={CARD.title}>{snapshots.length ? `Tracking since ${formatDate(snapshots[0].captured_at)}` : 'Tracking starts this week'}</p>
            <p className={CARD.body + ' mt-1'}>Each week we check {siteName} again. A new look lands here, with the colours and type that changed.</p>
          </div>
          <div className="p-1.5 border-t border-edge"><WatchRow siteId={siteId} siteName={siteName} /></div>
        </section>
      </div>
    )
  }

  const looks = foldLooks(snapshots)

  return (
    <div className="scroll-contained flex flex-col flex-1 min-h-0 overflow-y-auto">
      {trial && (
        <p className="shrink-0 px-4 py-2.5 border-b border-edge text-[12.5px] leading-[1.4] text-ink-3">
          This is your free History. Pro opens it on every site.
        </p>
      )}

      {/* Same strip as the Colors and Type tabs. */}
      <div className="sticky top-0 z-10 bg-background px-4 pt-3 pb-1 h-10 flex items-center justify-between gap-2 shrink-0">
        <span className="text-[12px] font-[500] text-ink-3">Looks <span className="text-ink-4 tabular-nums">{looks.length}</span></span>
        <span className="text-[12px] text-ink-4">Checked weekly · newest first</span>
      </div>
      <div className="px-1.5 pt-1 shrink-0"><WatchRow siteId={siteId} siteName={siteName} /></div>

      <ol className="px-3 pt-2 pb-6 flex flex-col gap-8">
        {looks.map((look, i) => (
          <LookItem key={look.first.id} look={look} current={i === 0} only={looks.length === 1} />
        ))}
      </ol>
    </div>
  )
}

function LookItem({ look, current, only }: { look: Look; current: boolean; only: boolean }) {
  const from = formatDate(look.first.captured_at)
  const to = formatDate(look.last.captured_at)
  const when = current ? `Current look, since ${from}` : look.checks > 1 ? `${from} – ${to}` : from
  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <span className={'text-[13px] tabular-nums ' + (current ? 'font-[600] text-ink' : 'font-[500] text-ink-2')}>{when}</span>
        {look.checks > 1 && <span className="text-[12px] text-ink-4 tabular-nums">Seen {look.checks} times</span>}
      </div>
      <div className="relative w-full overflow-hidden rounded-[10px] border border-edge bg-muted" style={{ aspectRatio: '3 / 4' }}>
        {look.first.screenshot_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={look.first.screenshot_url} alt={`This site as it looked from ${from}`} loading="lazy" className="absolute inset-0 w-full h-full object-cover object-top" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-meta text-ink-4">No capture for this look</span>
        )}
      </div>
      <div className="px-1">
        {look.change ? <ChangeLine change={look.change} />
          : <p className="text-[12.5px] text-ink-4">{only ? `No redesign found in ${look.checks} checks.` : 'First look on record'}</p>}
      </div>
    </li>
  )
}

/** What changed from the look before: colours old → new, each new typeface. */
function ChangeLine({ change }: { change: LookChange }) {
  const colours = change.added.length + change.removed.length > 0
  // Every swatch and typeface here copies, like everywhere else in the panel.
  const { copiedId, copy } = useCopy()
  return (
    <div className="flex flex-col gap-1.5 text-[12.5px] text-ink-3">
      <p className="text-ink-4">Changed from the look before</p>
      {colours && (
        <p className="flex flex-wrap items-center gap-1.5">
          <span className="text-ink-4 mr-1">Colours</span>
          <span className="sr-only">from {change.removed.join(', ') || 'none'} to {change.added.join(', ') || 'none'}</span>
          {change.removed.map(h => <Swatch key={'r' + h} hex={h} old copied={copiedId === 'r' + h} onCopy={() => copy('r' + h, hexValue(h))} />)}
          <span aria-hidden="true" className="text-ink-4 px-0.5">→</span>
          {change.added.map(h => <Swatch key={'a' + h} hex={h} copied={copiedId === 'a' + h} onCopy={() => copy('a' + h, hexValue(h))} />)}
        </p>
      )}
      {change.fonts.map(f => (
        <p key={f.role}>
          <span className="text-ink-4 mr-1 capitalize">{f.role}</span>{' '}
          <FontName raw={f.before} role={f.role} muted copied={copiedId === 'b' + f.role} onCopy={line => copy('b' + f.role, line, `${fontName(f.before!)} font-family`)} />
          <span aria-hidden="true" className="text-ink-4"> → </span><span className="sr-only"> to </span>
          <FontName raw={f.after} role={f.role} copied={copiedId === 'f' + f.role} onCopy={line => copy('f' + f.role, line, `${fontName(f.after!)} font-family`)} />
        </p>
      ))}
    </div>
  )
}

function FontName({ raw, role, muted, copied, onCopy }: { raw: string | null; role: string; muted?: boolean; copied: boolean; onCopy: (line: string) => void }) {
  if (!raw) return <span className="text-ink-4">None</span>
  const line = fontFamilyLine(raw, role)
  return (
    <button
      type="button"
      onClick={() => onCopy(line)}
      title={`Copy ${line}`}
      className={(muted ? 'text-ink-4' : 'text-ink') + ' inline-flex items-center gap-1 rounded-[5px] underline decoration-transparent underline-offset-2 hover:decoration-edge-strong hover:text-ink'}
    >
      {fontName(raw)}
      {copied && <Check className="w-3 h-3" weight="bold" aria-hidden="true" />}
    </button>
  )
}

function Swatch({ hex, old, copied, onCopy }: { hex: string; old?: boolean; copied: boolean; onCopy: () => void }) {
  const value = hexValue(hex)
  return (
    <button
      type="button"
      onClick={onCopy}
      title={`Copy ${value}`}
      aria-label={`Copy ${value}`}
      // The dot is drawn at 14px; the ::before takes the target to 26px.
      className={'relative grid place-items-center w-3.5 h-3.5 rounded-full border border-black/[0.06] dark:border-white/[0.22] shrink-0 before:absolute before:-inset-1.5 before:content-[\'\'] hover:scale-[1.25]' + (old && !copied ? ' opacity-40' : '')}
      style={{ backgroundColor: hex, color: inkOnHex(hex) }}
    >
      {copied && <Check className="w-2.5 h-2.5" weight="bold" aria-hidden="true" />}
    </button>
  )
}

/** A check that reads on the swatch it sits on. */
function inkOnHex(hex: string): string {
  const v = hexValue(hex).slice(1, 7)
  if (v.length !== 6) return 'currentColor'
  const [r, g, b] = [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6 ? 'rgba(0,0,0,0.8)' : 'rgba(255,255,255,0.92)'
}
