'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

/* No widows, anywhere (DESIGN.md › Typography). app/globals.css sets
   `text-wrap: pretty`, which Chrome and Safari use to avoid most one-word last
   lines, but it is a heuristic: it still splits a hyphenated last word
   ("E-" / "commerce") and Firefox ignores it entirely. So in every browser this
   joins each block's last two words with a no-break space and makes hyphens in
   the last word non-breaking. When the last word is its own link ("Terms ·
   Refunds · Privacy"), the space before it, in the previous text node, is the
   one that gets joined.

   It edits a block's text only after React has hydrated that block
   (hydrated() below), so the server markup and React's
   tree still agree, and every edit is idempotent. A pair is
   joined only when it fits on one line of its block with room to spare:
   gluing two long words on a 360px screen would trade a widow for an
   overflow. */
const BLOCKS = 'p, li, dd, dt, figcaption, blockquote, h1, h2, h3, h4, h5, h6'
const NBSP = ' '
const NB_HYPHEN = '‑'

/** Every text node in the block, in order, whitespace-only ones included. */
function textNodes(el: Element): Text[] {
  const out: Text[] = []
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text)
  return out
}

const unbreakable = (word: string) => word.replace(/-/g, NB_HYPHEN)

function set(node: Text, value: string) {
  if (node.data !== value) node.data = value
}

/** Whether `chars` characters fit on one line of this block, with room to spare. */
function fits(el: Element, chars: number): boolean {
  const size = parseFloat(getComputedStyle(el).fontSize) || 16
  return chars * size * 0.6 <= el.clientWidth * 0.85
}

/** React tags each element as it hydrates it, and an element is tagged only
 *  after everything inside it is. Editing untagged text would make React see
 *  a mismatch, so those blocks wait for a later pass. */
function hydrated(el: Element): boolean {
  for (const k in el) if (k.startsWith('__reactFiber$')) return true
  return false
}

/** Glue one block. Returns false when it has to wait for hydration. */
function glueBlock(el: Element): boolean {
  if (!hydrated(el)) return false
  if ((el.textContent ?? '').trim().split(/\s+/).length < 4) return true
  const nodes = textNodes(el)
  let i = nodes.length - 1
  while (i >= 0 && !nodes[i].data.trim()) i--
  const last = nodes[i]
  if (!last) return true

  // Both words in one text node: "had been filed under E-commerce".
  const m = /(\S+)[ \t]+(\S+)(\s*)$/.exec(last.data)
  if (m) {
    if (!fits(el, m[1].length + m[2].length + 1)) return true
    set(last, last.data.slice(0, m.index) + m[1] + NBSP + unbreakable(m[2]) + m[3])
    return true
  }

  // The last word stands alone in its node (a link, a <strong>): join it to
  // what comes before, across node boundaries. Short separators (" · ") are
  // joined on both sides, so the last line keeps the word before them too:
  // "Refunds · Privacy".
  const word = last.data.trim()
  set(last, last.data.replace(word, unbreakable(word)).replace(/^[ \t]+/, NBSP))
  let chars = word.length
  for (let j = i - 1; j >= 0; j--) {
    const node = nodes[j]
    const text = node.data.trim()
    if (!text) { set(node, node.data.replace(/[ \t]+/g, NBSP)); continue }
    if (text.length <= 2) {
      chars += text.length + 2
      if (!fits(el, chars)) return true
      set(node, node.data.replace(/[ \t]+/g, NBSP))
      continue
    }
    // A word: join its end to what follows, then stop.
    const w = /(\S+)\s*$/.exec(node.data)
    if (w && fits(el, chars + w[1].length + 1)) set(node, node.data.replace(/[ \t]+$/, NBSP))
    return true
  }
  return true
}

/** Glue every block under root; blocks React has not hydrated yet go into `waiting`. */
function glue(root: ParentNode, waiting: Set<Element>) {
  const blocks = root instanceof Element && root.matches(BLOCKS) ? [root, ...root.querySelectorAll(BLOCKS)] : [...root.querySelectorAll(BLOCKS)]
  for (const el of blocks) if (!glueBlock(el)) waiting.add(el)
}

export function NoWidows() {
  const pathname = usePathname()
  useEffect(() => {
    // Blocks React has not hydrated yet wait in a set and are retried with a
    // growing gap (0.25s, 0.5s, 1s, then every 2s) for up to a minute.
    const waiting = new Set<Element>()
    let timer: ReturnType<typeof setTimeout> | undefined
    let gap = 250
    const started = Date.now()
    const retry = () => {
      timer = undefined
      for (const el of waiting) if (!el.isConnected || glueBlock(el)) waiting.delete(el)
      if (waiting.size && Date.now() - started < 60_000) {
        gap = Math.min(gap * 2, 2000)
        timer = setTimeout(retry, gap)
      }
    }
    glue(document.body, waiting)
    if (waiting.size) timer = setTimeout(retry, gap)
    // Client navigations, late content and React text updates arrive after this.
    const mo = new MutationObserver(records => {
      for (const r of records) {
        const target = r.type === 'characterData' ? r.target.parentElement : r.target instanceof Element ? r.target : null
        const block = target?.closest(BLOCKS)
        if (block && !glueBlock(block)) waiting.add(block)
        for (const n of r.addedNodes) if (n instanceof Element) glue(n, waiting)
      }
      if (waiting.size && !timer) timer = setTimeout(retry, gap)
    })
    mo.observe(document.body, { childList: true, subtree: true, characterData: true })
    return () => { if (timer) clearTimeout(timer); mo.disconnect() }
  }, [pathname])
  return null
}
