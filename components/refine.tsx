// components/refine.tsx
//
// Pro search: palette (from an image you drop, measured in your browser, or
// colours you pick), a typeface, and readable text (WCAG AA / AAA). Anyone can
// open it and set filters; the server decides who gets results, and the grid
// explains Pro to those who don't. No blur, no pop-up.
'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { SlidersHorizontal, ImageSquare, Plus, X } from '@phosphor-icons/react'
import { MENU } from '@/lib/motion'
import { REFINE_STARTERS } from '@/lib/search/demo-colours'
import { CARD, BTN, INPUT } from '@/components/member-card'
import { paletteFromFile } from '@/lib/palette-client'
import { refineActive, type RefineQuery } from '@/lib/search/refine-params'

export function Refine({ value, onApply, className = '', fonts = [], align = 'left', free = false }: { value: RefineQuery; onApply: (q: RefineQuery) => void; className?: string; fonts?: string[]; /** Which edge of the button the card hangs from. */ align?: 'left' | 'right'; /** The account's free search is still unspent: say so. */ free?: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState<RefineQuery>(value)
  const [reading, setReading] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const colourRef = useRef<HTMLInputElement>(null)

  useEffect(() => { if (open) setQ(value) }, [open, value])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('mousedown', onDown); window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open])

  async function takeImage(file: File | undefined) {
    if (!file) return
    setReading(true)
    const colours = await paletteFromFile(file, 6).catch(() => [])
    setReading(false)
    if (colours.length) setQ(v => ({ ...v, palette: colours }))
  }

  const active = refineActive(value)
  const row = 'grid grid-cols-[72px_1fr] items-start gap-3 py-3 border-t border-edge-faint first:border-t-0'
  const label = 'pt-1.5 text-[12.5px] font-[600] text-ink-2'

  return (
    <div ref={ref} className={'relative ' + className}>
      <button
        onClick={() => setOpen(v => !v)} aria-expanded={open} aria-haspopup="dialog" aria-label="Refine (Pro)" title="Refine"
        // On a phone the row has room for the icon only; an amber dot stands in for PRO.
        className={'relative h-8 px-3 max-sm:w-8 max-sm:px-0 flex items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-[500] transition-colors ' + (active ? 'bg-foreground text-background border border-foreground' : 'border border-edge-strong text-ink-3 hover:border-foreground/30 hover:text-ink-2')}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" weight="bold" />
        <span className="max-sm:hidden">Refine</span>
        <span className={'max-sm:hidden text-[11px] font-[600] tracking-[0.06em] ' + (active ? 'text-background/70' : 'text-pro')}>PRO</span>
        {!active && <span aria-hidden="true" className="sm:hidden absolute top-[5px] right-[5px] w-1.5 h-1.5 rounded-full bg-pro" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog" aria-label="Refine by palette, font and readable text"
            {...MENU}
            style={{ transformOrigin: 'top left' }}
            className={CARD.shell + ' absolute ' + (align === 'right' ? 'right-0' : 'left-0') + ' top-9 z-50 w-[320px] max-sm:fixed max-sm:inset-x-3 max-sm:top-[118px] max-sm:w-auto shadow-[0_24px_56px_-20px_rgba(0,0,0,0.35)]'}
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); void takeImage(e.dataTransfer.files?.[0]) }}
            onKeyDown={e => { if (e.key === 'Enter' && refineActive(q)) { onApply(q); setOpen(false) } }}
          >
            <div className={CARD.head}>
              <span>Refine</span>
              <span className={CARD.proPill}>{free ? 'First search free' : 'Pro'}</span>
            </div>

            <div className="px-4 pt-3.5 pb-4 space-y-4">
              <section>
                <div className="flex items-center justify-between">
                  <p className={CARD.label}>Palette</p>
                  <button onClick={() => fileRef.current?.click()} title="Measured in your browser. The image never leaves your device." className="flex items-center gap-1 text-[12px] font-[500] text-ink-3 hover:text-ink">
                    <ImageSquare className="w-3.5 h-3.5" weight="bold" /> {reading ? 'Reading…' : 'From an image'}
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={e => void takeImage(e.target.files?.[0])} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {q.palette.map(c => (
                    <button key={c} title={`Remove ${c}`} onClick={() => setQ(v => ({ ...v, palette: v.palette.filter(x => x !== c) }))}
                      className="group relative w-7 h-7 rounded-[6px] ring-1 ring-inset ring-foreground/10" style={{ background: c }}>
                      <X className="absolute inset-0 m-auto w-3 h-3 opacity-0 group-hover:opacity-100 text-white mix-blend-difference" weight="bold" />
                    </button>
                  ))}
                  {q.palette.length < 6 && (
                    <button onClick={() => colourRef.current?.click()} title="Add a colour"
                      className="w-7 h-7 grid place-items-center rounded-[6px] border border-dashed border-edge-strong text-ink-4 hover:text-ink">
                      <Plus className="w-3 h-3" weight="bold" />
                    </button>
                  )}
                  {/* A place to start: colours that each match dozens of sites. */}
                  {q.palette.length < 6 && (
                    <span className="ml-1.5 flex items-center gap-1.5" role="group" aria-label="Suggested colours">
                      {REFINE_STARTERS.filter(c => !q.palette.includes(c.hex)).slice(0, q.palette.length ? 4 : 7).map(c => (
                        <button key={c.hex} type="button" title={`Add ${c.name}`} aria-label={`Add ${c.name}`}
                          onClick={() => setQ(v => (v.palette.includes(c.hex) || v.palette.length >= 6 ? v : { ...v, palette: [...v.palette, c.hex] }))}
                          className="w-5 h-5 rounded-full ring-1 ring-inset ring-foreground/15 transition-transform duration-150 ease-[var(--ease-hover)] hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pro"
                          style={{ background: c.hex }} />
                      ))}
                    </span>
                  )}
                  <input ref={colourRef} type="color" className="sr-only"
                    onChange={e => { const c = e.target.value.toLowerCase(); setQ(v => (v.palette.includes(c) || v.palette.length >= 6 ? v : { ...v, palette: [...v.palette, c] })) }} />
                </div>
              </section>

              <section>
                <label htmlFor="refine-font" className={CARD.label}>Font</label>
                <input id="refine-font" value={q.font} maxLength={40} placeholder={fonts.length ? `${fonts.slice(0, 2).join(', ')}…` : 'Inter, Instrument Serif…'}
                  list={fonts.length ? 'refine-fonts' : undefined} autoComplete="off"
                  onChange={e => setQ(v => ({ ...v, font: e.target.value }))}
                  className={INPUT + ' mt-2'} />
                {/* The typefaces sites in the library actually use, so nobody guesses. */}
                {fonts.length > 0 && <datalist id="refine-fonts">{fonts.map(f => <option key={f} value={f} />)}</datalist>}
              </section>

              <section>
                <p className={CARD.label}>Readable text</p>
                <div role="radiogroup" aria-label="Readable text" className="mt-2 flex gap-1.5">
                  {(['', 'AA', 'AAA'] as const).map(r => (
                    <button key={r || 'any'} role="radio" aria-checked={q.readable === r} onClick={() => setQ(v => ({ ...v, readable: r }))}
                      className={BTN.chip(q.readable === r)}>
                      {r || 'Any'}
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <div className={CARD.foot}>
              <button onClick={() => setQ({ palette: [], font: '', readable: '' })} className={CARD.footBtn}>Reset</button>
              {/* With filters already on and the card emptied, the action clears them. */}
              {!refineActive(q) && refineActive(value) ? (
                <button onClick={() => { onApply({ palette: [], font: '', readable: '' }); setOpen(false) }} className={CARD.footBtn + ' ml-auto text-ink font-[600]'}>
                  Clear filters
                </button>
              ) : (
                <button disabled={!refineActive(q)} onClick={() => { onApply(q); setOpen(false) }} className={CARD.footBtn + ' ml-auto text-ink font-[600] disabled:opacity-40'}>
                  Show sites <span className={CARD.kbd}>↵</span>
                </button>
              )}
              <span aria-hidden className="w-px h-4 bg-edge" />
              <button onClick={() => setOpen(false)} className={CARD.footBtn}>Close <span className={CARD.kbd}>esc</span></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
