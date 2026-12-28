'use client'

import { BTN, CARD, ICON, INPUT, R } from '@/components/member-card'

import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, ArrowUpRight, Check, Globe, Minus, Plus, Warning } from '@phosphor-icons/react'
import Link from 'next/link'
import { Spinner } from '@/components/ui/spinner'
import { EASE, DUR } from '@/lib/motion'
import { useSiteRequests } from '@/lib/use-site-requests'
import { track } from '@/lib/analytics'
import { Turnstile, type TurnstileHandle } from '@/components/turnstile'

type PreviewState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'new'; title: string; image: string | null; favicon: string; reachable: boolean }
  | { kind: 'existing'; id: string; title: string; image: string | null }
  | { kind: 'already-requested'; requestCount: number; status: string; sourceId: string | null; title: string | null; image: string | null }
  | { kind: 'unreachable'; message: string }
  | { kind: 'rate-limited'; retryAfterSeconds: number }

/**
 * The submit form: one card. The address field (one per line for several)
 * with its live check in the body, the optional details folded behind a
 * footer action, Submit on the right. Same machinery as before: duplicate
 * check, batch paste, remembered requests, the person check and the limits.
 */
export function SubmitForm() {
  const [url, setUrl] = useState('')
  const [email, setEmail] = useState('')
  const [credit, setCredit] = useState('')
  const [note, setNote] = useState('')
  const [extrasOpen, setExtrasOpen] = useState(false)
  const [preview, setPreview] = useState<PreviewState>({ kind: 'idle' })
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState<{ title: string | null; count: number } | null>(null)
  const [batchResults, setBatchResults] = useState<Array<{ url: string; state: string; site?: { id: string; title: string }; message?: string; requestCount?: number }> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [honeypot, setHoneypot] = useState('')
  const [human, setHuman] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileHandle>(null)

  const inputRef = useRef<HTMLTextAreaElement>(null)
  const checkSeq = useRef(0)
  const { requests, remember } = useSiteRequests()

  // ?url= carries the search that found nothing — reading it after mount
  // keeps the page itself static, so the Worker never renders it per visit.
  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get('url')
    if (u) setUrl(u)
    const t = setTimeout(() => inputRef.current?.focus(), 60)
    return () => clearTimeout(t)
  }, [])

  // One per line, comma, or space run — mirrors the server split exactly.
  const parts = url.split(/[\n,]+/).map(part => part.trim()).filter(Boolean).slice(0, 10)
  const isBatch = parts.length > 1

  // Resolve what they typed, debounced — the same flow the dialog used.
  useEffect(() => {
    if (parts.length !== 1) {
      setPreview({ kind: 'idle' })
      return
    }
    const trimmed = url.trim()
    if (trimmed.length < 4 || !trimmed.includes('.')) {
      setPreview({ kind: 'idle' })
      return
    }

    setPreview(p => (p.kind === 'idle' ? { kind: 'checking' } : p))
    const seq = ++checkSeq.current

    const t = setTimeout(async () => {
      try {
        setPreview({ kind: 'checking' })
        const res = await fetch('/api/request/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: trimmed }),
        })
        const data = await res.json()
        // A slower earlier lookup must not overwrite a newer one.
        if (seq !== checkSeq.current) return

        if (data.state === 'existing') {
          setPreview({ kind: 'existing', id: data.site.id, title: data.site.title, image: data.site.image })
        } else if (data.state === 'already-requested') {
          setPreview({
            kind: 'already-requested',
            requestCount: data.requestCount,
            status: data.status,
            sourceId: data.sourceId,
            title: data.preview?.title ?? null,
            image: data.preview?.image ?? null,
          })
        } else if (data.state === 'new') {
          setPreview({
            kind: 'new',
            title: data.preview.title,
            image: data.preview.image,
            favicon: data.preview.favicon,
            reachable: data.preview.reachable,
          })
        } else if (data.state === 'unreachable') {
          setPreview({ kind: 'unreachable', message: data.message })
        } else if (data.state === 'rate-limited') {
          setPreview({ kind: 'rate-limited', retryAfterSeconds: data.retryAfterSeconds })
        } else {
          setPreview({ kind: 'idle' })
        }
      } catch {
        if (seq !== checkSeq.current) return
        // The dev server has no database, so the live check can never answer
        // and the rest of the form would stay invisible. Pretend the site is
        // new, but only on localhost — never on the live domain.
        if (window.location.hostname === 'localhost') {
          setPreview({
            kind: 'new',
            title: trimmed.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, ''),
            image: null,
            favicon: '',
            reachable: false,
          })
          return
        }
        setPreview({ kind: 'idle' })
      }
    }, 450)

    return () => clearTimeout(t)
  }, [url])

  const submit = useCallback(async () => {
    if (submitting || !human) return
    setSubmitting(true)
    setError(null)
    setBatchResults(null)

    const previewTitle =
      preview.kind === 'new' ? preview.title
      : preview.kind === 'already-requested' ? preview.title
      : null
    const previewImage =
      preview.kind === 'new' ? preview.image
      : preview.kind === 'already-requested' ? preview.image
      : null

    try {
      const res = await fetch('/api/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          company: honeypot, // real people never fill this
          turnstile: human ?? '',
          email: email.trim() || undefined,
          credit: isBatch ? undefined : credit.trim() || undefined,
          note: isBatch ? undefined : note.trim() || undefined,
          preview: { title: previewTitle, image: previewImage },
        }),
      })
      const data = await res.json()

      if (data.state === 'existing') {
        setPreview({ kind: 'existing', id: data.site.id, title: data.site.title, image: null })
      } else if (data.state === 'received') {
        remember(url.trim(), previewTitle)
        track('site_request_submitted', { request_count: 1, is_batch: false })
        setSubmitted({ title: previewTitle, count: data.requestCount ?? 1 })
      } else if (data.state === 'batch' && Array.isArray(data.results)) {
        const receivedCount = data.results.filter((r: { state: string }) => r.state === 'received').length
        for (const r of data.results) {
          if (r.state === 'received') remember(r.url, null)
        }
        if (receivedCount > 0) {
          track('site_request_submitted', { request_count: receivedCount, is_batch: true })
        }
        setBatchResults(data.results)
      } else {
        setError(data.message ?? 'That did not go through. Try again.')
      }
    } catch {
      setError('Could not reach the server. Check your connection.')
    } finally {
      setSubmitting(false)
      // Tokens are single-use; get a fresh one for the next submission.
      turnstileRef.current?.reset()
    }
  }, [url, preview, submitting, email, credit, note, isBatch, remember, honeypot, human])

  const looksLikeUrl = (part: string) => part.includes('.') && part.length >= 4
  const canSubmit =
    !submitting &&
    (isBatch
      ? parts.length > 0 && parts.every(looksLikeUrl)
      : preview.kind === 'new' || preview.kind === 'already-requested')

  // After sending, the receipt takes the form's place; what this browser
  // submitted stays listed below either way.
  if (submitted || batchResults) {
    return (
      <div className="flex flex-col gap-4">
        {submitted ? (
          <SubmittedView
            title={submitted.title}
            count={submitted.count}
            onAnother={() => { setSubmitted(null); setUrl(''); setCredit(''); setNote(''); setExtrasOpen(false); setPreview({ kind: 'idle' }) }}
          />
        ) : (
          <BatchResults
            results={batchResults!}
            onAnother={() => { setBatchResults(null); setUrl(''); setPreview({ kind: 'idle' }) }}
          />
        )}
        <YourRequests requests={requests} />
      </div>
    )
  }

  const label = isBatch
    ? `Submit ${parts.length} sites`
    : preview.kind === 'already-requested' ? 'Add my voice' : 'Submit'

  return (
    <div className="flex flex-col gap-4">
      <form
        className={CARD.shell}
        onSubmit={e => { e.preventDefault(); if (canSubmit) submit() }}
      >
        <div className={CARD.head}>
          <span>Suggest a site</span>
          <span className="text-[12px] text-ink-4 tabular-nums">
            {isBatch ? `${parts.length} addresses` : 'One per line for several'}
          </span>
        </div>

        <div className={CARD.pad + ' py-4'}>
          <label htmlFor="submit-url" className="sr-only">Website addresses, one per line</label>
          <div className="relative">
            <Globe className={ICON.inline + ' absolute left-3 top-[13px] text-ink-4 pointer-events-none'} weight="bold" />
            <textarea
              id="submit-url"
              ref={inputRef}
              rows={Math.min(6, Math.max(1, url.split('\n').length))}
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="stripe.com"
              value={url}
              onChange={e => setUrl(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canSubmit && human) { e.preventDefault(); submit() } }}
              className={`${INPUT} h-auto min-h-10 pl-9 pr-9 py-[9px] leading-[20px] resize-none`}
            />
            {preview.kind === 'checking' && (
              <span className="absolute right-3 top-[13px]">
                <Spinner className={ICON.inline} />
              </span>
            )}
          </div>

          {/* Hidden from people, irresistible to form-filling bots. Not
              display:none — some bots skip those; this is off-screen and
              removed from the tab order and the accessibility tree. */}
          <div aria-hidden="true" className="absolute w-px h-px overflow-hidden -left-[9999px]">
            <label htmlFor="hl-company">Company</label>
            <input id="hl-company" name="company" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={e => setHoneypot(e.target.value)} />
          </div>

          <PreviewCard preview={preview} />

          {preview.kind === 'unreachable' && (
            <p role="status" className="mt-3 text-[13px] text-error-ink flex items-center gap-1.5">
              <Warning className={ICON.inline + ' shrink-0'} weight="bold" />
              {preview.message}
            </p>
          )}

          {preview.kind === 'rate-limited' && (
            <p role="status" className="mt-3 text-[13px] text-ink-3">
              Give it {Math.ceil(preview.retryAfterSeconds / 60)} minute
              {Math.ceil(preview.retryAfterSeconds / 60) === 1 ? '' : 's'} and try again.
            </p>
          )}

          {error && (
            <p role="status" className="mt-3 text-[13px] text-error-ink flex items-center gap-1.5">
              <Warning className={ICON.inline + ' shrink-0'} weight="bold" />
              {error}
            </p>
          )}

          {!isBatch && extrasOpen && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="submit-credit" className={CARD.label + ' block mb-2'}>Name or handle</label>
                <input id="submit-credit" type="text" autoComplete="off" spellCheck={false} maxLength={120}
                  placeholder="@yourname" value={credit} onChange={e => setCredit(e.target.value)} className={INPUT} />
              </div>
              <div>
                <label htmlFor="submit-email" className={CARD.label + ' block mb-2'}>Email</label>
                <input id="submit-email" type="email" inputMode="email" autoComplete="email" spellCheck={false}
                  placeholder="you@studio.com" value={email} onChange={e => setEmail(e.target.value)} className={INPUT} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="submit-note" className={CARD.label + ' block mb-2'}>Note</label>
                <input id="submit-note" type="text" autoComplete="off" spellCheck={false} maxLength={280}
                  placeholder="Anything the reviewer should know" value={note} onChange={e => setNote(e.target.value)} className={INPUT} />
              </div>
            </div>
          )}

          <Turnstile ref={turnstileRef} onToken={setHuman} />

          <p className={CARD.meta + ' mt-3'}>
            {!isBatch && extrasOpen
              ? 'All optional. Your name goes with the site if it’s added.'
              : 'A person reviews every site. Added sites appear in the gallery.'}
          </p>
        </div>

        <div className={CARD.foot}>
          {!isBatch && (
            <button
              type="button"
              onClick={() => setExtrasOpen(o => !o)}
              aria-expanded={extrasOpen}
              className={CARD.footBtn}
            >
              {extrasOpen ? <Minus className={ICON.inline} weight="bold" /> : <Plus className={ICON.inline} weight="bold" />}
              {extrasOpen ? 'Hide details' : 'Add your details'}
            </button>
          )}
          <button
            type="submit"
            disabled={!canSubmit || !human}
            className={BTN.primary + ' ml-auto'}
          >
            {submitting ? <Spinner className={ICON.inline + ' border-t-background'} /> : null}
            {submitting ? 'Sending…' : label}
            {!submitting && <ArrowRight className={ICON.inline} weight="bold" />}
          </button>
        </div>
      </form>

      <YourRequests requests={requests} />
    </div>
  )
}

/** A result row inside the card: thumbnail, what we found, and one way on. */
function ResultRow({ image, favicon, children, action }: { image?: string | null; favicon?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, transform: 'translateY(4px)' }}
      animate={{ opacity: 1, transform: 'translateY(0px)' }}
      transition={{ duration: DUR.color, ease: EASE }}
      className={'mt-3 flex items-center gap-3 p-2 ' + R.control + ' bg-foreground/[0.025] border border-edge'}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="w-14 h-10 rounded-[5px] object-cover object-top border border-edge-faint shrink-0 bg-muted" />
      ) : favicon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={favicon} alt="" className="w-14 h-10 rounded-[5px] object-contain p-2 border border-edge-faint shrink-0 bg-muted" />
      ) : (
        <span className="w-14 h-10 rounded-[5px] border border-edge-faint shrink-0 bg-muted" />
      )}
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </motion.div>
  )
}

const viewLink = (id: string) => (
  <Link href={`/?site=${id}`} className={CARD.footBtn + ' shrink-0'}>
    View <ArrowUpRight className={ICON.inline} weight="bold" />
  </Link>
)

function PreviewCard({ preview }: { preview: PreviewState }) {
  if (preview.kind === 'idle' || preview.kind === 'checking') return null

  // Rendered by the parent as a plain line.
  if (preview.kind === 'unreachable' || preview.kind === 'rate-limited') return null

  // The most common outcome, and the one worth getting right: the site is
  // already here. Answer with the site rather than with a refusal.
  if (preview.kind === 'existing') {
    return (
      <ResultRow image={preview.image} action={viewLink(preview.id)}>
        <p className="text-[13.5px] font-[560] text-ink truncate">{preview.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-3">
          <Check className={ICON.micro + ' text-[var(--color-success)]'} weight="bold" />
          Already in the library
        </p>
      </ResultRow>
    )
  }

  if (preview.kind === 'already-requested') {
    const added = preview.status === 'added'
    return (
      <ResultRow image={preview.image} action={added && preview.sourceId ? viewLink(preview.sourceId) : undefined}>
        <p className="text-[13.5px] font-[560] text-ink truncate">{preview.title ?? 'This site'}</p>
        <p className="mt-0.5 text-[12px] text-ink-3">
          {added ? 'Added since it was submitted' : preview.requestCount === 1
            ? 'Already submitted by one person'
            : `Already submitted by ${preview.requestCount} people`}
        </p>
      </ResultRow>
    )
  }

  return (
    <ResultRow image={preview.image} favicon={preview.favicon}>
      <p className="text-[13.5px] font-[560] text-ink truncate">{preview.title}</p>
      <p className="mt-0.5 text-[12px] text-ink-3">
        {preview.reachable ? 'New to the library' : 'No preview, but you can still submit it'}
      </p>
    </ResultRow>
  )
}

function BatchResults({
  results, onAnother,
}: {
  results: Array<{ url: string; state: string; site?: { id: string; title: string }; message?: string; requestCount?: number }>
  onAnother: () => void
}) {
  const received = results.filter(r => r.state === 'received').length
  return (
    <motion.section
      initial={{ opacity: 0, transform: 'translateY(6px)' }}
      animate={{ opacity: 1, transform: 'translateY(0px)' }}
      transition={{ duration: DUR.move, ease: EASE }}
      className={CARD.shell}
      role="status"
    >
      <div className={CARD.head}>
        <span>Submitted</span>
        <span className="text-[12px] text-ink-4 tabular-nums">{received} of {results.length}</span>
      </div>
      <ul className={CARD.pad + ' py-2'} role="list">
        {results.map(r => (
          <li key={r.url} className="h-10 flex items-center gap-3 min-w-0 border-t border-edge-faint first:border-t-0">
            <span className="flex-1 truncate text-[13.5px] text-ink-2">{r.url}</span>
            {r.state === 'received' && (
              <span className="shrink-0 inline-flex items-center gap-1 text-[12px] text-ink-3">
                <Check className={ICON.micro + ' text-[var(--color-success)]'} weight="bold" /> Submitted
              </span>
            )}
            {r.state === 'existing' && r.site && (
              <Link href={`/?site=${r.site.id}`} className="shrink-0 text-[12px] text-ink-2 hover:text-ink underline underline-offset-2 transition-colors">
                In the library
              </Link>
            )}
            {r.state === 'invalid' && (
              <span className="shrink-0 text-[12px] text-error-ink" title={r.message}>Skipped</span>
            )}
          </li>
        ))}
      </ul>
      <div className={CARD.foot}>
        <span className={CARD.meta + ' pl-2 max-sm:hidden'}>A person reviews each one.</span>
        <button onClick={onAnother} className={CARD.footBtn + ' ml-auto'}>Submit more</button>
        <Link href="/" className={BTN.primary}>Done</Link>
      </div>
    </motion.section>
  )
}

function SubmittedView({
  title, count, onAnother,
}: { title: string | null; count: number; onAnother: () => void }) {
  return (
    <motion.section
      initial={{ opacity: 0, transform: 'translateY(6px)' }}
      animate={{ opacity: 1, transform: 'translateY(0px)' }}
      transition={{ duration: DUR.move, ease: EASE }}
      className={CARD.shell}
      role="status"
    >
      <div className={CARD.head}>
        <span>Submitted</span>
        <Check className={ICON.inline + ' text-[var(--color-success)]'} weight="bold" />
      </div>
      <div className={CARD.pad + ' py-4'}>
        <p className={CARD.title + ' truncate'}>{title ?? 'Your site'}</p>
        <p className={CARD.body + ' mt-1'}>
          {count > 1
            ? `You're the ${ordinal(count)} person to ask for it. A person reviews it next.`
            : 'A person reviews it next. If it’s added, it appears in the gallery.'}
        </p>
      </div>
      <div className={CARD.foot}>
        <button onClick={onAnother} className={CARD.footBtn}>Submit another</button>
        <Link href="/" className={BTN.primary + ' ml-auto'}>
          Back to the library <ArrowRight className={ICON.inline} weight="bold" />
        </Link>
      </div>
    </motion.section>
  )
}

function YourRequests({ requests }: { requests: ReturnType<typeof useSiteRequests>['requests'] }) {
  const shown = requests.slice(0, 4)
  if (shown.length === 0) return null

  return (
    <section className={CARD.shell}>
      <div className={CARD.head}>
        <span>You submitted</span>
        <span className="text-[12px] text-ink-4 tabular-nums">{requests.length}</span>
      </div>
      <ul className={CARD.pad + ' py-2'} role="list">
        {shown.map(entry => {
          const added = entry.status === 'added' && entry.sourceId
          return (
            <li key={entry.normalized} className="h-10 flex items-center gap-3 border-t border-edge-faint first:border-t-0">
              <span className="flex-1 truncate text-[13.5px] text-ink-2">
                {entry.title ?? entry.normalized}
              </span>
              {added ? (
                <Link
                  href={`/?site=${entry.sourceId}`}
                  className="shrink-0 inline-flex items-center gap-1 text-[12px] text-ink-2 hover:text-ink transition-colors"
                >
                  <Check className={ICON.micro + ' text-[var(--color-success)]'} weight="bold" /> Added
                </Link>
              ) : (
                <span className="shrink-0 text-[12px] text-ink-4">
                  {entry.status === 'dismissed' ? 'Passed' : 'Pending'}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <div className={CARD.foot + ' px-4'}>
        <span className={CARD.meta}>You&apos;ll see here when one is added.</span>
      </div>
    </section>
  )
}

function ordinal(n: number): string {
  const suffix = ['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] ?? ['th', 'st', 'nd', 'rd'][n % 100] ?? 'th'
  return `${n}${suffix}`
}
