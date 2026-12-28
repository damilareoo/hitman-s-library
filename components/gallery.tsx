'use client'

import React, { useState, useEffect, useRef, useCallback, useMemo, Fragment, startTransition } from 'react'
import { useTheme } from 'next-themes'
import { Sun, Moon, SpeakerHigh, SpeakerSlash, MagnifyingGlass, X, ArrowRight, Plus, DotsThree, BookmarkSimple } from '@phosphor-icons/react'
import dynamic from 'next/dynamic'
import { DesignCard, type Design } from '@/components/design-card'
import { ViewSwitcher, type LibraryView } from '@/components/view-switcher'
import { SortMenu } from '@/components/sort-menu'
import { IndexView } from '@/components/index-view'
import { SIMILAR_ENABLED } from '@/lib/drift'
import { UNSORTED, displayKind } from '@/lib/categories'
import { TasteSignup } from '@/components/taste-signup'
import { ProNudge } from '@/components/pro-nudge'
import { fontName } from '@/lib/font-name'
import { NUDGE_EVENT, nudgeState, snooze, takeNudge, type NudgeKind } from '@/lib/nudge'
import { useCollections, deleteCollection } from '@/lib/collections'
import { FAVORITES_EVENT } from '@/lib/account-client'
import { AccountButton } from '@/components/account-button'
import { SavedMenu, OPEN_SAVED_EVENT } from '@/components/saved-menu'
import { EnvelopeSimple } from '@phosphor-icons/react'
import type { PanelTab } from '@/components/panel-tabs'
import { HISTORY_TAB_ENABLED } from '@/components/panel-tabs'
import { Spinner } from '@/components/ui/spinner'
import { motion, AnimatePresence } from 'motion/react'
import { useSoundsContext } from '@/contexts/sounds-context'
import { BrowsePanel } from '@/components/browse-panel'
import { Brand } from '@/components/brand'
import { SiteLinks } from '@/components/site-links'
import { ProWord } from '@/components/pro-word'
import { siteSlug, isSiteId } from '@/lib/site-slug'
import { isSystemFont } from '@/lib/trends/compute'
import { EASE, DUR, MENU } from '@/lib/motion'
import Link from 'next/link'
import { useIsBelowMd, useIsNarrow, useIsPhone } from '@/lib/use-is-narrow'
import { useUrlParams } from '@/lib/use-url-params'
import type { SiteDetailPanel as PanelComponent } from '@/components/site-detail-panel'
import { closeToCard, isMorphing, openFromCard } from '@/lib/site-transition'
import { Refine } from '@/components/refine'
import { CARD, BTN, INPUT } from '@/components/member-card'
import { refineFromParams, refineToParams, refineApiQuery, refineActive, type RefineQuery } from '@/lib/search/refine-params'
import { openSignIn, useAccount, noteTry } from '@/lib/account-client'
import { openProOffer, lockSeen, tryUsed } from '@/lib/pro-offer'
import { JoinWall, visitStart, wallLifted, type ShelfSite } from '@/components/join-wall'
import { openedSites, returning } from '@/lib/nudge'
import { prefetchDetail } from '@/lib/detail-cache'
import { warmUnderlay } from '@/lib/preview-image'
import { track } from '@/lib/analytics'

const gridVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.03 } },
}

type SortBy = 'recent' | 'oldest' | 'name' | 'quality'

const LIMIT = 32

const SORT_OPTIONS: { value: SortBy; label: string; slug: string }[] = [
  { value: 'recent', label: 'New', slug: 'new' },
  { value: 'oldest', label: 'Old', slug: 'old' },
  { value: 'name', label: 'A–Z', slug: 'az' },
]

const SLUG_TO_SORT = new Map(SORT_OPTIONS.map(o => [o.slug, o.value]))
const SORT_TO_SLUG = new Map(SORT_OPTIONS.map(o => [o.value, o.slug]))

/**
 * The panel carries the preview, the palette math and every tab. None of it is
 * part of the first paint, so it waits for the first card to be opened instead
 * of riding along in the gallery bundle.
 */
let LoadedPanel: typeof PanelComponent | null = null
const loadPanel = () => import('@/components/site-detail-panel').then(m => (LoadedPanel = m.SiteDetailPanel))
const LazyPanel = dynamic(loadPanel, {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 items-center justify-center">
      <Spinner />
    </div>
  ),
})
/**
 * Once the chunk is in, the panel renders directly rather than through
 * dynamic()'s Suspense boundary: React holds a resolved boundary back for up
 * to 300ms, which left the panel empty on the frame the grid → site view
 * transition captures (and a spinner-blink on every open).
 */
function SiteDetailPanel(props: React.ComponentProps<typeof PanelComponent>) {
  // Latched per mount: swapping from the lazy wrapper to the direct one under
  // an open panel would remount it (and reload its live preview).
  const [Panel] = useState(() => LoadedPanel)
  return Panel ? <Panel {...props} /> : <LazyPanel {...props} />
}

interface Pagination {
  total: number
  hasMore: boolean
  offset: number
}

interface GalleryProps {
  initialDesigns: Design[]
  initialPagination: Pagination
  initialCategories: { name: string; count: number }[]
  initialSimilar: { site: Design | null; neighbors: Design[] } | null
  initialParams: Record<string, string | string[] | undefined>
  /** The site in ?site=, resolved on the server (it may arrive as a name or an old id). */
  initialSite?: { id: string; slug: string; title: string } | null
  /** The ?color= the server already ranked this first paint around. */
  initialColor?: string | null
}

// Local regex rather than lib/color-distance's — that import would drag
// culori into the gallery bundle, and the ranking is loaded on demand.
const COLOR_FILTER_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

// The header's icon buttons: BTN.iconHeader (32px drawn, 44px hit area).
const ICON_BUTTON = BTN.iconHeader

function SkeletonCard() {
  return (
    <div className="flex flex-col border border-edge rounded-[12px] overflow-hidden animate-pulse">
      <div className="aspect-[16/10] bg-muted" />
      <div className="px-3.5 pt-2.5 pb-3 flex flex-col gap-2 border-t border-edge-faint">
        <div className="space-y-1.5">
          <div className="h-[13px] bg-muted rounded-[5px] w-3/4" />
          <div className="h-[11px] bg-muted rounded-[5px] w-1/2" />
        </div>
        <div className="flex gap-[3px]">
          {[0, 1, 2, 3].map(i => <div key={i} className="w-4 h-4 rounded-full bg-muted" />)}
        </div>
      </div>
    </div>
  )
}

const SHEET_VARIANTS = {
  exit: () => isMorphing()
    ? { opacity: 0, transition: { duration: 0 } }
    : { opacity: 0, transform: 'translateX(24px)', transition: { duration: 0.16, ease: EASE } },
}

export function Gallery({ initialDesigns, initialPagination, initialCategories, initialSimilar, initialParams, initialColor, initialSite }: GalleryProps) {
  // The URL is the source of truth for every filter, so views are shareable
  // and the back button steps through them. It is written through the history
  // API, not the router: this page is force-dynamic, so a router.push would
  // re-run every gallery query server-side before React even moves.
  const { params: searchParams, push: pushParams, replace: replaceParams } = useUrlParams(initialParams)

  const kinds = useMemo(() => searchParams.getAll('category'), [searchParams])
  const tags = useMemo(() => searchParams.getAll('tag'), [searchParams])
  const search = searchParams.get('q') ?? ''
  const sortBy = SLUG_TO_SORT.get(searchParams.get('sort') ?? '') ?? 'recent'
  // ?site= carries the site's name (plastic.audio); older links carry its id.
  // Names map back to ids through what this page has seen: the server's
  // resolution of the first URL, and every site opened since.
  const slugIds = useRef(new Map<string, string>(initialSite ? [[initialSite.slug, initialSite.id]] : []))
  const siteParam = searchParams.get('site')
  const selectedId = !siteParam ? null
    : isSiteId(siteParam) ? siteParam
    : slugIds.current.get(siteParam.toLowerCase())
      ?? initialDesigns.find(d => siteSlug(d.url) === siteParam.toLowerCase())?.id
      ?? null
  // Deep-link tab (A1): ?site=415&tab=colors restores the exact tab.
  const rawTab = searchParams.get('tab')
  const panelTab: PanelTab = (
    rawTab === 'mobile' || rawTab === 'colors' || rawTab === 'type' ||
    (rawTab === 'history' && HISTORY_TAB_ENABLED) || rawTab === 'preview'
  ) ? rawTab : 'preview'
  // Similar mode (Phase 2): the main pane shows one site's neighbors with
  // the site pinned first, instead of the filter grid. Lives in the URL so
  // any neighbor view is shareable and the back button steps out of it.
  const similarTo = searchParams.get('similarTo')
  const similarToId = SIMILAR_ENABLED && similarTo && Number.isFinite(Number(similarTo)) ? similarTo : null
  // The overview is a view, not a filter: it keeps its own URL so it can be
  // shared and stepped out of with the back button.
  const view: LibraryView = searchParams.get('view') === 'index' ? 'index' : 'grid'
  // A color view owns the grid the way similar and collection modes do:
  // everything is ranked by palette proximity, nothing else filters.
  const rawColor = searchParams.get('color') ?? ''
  const colorFilter = COLOR_FILTER_RE.test(rawColor) ? rawColor.toLowerCase() : null
  // The color trail (?trail=e90865,dce700): the journey of swatches that led
  // to the current color view, oldest first. Every hop pushes a history
  // entry, so the back button steps the journey one swatch at a time, and
  // tapping a chip rewinds to it.
  const TRAIL_MAX = 5
  const trailFilter = useMemo(() => {
    if (!colorFilter) return []
    return (searchParams.get('trail') ?? '')
      .split(',').map(s => s.trim().replace(/^#/, '')).filter(s => s)
      .filter(s => COLOR_FILTER_RE.test('#' + s))
      .slice(0, TRAIL_MAX)
      .map(s => '#' + s.toLowerCase())
  }, [searchParams, colorFilter])

  const [similarTitle, setSimilarTitle] = useState<string | null>(
    initialSimilar && similarToId && initialSimilar.site ? initialSimilar.site.title : null,
  )
  const [similarLoading, setSimilarLoading] = useState(false)

  const [designs, setDesigns] = useState<Design[]>(initialDesigns)
  // The header's Pro word takes the first page's colours once, so it doesn't
  // shift as filters change.
  /** The name to put in ?site= for this id (its id until we know its address). */
  const siteParamFor = useCallback((id: string, url?: string) => {
    const u = url ?? designs.find(d => d.id === id)?.url
    const slug = u ? siteSlug(u) : ''
    if (!slug) return id
    slugIds.current.set(slug, id)
    return slug
  }, [designs])
  // An old numeric link becomes the site's name as soon as we know its address.
  useEffect(() => {
    if (!siteParam || !isSiteId(siteParam)) return
    const known = designs.find(d => d.id === siteParam)?.url
    const slug = known ? siteSlug(known) : initialSite?.id === siteParam ? initialSite.slug : ''
    if (!slug) return
    slugIds.current.set(slug, siteParam)
    replaceParams(p => p.set('site', slug))
  }, [siteParam, designs, initialSite, replaceParams])

  // The tab says which site is open.
  const baseTitle = useRef<string | null>(null)
  useEffect(() => {
    if (baseTitle.current === null) baseTitle.current = initialSite && document.title.includes(initialSite.title) ? "Hitman's Library" : document.title
    const name = selectedId
      ? designs.find(d => d.id === selectedId)?.title ?? (initialSite?.id === selectedId ? initialSite.title : null)
      : null
    document.title = name ? `${name} · Hitman's Library` : baseTitle.current
  }, [selectedId, designs, initialSite])

  // The digest card's teaser strip: the three newest sites, known from the
  // first render, their thumbnails warmed while the page is idle so the card
  // opens complete.
  const [digestTeasers] = useState(() => initialDesigns.slice(0, 3).map(d => ({ id: d.id, title: d.title, thumbnail: d.thumbnail_url ?? null })))
  useEffect(() => {
    // The six newest also open ⌘K's Recently added list.
    const warm = () => initialDesigns.slice(0, 6).forEach(d => { if (d.thumbnail_url) { const i = new Image(); i.decoding = 'async'; i.src = d.thumbnail_url } })
    if ('requestIdleCallback' in window) { const id = window.requestIdleCallback(warm, { timeout: 4000 }); return () => window.cancelIdleCallback(id) }
    const t = setTimeout(warm, 2500); return () => clearTimeout(t)
  }, [initialDesigns])
  // Typefaces the loaded sites use, most common first, for Refine's font
  // suggestions (system fallbacks are not choices anyone makes).
  const refineFonts = useMemo(() => {
    const n = new Map<string, number>()
    for (const d of designs) for (const raw of d.typography ?? []) { if (!raw || isSystemFont(raw)) continue; const f = fontName(raw); n.set(f, (n.get(f) ?? 0) + 1) }
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f).slice(0, 40)
  }, [designs])
  const [headerColors] = useState(() => initialDesigns.slice(0, 40).flatMap(d => d.colors ?? []))
  const [pagination, setPagination] = useState<Pagination>(initialPagination)
  const [categories, setCategories] = useState(initialCategories)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [isRefetching, setIsRefetching] = useState(false)
  const [searchInput, setSearchInput] = useState(search)
  const [browseOpen, setBrowseOpen] = useState(false)
  const [digestOpen, setDigestOpen] = useState(false)
  const [proNudgeOpen, setProNudgeOpen] = useState(false)
  // The digest popover opened by a nudge (components/nudge.tsx), not a click.
  const digestByNudge = useRef(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const digestRef = useRef<HTMLDivElement>(null)
  const moreRef = useRef<HTMLDivElement>(null)

  // ?browse=1 (the 404 page's Search) lands with the browse layer open, then
  // drops the flag so a reload or the back button doesn't reopen it.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('browse')) return
    setBrowseOpen(true)
    url.searchParams.delete('browse')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }, [])

  // Nudges open the cards that already live in the header.
  useEffect(() => {
    const open = (kind: NudgeKind | null) => {
      if (kind === 'email') { digestByNudge.current = true; setDigestOpen(true) }
      if (kind === 'pro') setProNudgeOpen(true)
    }
    const onNudge = () => open(takeNudge())
    open(takeNudge())
    window.addEventListener(NUDGE_EVENT, onNudge)
    return () => window.removeEventListener(NUDGE_EVENT, onNudge)
  }, [])

  // A nudged digest closed without a signup: ask again in two weeks.
  useEffect(() => {
    if (digestOpen || !digestByNudge.current) return
    digestByNudge.current = false
    if (!nudgeState().emailDone) { snooze('email'); track('nudge_dismissed', { surface: 'email' }) }
  }, [digestOpen])

  // A closed Pro card stays away for the rest of the visit (lib/nudge.ts).
  const closeProNudge = useCallback((how: 'dismissed' | 'clicked') => {
    track(`nudge_${how}`, { surface: 'pro' })
    setProNudgeOpen(false)
  }, [])

  // Dismiss the digest popover on outside click or Escape. One effect for
  // both, torn down with the popover.
  useEffect(() => {
    if (!digestOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setDigestOpen(false)
    }
    function onPointer(e: PointerEvent) {
      if (digestRef.current && !digestRef.current.contains(e.target as Node)) setDigestOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [digestOpen])

  // Same dismissal contract for the phone's folded actions.
  useEffect(() => {
    if (!moreOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    function onPointer(e: PointerEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [moreOpen])
  // Hearts feed the digest signup only: ids persist in localStorage and the
  // taste vector is recomputed server-side on every subscribe. No view, no
  // route — the Mobbin-style Save without the collection machinery.
  // Read after mount, never during render: the server renders without them,
  // and hydration keeps the server's empty hearts unless state changes.
  const [favorites, setFavorites] = useState<number[]>([])
  const [favoritesRead, setFavoritesRead] = useState(false)
  const toggleFavorite = useCallback((id: string) => {
    setFavorites(prev => {
      const n = Number(id)
      const next = prev.includes(n) ? prev.filter(f => f !== n) : [...prev, n]
      try {
        window.localStorage.setItem('hl:favorites', JSON.stringify(next))
      } catch { /* storage unavailable */ }
      queueMicrotask(() => window.dispatchEvent(new CustomEvent(FAVORITES_EVENT)))
      return next
    })
  }, [])
  // Hearts load once mounted, and again when a sign-in merges the account's in.
  useEffect(() => {
    const reload = () => {
      try {
        const parsed: unknown = JSON.parse(window.localStorage.getItem('hl:favorites') ?? '[]')
        if (Array.isArray(parsed)) setFavorites(parsed.map(Number).filter(Number.isFinite))
      } catch { /* storage unavailable */ }
      setFavoritesRead(true)
    }
    reload()
    window.addEventListener(FAVORITES_EVENT, reload)
    return () => window.removeEventListener(FAVORITES_EVENT, reload)
  }, [])


  const [minGridHeight, setMinGridHeight] = useState<number | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  // The join wall: signed-out visitors browse five screens of the grid, then
  // it fades under a Membership card (components/join-wall.tsx). `wallCap`
  // is the grid height that ends at five screens, set once the grid is taller.
  const account = useAccount()
  // `?wall` shows it to anyone, for previews.
  // First visit: soft (Keep browsing lifts it). A later visit: hard, it stays
  // until they join. `?wall=hard` previews the hard one.
  const [wallMode, setWallMode] = useState<'off' | 'on' | 'hard' | 'forced' | 'forced-hard'>('off')
  const [wallCap, setWallCap] = useState<number | null>(null)
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('wall')
    if (q !== null) return setWallMode(q === 'hard' ? 'forced-hard' : 'forced')
    // nudgeState() also records this browser's first visit.
    if (returning(nudgeState(), visitStart())) return setWallMode('hard')
    setWallMode(wallLifted() ? 'off' : 'on')
  }, [])
  const sentinelRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const isThemeTransitioning = useRef(false)
  const hasAnimated = useRef(false)
  const requestSeq = useRef(0)

  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const sounds = useSoundsContext()

  const selectedDesign = useMemo(
    () => designs.find(d => d.id === selectedId) ?? null,
    [designs, selectedId],
  )

  // A shared ?site= link may point at a site outside the loaded page. The panel
  // fetches its own detail by id, so it opens regardless; the card metadata is
  // layered on only when we happen to have it. Grid and index share the panel.
  const isPanelOpen = Boolean(selectedId) && Number.isFinite(Number(selectedId))

  // pagination.total is how many match the current filters, so it cannot label
  // the "All" row — that would read "All 13" while Finance is selected. The
  // category counts are unfiltered, so their sum is the size of the library.
  const libraryTotal = useMemo(
    () => categories.reduce((sum, c) => sum + c.count, 0),
    [categories],
  )

  useEffect(() => { hasAnimated.current = true; setMounted(true) }, [])

  // The panel chunk is the one part of opening a site that has to download.
  // Fetch it while the page is idle so the first open mounts instantly. The
  // import is the same one dynamic() above loads on demand, and once it lands
  // the panel renders without a Suspense boundary (see SiteDetailPanel).
  useEffect(() => {
    const warm = () => { loadPanel().catch(() => {}) }
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warm, { timeout: 2500 })
      return () => window.cancelIdleCallback(id)
    }
    const t = setTimeout(warm, 1200)
    return () => clearTimeout(t)
  }, [])

  /** Rewrites the query string; every filter interaction goes through here. */
  const updateParams = useCallback(
    (mutate: (p: URLSearchParams) => void, opts: { replace?: boolean } = {}) => {
      if (opts.replace) replaceParams(mutate)
      else pushParams(mutate)
    },
    [pushParams, replaceParams],
  )

  // Keep the input in step when the URL changes from outside (back/forward).
  useEffect(() => { setSearchInput(search) }, [search])

  // Debounce typing into the URL rather than firing a request per keystroke.
  useEffect(() => {
    if (searchInput === search) return
    const t = setTimeout(() => {
      updateParams(p => {
        // Typing a query is a request for results, so it leaves the overview.
        p.delete('view')
        if (searchInput) p.set('q', searchInput)
        else p.delete('q')
        p.delete('site')
        p.delete('color')
        p.delete('trail')
      }, { replace: true })
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput, search, updateParams])

  const buildQuery = useCallback((offset: number) => {
    const params = new URLSearchParams()
    kinds.forEach(k => params.append('kind', k))
    tags.forEach(t => params.append('tag', t))
    if (search) params.append('search', search)
    params.append('sortBy', sortBy)
    params.append('limit', String(LIMIT))
    params.append('offset', String(offset))
    return params
  }, [kinds, tags, search, sortBy])

  const loadDesigns = useCallback(async (offset: number, append: boolean) => {
    const seq = ++requestSeq.current
    try {
      const data = await fetch('/api/design/filter-advanced?' + buildQuery(offset)).then(r => r.json())
      // A slower earlier request must not overwrite a newer one.
      if (seq !== requestSeq.current) return
      const incoming: Design[] = data.designs || []
      const apply = () => {
        setDesigns(prev => (append ? [...prev, ...incoming] : incoming))
        setPagination({
          total: data.pagination?.total ?? incoming.length,
          hasMore: data.pagination?.hasMore ?? false,
          offset: data.pagination?.offset ?? offset,
        })
      }
      // The next page lands while you are scrolling. As a transition React
      // renders its cards in slices between frames instead of one long task,
      // so nothing you are touching waits on cards you have not reached yet.
      if (append) startTransition(apply)
      else apply()
    } catch {
      // A failed refetch changes nothing: wiping thirty-two rendered cards
      // on a network hiccup is how "All sites 0" happened. The stale grid
      // and its count stand until a request succeeds.
    }
  }, [buildQuery])

  // Refetch when filters change. The first render already has server data,
  // so this skips until something actually moves.
  const filterKey = `${kinds.join(',')}|${tags.join(',')}|${search}|${sortBy}`
  const lastFilterKey = useRef(filterKey)
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return
    lastFilterKey.current = filterKey
    // Similar and collection modes own the grid; filter edits apply when
    // they are cleared.
    if (similarToId || collectionName || refineKey) return

    // Navigation is scroll:false so opening a site doesn't jump the page, but a
    // new filter is a new result set — staying halfway down it reads as though
    // nothing changed.
    if (window.scrollY > 0) {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
    }

    // Pin the current height so the outgoing and incoming sets can crossfade
    // without the page collapsing and rebounding underneath them.
    const height = gridRef.current?.offsetHeight ?? 0
    if (height > 0) setMinGridHeight(height)

    setIsRefetching(true)
    loadDesigns(0, false).finally(() => {
      setIsRefetching(false)
      // Release after the new cards have painted.
      requestAnimationFrame(() => requestAnimationFrame(() => setMinGridHeight(null)))
    })
  }, [filterKey, loadDesigns])

  // Similar mode fetch (Phase 2). The first paint is server-rendered;
  // this takes over on navigation — back/forward and the panel's Similar
  // action. Leaving similar mode restores the filter grid.
  const similarSeq = useRef(0)
  const showingSimilar = useRef<boolean>(Boolean(initialSimilar && similarToId))
  const lastSimilarTo = useRef<string | null>(similarToId)
  useEffect(() => {
    if (lastSimilarTo.current === similarToId) return
    lastSimilarTo.current = similarToId
    if (!similarToId) {
      if (!showingSimilar.current) return
      showingSimilar.current = false
      setSimilarTitle(null)
      // A color view owns the grid; leaving similar for it must not fetch the
      // plain page over the top of the ranking about to land.
      if (colorRef.current) return
      setIsRefetching(true)
      loadDesigns(0, false).finally(() => setIsRefetching(false))
      return
    }
    showingSimilar.current = true
    setSimilarLoading(true)
    const seq = ++similarSeq.current
    fetch(`/api/design/${similarToId}/similar?k=24`).then(r => r.json()).then(raw => {
      if (seq !== similarSeq.current) return
      const site = raw.site
      const neighbors: Design[] = raw.neighbors || []
      if (!site) { setDesigns([]); setSimilarTitle(null); return }
      setSimilarTitle(site.title || site.url)
      setDesigns([site, ...neighbors])
      setPagination({ total: neighbors.length + 1, hasMore: false, offset: 0 })
    }).catch(() => {
      if (seq === similarSeq.current) { setDesigns([]); setSimilarTitle(null) }
    }).finally(() => {
      if (seq === similarSeq.current) setSimilarLoading(false)
    })
  }, [similarToId, loadDesigns])

  // Color view (?color=#hex): every palette in the library is ranked by how
  // close it sits to the target in OKLCH. The first paint ships server-ranked
  // (initialColor); back/forward between color views ranks client-side over a
  // full-library fetch. Ranked by proximity, so paging and sorting step aside.
  const colorRef = useRef<string | null>(colorFilter)
  colorRef.current = colorFilter
  const showingColor = useRef(Boolean(initialColor))
  const colorSeq = useRef(0)
  const lastColor = useRef<string | null>(initialColor ?? null)

  const fetchAllDesigns = useCallback(async (): Promise<Design[]> => {
    const seen = new Map<string, Design>()
    let offset = 0
    for (let page = 0; page < 4; page++) {
      const params = new URLSearchParams()
      params.append('sortBy', 'recent')
      params.append('limit', '100')
      params.append('offset', String(offset))
      const data = await fetch('/api/design/filter-advanced?' + params).then(r => r.json())
      const batch: Design[] = data.designs || []
      for (const d of batch) seen.set(d.id, d)
      if (!batch.length || !data.pagination?.hasMore) break
      offset += batch.length
    }
    return [...seen.values()]
  }, [])

  useEffect(() => {
    if (lastColor.current === colorFilter) return
    lastColor.current = colorFilter
    if (!colorFilter) {
      if (!showingColor.current) return
      showingColor.current = false
      setIsRefetching(true)
      loadDesigns(0, false).finally(() => setIsRefetching(false))
      return
    }
    showingColor.current = true
    const seq = ++colorSeq.current
    setIsRefetching(true)
    if (window.scrollY > 0) {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
    }
    const height = gridRef.current?.offsetHeight ?? 0
    if (height > 0) setMinGridHeight(height)
    ;(async () => {
      try {
        // Culori rides in here so the main bundle never pays for it.
        const { rankDesignsByColor, COLOR_RADIUS, COLOR_CAP } = await import('@/lib/color-distance')
        const all = await fetchAllDesigns()
        if (seq !== colorSeq.current) return
        const ranked = rankDesignsByColor(all, colorFilter, COLOR_RADIUS, COLOR_CAP)
        setDesigns(ranked)
        setPagination({ total: ranked.length, hasMore: false, offset: 0 })
      } catch {
        if (seq !== colorSeq.current) return
        setDesigns([])
        setPagination({ total: 0, hasMore: false, offset: 0 })
      } finally {
        if (seq === colorSeq.current) setIsRefetching(false)
        requestAnimationFrame(() => requestAnimationFrame(() => setMinGridHeight(null)))
      }
    })()
  }, [colorFilter, loadDesigns, fetchAllDesigns])

  // Collection view (?collection=name): ids resolve client-side from the
  // named set, rows come from the same ids filter as favorites did. An empty
  // or foreign set renders the honest empty state, never someone else's grid.
  // ?saved=hearts shows your hearts the same way, newest first.
  const rawCollection = searchParams.get('collection')
  const heartsView = !rawCollection && searchParams.get('saved') === 'hearts'
  const collectionName = rawCollection ?? (heartsView ? 'Hearts' : null)
  const [collections] = useCollections()
  const collectionIds = heartsView ? [...favorites].reverse() : collectionName ? (collections[collectionName] ?? []) : []
  const [collectionTitle, setCollectionTitle] = useState<string | null>(null)
  const showingCollection = useRef(false)
  const collectionSeq = useRef(0)
  const lastCollection = useRef<string | null>(null)
  useEffect(() => {
    // Hearts come from this device after mount; wait for them rather than
    // flashing the empty state.
    if (heartsView && !favoritesRead) return
    const key = collectionName ? `${collectionName}:${collectionIds.join(',')}` : null
    if (lastCollection.current === key) return
    lastCollection.current = key
    if (!collectionName) {
      if (!showingCollection.current) return
      showingCollection.current = false
      setCollectionTitle(null)
      if (colorRef.current) return
      setIsRefetching(true)
      loadDesigns(0, false).finally(() => setIsRefetching(false))
      return
    }
    showingCollection.current = true
    setCollectionTitle(collectionName)
    if (collectionIds.length === 0) {
      setDesigns([])
      setPagination({ total: 0, hasMore: false, offset: 0 })
      return
    }
    setIsRefetching(true)
    const seq = ++collectionSeq.current
    fetch(`/api/design/filter-advanced?ids=${collectionIds.join(',')}&limit=200`).then(r => r.json()).then(data => {
      if (seq !== collectionSeq.current) return
      setDesigns(data.designs || [])
      setPagination({ total: data.pagination?.total ?? 0, hasMore: false, offset: 0 })
    }).catch(() => {
      if (seq === collectionSeq.current) setDesigns([])
    }).finally(() => {
      if (seq === collectionSeq.current) setIsRefetching(false)
    })
  }, [collectionName, collectionIds.join(','), loadDesigns, heartsView, favoritesRead])

  // Refine (Pro search): the server ranks the library and decides who may
  // search; the grid loads the ranked ids through the cached path, in order.
  const refine = useMemo(() => refineFromParams(searchParams), [searchParams])
  const refineKey = refineActive(refine) ? refineApiQuery(refine) : null
  const [refineNote, setRefineNote] = useState<null | 'signed-out' | 'pro' | 'failed' | 'trial'>(null)
  // How many sites a locked search matched: the offer says so.
  const [refineFound, setRefineFound] = useState(0)
  const refineAnchor = useRef<HTMLSpanElement>(null)
  const lastRefine = useRef<string | null>(null)
  const refineSeq = useRef(0)
  // Who is asking changes the answer (signed out, the free try, Pro), so a
  // sign-in or an upgrade runs the same search again.
  const refineRun = refineKey && account.status !== 'loading' ? `${refineKey}|${account.status}|${account.pro ? 1 : 0}` : refineKey ? lastRefine.current : null
  const offerRefine = useCallback((found: number) => openProOffer({
    surface: 'refine',
    title: found ? `Refine found ${found} ${found === 1 ? 'site' : 'sites'} for this search.` : 'Refine searches the whole library.',
    // The span is display: contents, so the card hangs from the Refine button inside it.
    anchor: refineAnchor.current?.firstElementChild ?? null,
  }), [])
  useEffect(() => {
    if (lastRefine.current === refineRun) return
    const was = lastRefine.current
    lastRefine.current = refineRun
    if (!refineRun) {
      setRefineNote(null)
      if (was && !collectionName && !colorRef.current) { setIsRefetching(true); loadDesigns(0, false).finally(() => setIsRefetching(false)) }
      return
    }
    const seq = ++refineSeq.current
    setIsRefetching(true); setRefineNote(null)
    const empty = () => { setDesigns([]); setPagination({ total: 0, hasMore: false, offset: 0 }) }
    ;(async () => {
      try {
        const r = await fetch('/api/search/pro?' + refineKey, { credentials: 'same-origin' })
        if (seq !== refineSeq.current) return
        if (r.status === 401) { setRefineNote('signed-out'); lockSeen('refine', false); empty(); return }
        if (r.status === 402) {
          const { total = 0 } = await r.json().catch(() => ({})) as { total?: number }
          if (seq !== refineSeq.current) return
          setRefineFound(total); setRefineNote('pro'); lockSeen('refine', true); empty()
          offerRefine(total)
          return
        }
        if (!r.ok) throw new Error(String(r.status))
        const { ids, trial } = await r.json() as { ids: number[]; trial?: boolean }
        if (trial) { setRefineNote('trial'); noteTry('refine', refineKey ?? ''); tryUsed('refine') }
        if (!ids.length) { empty(); return }
        const data = await fetch(`/api/design/filter-advanced?ids=${ids.join(',')}&limit=200`).then(res => res.json())
        if (seq !== refineSeq.current) return
        const rank = new Map(ids.map((id, i) => [String(id), i]))
        const list: Design[] = [...(data.designs || [])].sort((a: Design, b: Design) => (rank.get(String(a.id)) ?? 0) - (rank.get(String(b.id)) ?? 0))
        setDesigns(list)
        setPagination({ total: list.length, hasMore: false, offset: 0 })
        track('pro_search_used', { facets: [refine.palette.length && 'palette', refine.font && 'font', refine.readable && 'contrast'].filter(Boolean) })
      } catch {
        if (seq === refineSeq.current) { setRefineNote('failed'); empty() }
      } finally {
        if (seq === refineSeq.current) setIsRefetching(false)
      }
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refineRun, loadDesigns])
  const applyRefine = useCallback((q: RefineQuery) => {
    updateParams(p => { p.delete('site'); p.delete('tab'); p.delete('collection'); p.delete('saved'); refineToParams(q, p) })
  }, [updateParams])

  const wallEligible = !collectionName
    && (wallMode.startsWith('forced') || (wallMode !== 'off' && account.status === 'signed-out'))
  // Measure where five screens end; the grid or index table is clipped there
  // once it is taller. The wrapper is measured by its child, which keeps its
  // full height under the clip.
  const wallRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const wrap = wallRef.current
    const inner = wrap?.firstElementChild as HTMLElement | null
    if (!wallEligible || !wrap || !inner) { setWallCap(null); return }
    const measure = () => {
      const cap = Math.round(5 * innerHeight - (wrap.getBoundingClientRect().top + scrollY))
      setWallCap(cap > 400 && inner.offsetHeight > cap ? cap : null)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(inner)
    addEventListener('resize', measure)
    return () => { ro.disconnect(); removeEventListener('resize', measure) }
  }, [wallEligible, view])
  const wallShelf = useMemo<ShelfSite[]>(() => {
    if (wallCap == null) return []
    const byId = new Map(designs.map(d => [Number(d.id), d]))
    const mine = [...favorites, ...openedSites().slice().reverse()].map(id => byId.get(id)).filter(Boolean) as Design[]
    const pick = [...new Map([...mine, ...designs].map(d => [d.id, d])).values()].slice(0, 4)
    return pick.map(d => ({ id: String(d.id), title: d.title, thumbnail: d.thumbnail_url ?? null }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallCap != null])

  // Infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && wallCap == null && pagination.hasMore && !isLoadingMore && !isRefetching && !showingSimilar.current && !showingCollection.current && !showingColor.current) {
          setIsLoadingMore(true)
          loadDesigns(pagination.offset + LIMIT, true).finally(() => setIsLoadingMore(false))
        }
      },
      { rootMargin: '300px' },
    )
    obs.observe(sentinel)
    return () => obs.disconnect()
    // view: the sentinel moves between the grid and the index table.
  }, [pagination.hasMore, pagination.offset, isLoadingMore, isRefetching, loadDesigns, view, wallCap])

  /** Open the panel for an id we may not have a loaded card for. */
  const selectDesignById = useCallback((id: string) => {
    updateParams(p => p.set('site', siteParamFor(id)))
  }, [updateParams, siteParamFor])

  // Nothing opens itself. A cold load lands on the grid at every width and a
  // site opens on a tap or from an explicit ?site= link — selecting the first
  // card rewrote the URL on load, so a reload (or the same link on a phone)
  // kept reopening a panel nobody asked for.
  const selectDesign = useCallback((design: Design | null) => {
    updateParams(p => {
      if (design) p.set('site', siteParamFor(design.id, design.url))
      else {
        p.delete('site')
        p.delete('tab')
      }
    })
  }, [updateParams])

  // Closing hands the panel's preview back to the card it came from.
  const closePanel = useCallback(() => {
    closeToCard(selectedId, () => selectDesign(null))
  }, [selectedId, selectDesign])

  const isNarrow = useIsNarrow()
  const isBelowMd = useIsBelowMd()
  // Where the panel is a sheet over the page instead of a column. The index
  // table keeps the column down to tablet width; the card grid needs xl.
  const panelIsSheet = view === 'index' ? isBelowMd : isNarrow
  const isPhone = useIsPhone()

  // Lock the page under anything modal: the sheet below the 3-pane split and
  // the browse layer.
  useEffect(() => {
    const lock = browseOpen || (isPanelOpen && panelIsSheet)
    document.body.style.overflow = lock ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [isPanelOpen, browseOpen, panelIsSheet])

  // Escape closes the panel at any breakpoint; the focus trap only runs where
  // the sheet does, since that is where the panel is genuinely modal.
  useEffect(() => {
    if (!isPanelOpen) return

    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape') { closePanel(); return }
      if (e.key !== 'Tab') return
      const sheet = sheetRef.current
      if (!sheet || !sheet.offsetParent) return // hidden on desktop — don't trap
      const els = Array.from(sheet.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])'
      ))
      if (!els.length) return
      const first = els[0]
      const last = els[els.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus() }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isPanelOpen, closePanel])

  // ⌘K (Ctrl+K off a Mac) opens the browse layer anywhere. "/" does the same
  // unless something is being typed into — a slash in a search field is a
  // slash, not a command. Both toggle, so the same keystroke closes it.
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setBrowseOpen(v => !v)
        return
      }
      if (e.key !== '/') return
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return
      e.preventDefault()
      setBrowseOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const handleCardClick = useCallback((design: Design) => {
    sounds.playSelect()
    track('design_opened', { source_id: design.id, opening_surface: 'gallery' })
    // The card's screenshot grows into the panel's (lib/site-transition).
    if (design.id === selectedId) { selectDesign(design); return }
    openFromCard(design.id, () => selectDesign(design))
  }, [sounds, selectDesign, selectedId])

  // A swatch anywhere — card dot or panel color row — lands here. Color is a
  // mode, not an extra filter: it owns the grid and steps on every other
  // filter, the way similar and collection views do.
  // Inside a color view each click is a hop: the color left behind joins the
  // trail, and revisiting a color already on it rewinds the journey to that
  // point instead of appending. The same swatch twice is a no-op.
  const handleColorClick = useCallback((hex: string) => {
    const target = hex.toLowerCase()
    const currentRaw = searchParams.get('color') ?? ''
    const current = COLOR_FILTER_RE.test(currentRaw) ? currentRaw.toLowerCase() : null
    if (current === target) return
    sounds.playFilterClick()
    track('color_filter_applied', { color: hex })
    updateParams(p => {
      p.delete('site')
      p.delete('tab')
      p.delete('category')
      p.delete('tag')
      p.delete('q')
      p.delete('sort')
      p.delete('collection'); p.delete('saved')
      p.delete('similarTo')
      p.delete('view')
      if (!current) {
        // First hop: the journey starts here, with nothing behind it.
        p.delete('trail')
      } else {
        const trail = (p.get('trail') ?? '').split(',').map(s => s.trim().replace(/^#/, '')).filter(s => s)
        const at = trail.findIndex(t => t.toLowerCase() === target.replace(/^#/, ''))
        if (at > -1) {
          const rewind = trail.slice(0, at)
          if (rewind.length) p.set('trail', rewind.join(','))
          else p.delete('trail')
        } else {
          p.set('trail', [...trail, current.replace(/^#/, '')].slice(-TRAIL_MAX).join(','))
        }
      }
      p.set('color', hex)
    })
  }, [sounds, updateParams, searchParams])

  const handleFilterChange = useCallback((kind: string) => {
    sounds.playFilterClick()
    updateParams(p => {
      p.delete('site')
      p.delete('tab')
      p.delete('category')
      p.delete('tag')
      p.delete('q')
      p.delete('collection'); p.delete('saved')
      p.delete('similarTo')
      p.delete('color')
      p.delete('trail')
      if (kind === 'All') {
        return
      }
      p.set('category', kind)
    })
  }, [sounds, updateParams])

  const handleTagClick = useCallback((tag: string) => {
    sounds.playFilterClick()
    updateParams(p => {
      p.delete('site')
      p.delete('tab')
      p.delete('color')
      p.delete('trail')
      const current = p.getAll('tag')
      p.delete('tag')
      const next = current.includes(tag) ? current.filter(t => t !== tag) : [...current, tag]
      next.forEach(t => p.append('tag', t))
    })
  }, [sounds, updateParams])

  const setSort = useCallback((value: SortBy) => {
    updateParams(p => {
      const slug = SORT_TO_SLUG.get(value)
      if (!slug || value === 'recent') p.delete('sort')
      else p.set('sort', slug)
    }, { replace: true })
  }, [updateParams])

  const clearAll = useCallback(() => {
    updateParams(p => {
      p.delete('category')
      p.delete('tag')
      p.delete('q')
      p.delete('site')
      p.delete('tab')
      p.delete('sort')
      p.delete('collection'); p.delete('saved')
      p.delete('similarTo')
      p.delete('color')
      p.delete('trail')
    })
  }, [updateParams])

  // A jump, not a glide: the view changed under you, so there is nothing to
  // travel past. `instant` overrides the page's smooth scroll-behavior.
  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  const setView = useCallback((next: LibraryView) => {
    sounds.playFilterClick()
    updateParams(p => {
      if (next === 'index') {
        // The table is the same list as the grid, so an open site stays open.
        p.set('view', 'index')
        p.delete('similarTo')
        p.delete('color')
        p.delete('trail')
      } else {
        p.delete('view')
      }
    })
    scrollToTop()
  }, [sounds, updateParams, scrollToTop])

  // Everything in the overview lands somewhere concrete: a filter result or a
  // site, never a second overview.
  const handleIndexKind = useCallback((kind: string) => {
    sounds.playFilterClick()
    updateParams(p => {
      p.delete('view')
      p.delete('site')
      p.delete('tab')
      p.delete('category')
      p.delete('tag')
      p.delete('q')
      p.delete('collection'); p.delete('saved')
      p.delete('similarTo')
      p.delete('color')
      p.delete('trail')
      if (kind !== 'All') p.set('category', kind)
    })
  }, [sounds, updateParams])

  // A category picked in the table filters the table; it does not leave it.
  const handleTableKind = useCallback((kind: string) => {
    sounds.playFilterClick()
    updateParams(p => {
      p.delete('category')
      p.set('category', kind)
    })
    scrollToTop()
  }, [sounds, updateParams, scrollToTop])

  const handleIndexSet = useCallback((name: string) => {
    sounds.playFilterClick()
    updateParams(p => {
      p.delete('view')
      p.delete('site')
      p.delete('tab')
      p.delete('similarTo')
      p.delete('color')
      p.delete('trail')
      p.set('collection', name)
    })
  }, [sounds, updateParams])

  const handleIndexOpen = useCallback((design: Design) => {
    sounds.playSelect()
    track('design_opened', { source_id: design.id, opening_surface: 'index' })
    updateParams(p => p.set('site', siteParamFor(design.id, design.url)))
  }, [sounds, updateParams, siteParamFor])

  // The browse layer is an index of the whole library, not of the current
  // filter, so every choice leaves the filter state behind — the same
  // contract the sidebar had.
  const handleBrowseKind = useCallback((kind: string) => {
    setBrowseOpen(false)
    handleIndexKind(kind)
  }, [handleIndexKind])

  const handleBrowseSet = useCallback((name: string) => {
    setBrowseOpen(false)
    handleIndexSet(name)
  }, [handleIndexSet])

  const handleBrowseOpen = useCallback((id: string, url?: string) => {
    sounds.playSelect()
    track('design_opened', { source_id: id, opening_surface: 'browse_panel' })
    updateParams(p => {
      p.delete('view')
      p.delete('collection'); p.delete('saved')
      p.delete('similarTo')
      p.delete('color')
      p.delete('trail')
      p.set('site', siteParamFor(id, url))
    })
  }, [sounds, updateParams, siteParamFor])

  const handleBrowseRequest = useCallback((query: string) => {
    setBrowseOpen(false)
    window.location.assign(`/submit?url=${encodeURIComponent(query)}`)
  }, [])

  const hasFilters = kinds.length > 0 || tags.length > 0 || search.length > 0 || Boolean(colorFilter)
  const showSkeletons = isRefetching && designs.length === 0
  const galleryHeading = colorFilter
    ? `Near ${colorFilter}`
    : !hasFilters ? 'All sites' :
    kinds.length === 1 && tags.length === 0 && !search ? displayKind(kinds[0]) :
    search && kinds.length === 0 && tags.length === 0 ? 'Search results' :
    'Filtered sites'
  // Two column tracks, because the grid gets the whole row back whenever no
  // panel is open. Each step is placed where the card would otherwise fall
  // under ~290px, the width below which titles start wrapping and the row
  // heights go ragged.
  // The panel holds its column whether or not a site is selected, so the grid
  // has the same room either way and the count does not shift under you.
  // Three columns at 1440 and four at 1920 come from .gallery-grid in
  // globals.css — Tailwind's arbitrary-variant ordering proved
  // nondeterministic for overlapping same-property queries, so the wide
  // breakpoints live in plain CSS.
  const cardColumns = 'grid-cols-1 sm:grid-cols-2 gallery-grid'

  // The browse layer ranks the biggest shelf first, like the overview does.
  const browseKinds = useMemo(
    () => [...categories].sort((a, b) => b.count - a.count),
    [categories],
  )
  const recentDesigns = useMemo(() => designs.slice(0, 6), [designs])

  // Only the panel the viewport actually shows is mounted. Rendering both and
  // hiding one in CSS meant two live previews per site, and the invisible one
  // could take the visible one down with it.
  const renderDetailPanel = (variant: 'desktop' | 'mobile') =>
    isPanelOpen && (
    <SiteDetailPanel
      variant={variant}
      sourceId={Number(selectedId)}
      // The card already holds the header, the capture and the palette the
      // panel paints — it opens on those while the API fills in the rest.
      initialDesign={selectedDesign}
      metadata={selectedDesign ? {
        tags: selectedDesign.tags,
        designStyle: selectedDesign.designStyle,
        complexity: selectedDesign.complexity,
        useCase: selectedDesign.useCase,
        kind: selectedDesign.kind,
      } : undefined}
      onClose={closePanel}
      onFindColor={handleColorClick}
      initialTab={panelTab}
      onTabChange={tab => updateParams(p => {
        if (tab === 'preview') p.delete('tab')
        else p.set('tab', tab)
      }, { replace: true })}
    />
  )

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* The grid is up to 128 cards deep with two stops each, so tabbing past
          the header and nine categories to reach it is a long trip. */}
      <a
        href="#gallery"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-3 focus:py-2 focus:rounded-[10px] focus:border focus:border-edge-strong focus:bg-background focus:text-bodytext focus:text-ink"
      >
        Skip to sites
      </a>

      {/* Header */}
      {/* Solid, not frosted: at 95% the blur was invisible, but it re-blurred
          every screenshot passing under the header on every scroll frame. */}
      <header className="sticky top-0 z-50 border-b border-edge-strong bg-background">
        {/* px-5 at every width keeps the mark, the search trigger and the
            actions on one 20px line. */}
        <div className="relative h-14 px-5 max-sm:px-3 flex items-center gap-4 max-sm:gap-2">

          {/* The wordmark used to be this page's h1. With only the mark on
              screen the heading still has to exist for anything that reads
              structure rather than pixels. */}
          <h1 className="sr-only">Hitman&apos;s Library</h1>
          <Brand />
          {/* On a phone the right side is full; Pro sits beside the mark. */}
          <span className="sm:hidden -ml-1"><ProWord colors={headerColors} /></span>

          {/* Search is a layer, not a field: the same keystroke that opens it
              searches the whole library, not just the page on screen. The same
              layer at every width: a field from sm, an icon on a phone. */}
          <button
            onClick={() => setBrowseOpen(true)}
            aria-label="Search the library"
            aria-keyshortcuts="Meta+K"
            className="flex-1 max-w-xs h-8 pl-3 pr-1.5 hidden md:flex items-center gap-2 rounded-[10px] border border-edge-strong text-[13px] text-ink-4 hover:border-foreground/30 hover:text-ink-2 transition-colors"
          >
            <MagnifyingGlass className="w-3.5 h-3.5 shrink-0" weight="bold" />
            <span className="flex-1 text-left truncate">Search sites…</span>
            <kbd className={CARD.kbd + ' pointer-events-none max-md:hidden'}>
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-1 max-sm:gap-0.5 ml-auto">
            {/* Deliberately in the same quiet register as Changelog rather
                than styled as a call to action. The loud version of this
                belongs in the zero-results state, where it is an answer to
                something the person just asked for. */}
            <button
              onClick={() => setDigestOpen(v => !v)}
              aria-expanded={digestOpen}
              aria-label="Weekly digest"
              title="Weekly digest"
              className="relative h-8 px-2 flex items-center gap-1.5 rounded-[10px] text-meta text-ink-3 hover:text-ink hover:bg-foreground/[0.05] transition-colors max-lg:hidden after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']"
            >
              <EnvelopeSimple className="w-3.5 h-3.5" weight="bold" />
              <span>Digest</span>
            </button>
            {/* Pro, in its own language: the pixel word from the Pro card.
                Submit lives in the footer, the phone menu and the empty search. */}
            <span className="max-sm:hidden"><ProWord colors={headerColors} /></span>
            <button onClick={() => setBrowseOpen(true)} aria-label="Search the library" title="Search" className={ICON_BUTTON + ' md:hidden'}>
              <MagnifyingGlass className="w-4 h-4" weight="bold" />
            </button>
            <SavedMenu />
            <AccountButton />

            <button
              onClick={() => {
                if (!sounds.enabled) sounds.playThemeToggle(true)
                sounds.setEnabled(p => !p)
              }}
              className={ICON_BUTTON + ' max-lg:hidden'}
              aria-label={sounds.enabled ? 'Mute sounds' : 'Enable sounds'}
              aria-pressed={sounds.enabled}
            >
              {sounds.enabled ? <SpeakerHigh className="w-4 h-4" weight="bold" /> : <SpeakerSlash className="w-4 h-4" weight="bold" />}
            </button>

            <button
              onClick={(e) => {
                if (isThemeTransitioning.current) return
                sounds.playThemeToggle()
                const next = resolvedTheme === 'dark' ? 'light' : 'dark'
                const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                if (!document.startViewTransition || reduced) { setTheme(next); return }
                isThemeTransitioning.current = true
                const { clientX: x, clientY: y } = e
                const endRadius = Math.hypot(
                  Math.max(x, window.innerWidth - x),
                  Math.max(y, window.innerHeight - y),
                )
                const t = document.startViewTransition(() => setTheme(next))
                t.ready.then(() => {
                  document.documentElement.animate(
                    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
                    { duration: 360, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', pseudoElement: '::view-transition-new(root)' },
                  )
                })
                t.finished.then(() => { isThemeTransitioning.current = false })
              }}
              className={ICON_BUTTON + ' max-sm:hidden'}
              aria-label={mounted && resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <motion.span key={mounted ? resolvedTheme : 'ssr'} initial={{ rotate: -20, scale: 0.8 }} animate={{ rotate: 0, scale: 1 }} style={{ display: 'flex' }}>
                {mounted && resolvedTheme === 'dark' ? <Sun className="w-4 h-4" weight="bold" /> : <Moon className="w-4 h-4" weight="bold" />}
              </motion.span>
            </button>

            {/* Below lg the secondary actions fold in here, so the bar never
                overflows: Digest, Submit and sound; on a phone Saved and the
                theme switch too. */}
            <div ref={moreRef} className="relative lg:hidden">
              <button
                onClick={() => setMoreOpen(v => !v)}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                aria-label="More"
                title="More"
                className={ICON_BUTTON}
              >
                <DotsThree className="w-4 h-4" weight="bold" />
              </button>
              <AnimatePresence>
                {moreOpen && (
                  <motion.div
                    key="more-menu"
                    role="menu"
                    {...MENU}
                    style={{ transformOrigin: 'top right' }}
                    className={CARD.shell + ' absolute right-0 top-[calc(100%+6px)] z-[60] w-[232px] shadow-[0_24px_56px_-20px_rgba(0,0,0,0.35)]'}
                  >
                  {/* The same card as every other header popover: a quiet head, then rows in a 6px inset. */}
                  <div className={CARD.head}><span>More</span></div>
                  <div className="p-1.5">
                  <button
                    role="menuitem"
                    // Opened a tick later, so this tap doesn't count as a click outside it.
                    onClick={() => { setMoreOpen(false); setTimeout(() => window.dispatchEvent(new Event(OPEN_SAVED_EVENT)), 0) }}
                    className="sm:hidden w-full flex items-center gap-2.5 h-9 px-2.5 rounded-[10px] text-[13.5px] font-[500] text-ink text-left hover:bg-foreground/[0.045] focus-visible:bg-foreground/[0.045] outline-none transition-colors"
                  >
                    <BookmarkSimple className="w-3.5 h-3.5 text-ink-3" weight="bold" />
                    <span>Saved</span>
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => { setMoreOpen(false); setDigestOpen(true) }}
                    className="w-full flex items-center gap-2.5 h-9 px-2.5 rounded-[10px] text-[13.5px] font-[500] text-ink text-left hover:bg-foreground/[0.045] focus-visible:bg-foreground/[0.045] outline-none transition-colors"
                  >
                    <EnvelopeSimple className="w-3.5 h-3.5 text-ink-3" weight="bold" />
                    <span>Digest</span>
                  </button>
                  <Link
                    role="menuitem"
                    href="/submit"
                    onClick={() => setMoreOpen(false)}
                    className="w-full flex items-center gap-2.5 h-9 px-2.5 rounded-[10px] text-[13.5px] font-[500] text-ink text-left hover:bg-foreground/[0.045] focus-visible:bg-foreground/[0.045] outline-none transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-ink-3" weight="bold" />
                    <span>Submit</span>
                  </Link>
                  <button
                    role="menuitemcheckbox"
                    aria-checked={sounds.enabled}
                    onClick={() => {
                      if (!sounds.enabled) sounds.playThemeToggle(true)
                      sounds.setEnabled(p => !p)
                    }}
                    className="w-full flex items-center gap-2.5 h-9 px-2.5 rounded-[10px] text-[13.5px] font-[500] text-ink text-left hover:bg-foreground/[0.045] focus-visible:bg-foreground/[0.045] outline-none transition-colors"
                  >
                    {sounds.enabled
                      ? <SpeakerHigh className="w-3.5 h-3.5 text-ink-3" weight="bold" />
                      : <SpeakerSlash className="w-3.5 h-3.5 text-ink-3" weight="bold" />}
                    <span>{sounds.enabled ? 'Mute sounds' : 'Enable sounds'}</span>
                  </button>
                  {/* On a phone the theme switch lives here, so search has room in the bar. */}
                  <button
                    role="menuitem"
                    onClick={() => { setMoreOpen(false); sounds.playThemeToggle(); setTheme(resolvedTheme === 'dark' ? 'light' : 'dark') }}
                    className="sm:hidden w-full flex items-center gap-2.5 h-9 px-2.5 rounded-[10px] text-[13.5px] font-[500] text-ink text-left hover:bg-foreground/[0.045] focus-visible:bg-foreground/[0.045] outline-none transition-colors"
                  >
                    {mounted && resolvedTheme === 'dark' ? <Sun className="w-3.5 h-3.5 text-ink-3" weight="bold" /> : <Moon className="w-3.5 h-3.5 text-ink-3" weight="bold" />}
                    <span>{mounted && resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
                  </button>
                  </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {digestOpen && (
          <motion.div
            key="digest-popover"
            ref={digestRef}
            {...MENU}
            style={{ transformOrigin: 'top right' }}
            className={CARD.shell + ' fixed z-[60] top-14 right-4 left-4 sm:left-auto sm:w-[340px] shadow-[0_24px_56px_-20px_rgba(0,0,0,0.35)]'}
          >
            <div className={CARD.head}>
              <span>Weekly digest</span>
              <button
                onClick={() => setDigestOpen(false)}
                aria-label="Close digest signup"
                className={BTN.icon + ' -mr-2'}
              >
                <X className="w-3.5 h-3.5" weight="bold" />
              </button>
            </div>
            <TasteSignup latest={digestTeasers} />
            <div className={CARD.foot + ' px-4'}>
              <span className={CARD.meta}>Unsubscribe any time.</span>
              <button onClick={() => setDigestOpen(false)} className={CARD.footBtn + ' ml-auto -mr-2'}>Close <span className={CARD.kbd}>esc</span></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {proNudgeOpen && <ProNudge key="pro-nudge" onClose={closeProNudge} />}
      </AnimatePresence>

      {/* Body — the 3-pane split waits for xl. Below it, phones and tablets
          share one layout: a tablet gets the mobile treatment with more room,
          not the desktop one squeezed into it. Two tracks: the grid takes
          everything the panel does not, and the panel is part of the layout
          rather than something the grid borrows. */}
      <div className={'grid grid-cols-1 min-h-[calc(100vh-56px)] ' + (view === 'index'
        // Tablets get the table and a fixed-share panel. From xl both views
        // share the same twelve tracks, so switching views never moves the
        // bar or the panel edge.
        ? 'md:grid-cols-[minmax(0,1fr)_clamp(300px,30vw,420px)] xl:grid-cols-12'
        : 'xl:grid-cols-12')}>

        {/* Gallery */}
        {/* tabIndex -1 so the skip link moves focus here and not just the
            scroll position; without it the next Tab returns to the header. */}
        <main id="gallery" tabIndex={-1} className="xl:col-span-8 min-[1920px]:col-span-9 flex flex-col min-w-0 focus:outline-none">
          {/* pb-20 below xl clears the floating page links, which are centred
              over the last row on phones and tablets. */}
          <div className="flex-1 p-5 xl:p-6 max-xl:pb-20">
            {/* The color trail: the swatches that led here, oldest first.
                Tapping one rewinds the journey; the back button steps it. */}
            {trailFilter.length > 0 && colorFilter && (
              <div role="group" className="flex items-center gap-1.5 pb-3 xl:-mt-1 overflow-x-auto no-scrollbar" aria-label="Color trail">
                {trailFilter.map((hex, i) => (
                  <Fragment key={`${hex}:${i}`}>
                    {i > 0 && <span aria-hidden="true" className="shrink-0 text-micro text-ink-4">→</span>}
                    <button
                      onClick={() => handleColorClick(hex)}
                      aria-label={`Back to ${hex}`}
                      className="shrink-0 inline-flex items-center gap-1.5 h-6 pl-1.5 pr-2.5 rounded-full border border-edge bg-card text-[11.5px] font-medium tracking-[0.01em] text-ink-3 hover:text-ink hover:border-edge-strong transition-colors"
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-black/[0.06] dark:border-white/[0.22]"
                        style={{ backgroundColor: hex }}
                      />
                      {hex}
                    </button>
                  </Fragment>
                ))}
                <span aria-hidden="true" className="shrink-0 text-micro text-ink-4">→</span>
                <span className="shrink-0 inline-flex items-center gap-1.5 h-6 pl-1.5 pr-2.5 rounded-full border border-edge-strong bg-card text-[11.5px] font-medium tracking-[0.01em] text-ink cursor-default">
                  <span
                    aria-hidden="true"
                    className="w-3 h-3 rounded-full border border-black/[0.06] dark:border-white/[0.22]"
                    style={{ backgroundColor: colorFilter }}
                  />
                  {colorFilter}
                </span>
              </div>
            )}
            {/* The bar holds still under the header in both views, with the
                controls on it, so sorting, refining or switching view never
                means scrolling back up. In the table the column names hold
                still under it. */}
            <div className={'sticky top-14 z-30 flex items-center justify-between gap-3 h-[55px] -mx-5 px-5 xl:-mx-6 xl:px-6 border-b border-edge bg-background '
              + (trailFilter.length > 0 && colorFilter ? '' : '-mt-5 xl:-mt-6 ') + (view === 'index' || refineKey ? 'mb-4' : 'mb-5')}>
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="flex items-center gap-1.5 text-meta text-ink font-medium whitespace-nowrap">
                  {colorFilter && (
                    <span
                      aria-hidden="true"
                      className="inline-block w-3.5 h-3.5 rounded-full border border-black/[0.06] dark:border-white/[0.22] shrink-0"
                      style={{ backgroundColor: colorFilter }}
                    />
                  )}
                  {refineKey ? 'Refined' : similarToId ? `Similar to ${similarTitle ?? '…'}` : collectionName ? collectionTitle ?? collectionName : galleryHeading}{' '}
                  <span className="text-ink-4 tabular-nums" aria-live={refineKey ? 'polite' : undefined}>{refineKey && isRefetching ? '…' : pagination.total}</span>
                </h2>
                {(hasFilters || similarToId || collectionName) && (
                  <Link
                    href="/"
                    scroll={false}
                    className="text-meta text-ink-4 hover:text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pro rounded-[5px]"
                  >
                    Clear
                  </Link>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {colorFilter ? (
                  // Ranking is the sort here; naming it keeps the grid honest.
                  <span className="text-micro text-ink-4 max-md:hidden">Ordered by closeness</span>
                ) : (
                  <span ref={refineAnchor} className="contents"><Refine value={refine} onApply={applyRefine} fonts={refineFonts} align="right" free={!account.pro && !account.tries?.refine} /></span>
                )}
                {/* A refined list is ranked by match, so there is no sort to pick. */}
                {!colorFilter && !refineKey && <SortMenu options={SORT_OPTIONS} value={sortBy} onChange={setSort} />}
                <ViewSwitcher view={view} onChange={setView} />
              </div>
            </div>

            {refineKey && (
              <div className="-mt-1 pb-3 mb-5 border-b border-edge">
                <div className="flex flex-wrap items-center gap-1.5">
                  {refine.palette.length > 0 && (
                    <button onClick={() => applyRefine({ ...refine, palette: [] })} className={BTN.chip(false) + ' gap-1.5 !pl-2'} title="Remove palette">
                      {refine.palette.map(c => <span key={c} className="w-3 h-3 rounded-full ring-1 ring-inset ring-foreground/10" style={{ background: c }} />)}
                      <X className="w-3 h-3 text-ink-4" weight="bold" />
                    </button>
                  )}
                  {refine.font && (
                    <button onClick={() => applyRefine({ ...refine, font: '' })} className={BTN.chip(false) + ' gap-1.5'}>
                      Font: {refine.font} <X className="w-3 h-3 text-ink-4" weight="bold" />
                    </button>
                  )}
                  {refine.readable && (
                    <button onClick={() => applyRefine({ ...refine, readable: '' })} className={BTN.chip(false) + ' gap-1.5'}>
                      Readable {refine.readable} <X className="w-3 h-3 text-ink-4" weight="bold" />
                    </button>
                  )}
                  <button onClick={() => applyRefine({ palette: [], font: '', readable: '' })} className="ml-1 text-[12px] text-ink-4 hover:text-ink">Clear</button>
                </div>
                {refineNote && (
                  <p role="status" className="mt-3 text-[13.5px] text-ink-2">
                    {refineNote === 'pro' && <>{refineFound ? `Refine found ${refineFound} ${refineFound === 1 ? 'site' : 'sites'}. ` : ''}You&apos;ve used your free search. <button onClick={() => offerRefine(refineFound)} className="font-[600] underline underline-offset-4 hover:text-ink">See Pro</button></>}
                    {refineNote === 'signed-out' && <>Refine is part of Pro, and your first search is free. <button onClick={() => openSignIn('join', 'try')} className="font-[600] underline underline-offset-4 hover:text-ink">Sign in to try it</button></>}
                    {refineNote === 'trial' && <>This is your free Refine search. Pro keeps Refine open for every search.</>}
                    {refineNote === 'failed' && <>Couldn&apos;t refine just now. Try again.</>}
                  </p>
                )}
              </div>
            )}
            {/* One line of value proposition: nothing above the fold says
                what this is, and shared-link visitors bounce on confusion. */}
            <p className={(refineKey || view === 'index' ? 'hidden' : 'block') + ' text-meta text-ink-4 text-balance pb-3 -mt-2'}>
              {libraryTotal} of the web&apos;s best-designed sites, dissected. Colors, type, assets and screenshots, extracted automatically.
            </p>

                        {/* Height is held during a swap so the page doesn't collapse and
                rebound between result sets. */}
            <div
              ref={wallRef}
              // The join wall's clip: the last screen fades into the page under
              // it. `clip`, not `hidden`, so the index's sticky header still
              // sticks; the index fades over less, clear of that header.
              style={wallCap != null ? {
                maxHeight: wallCap,
                overflow: 'clip',
                maskImage: view === 'index'
                  ? 'linear-gradient(to bottom, #000 calc(100% - 420px), rgba(0,0,0,0.35) calc(100% - 260px), transparent calc(100% - 150px))'
                  : 'linear-gradient(to bottom, #000 calc(100% - 640px), rgba(0,0,0,0.35) calc(100% - 330px), transparent calc(100% - 150px))',
              } : undefined}
            >
            {view === 'index' ? (
              <IndexView
                designs={designs}
                total={pagination.total}
                selectedId={selectedId}
                busy={isRefetching}
                onKind={handleTableKind}
                onOpenDesign={handleIndexOpen}
              />
            ) : (
            <motion.div
              // While a new result set loads, the old one steps back so the
              // wait reads as work, not as nothing happening.
              className={`grid ${cardColumns} gap-4 xl:gap-5 transition-opacity duration-150 ease-[var(--ease-sig)] aria-busy:opacity-55`}
              variants={gridVariants}
              initial={false}
              animate="show"
              aria-busy={isRefetching || similarLoading}
              style={{
                ...(minGridHeight ? { minHeight: minGridHeight } : null),
              }}
              ref={gridRef}
            >
              <AnimatePresence mode="sync">
                {showSkeletons
                  ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={`s${i}`} />)
                  : designs.length === 0 && refineNote && refineNote !== 'trial'
                    // The refine note above already says what happened; nothing below it.
                    ? null
                  : designs.length === 0
                    ? (
                      <div className="col-span-full flex flex-col items-center justify-center py-24 gap-3 text-center">
                        <p className="text-bodytext text-ink-3">
                          {refineKey ? (refineNote && refineNote !== 'trial' ? '' : 'No sites match. Try fewer colours or a wider readable setting.') : heartsView ? 'Heart a site and it shows up here' : collectionName ? 'Nothing in this set yet' : hasFilters ? 'Nothing here yet' : 'No sites yet'}
                        </p>

                        {/* Searching and finding nothing is the moment someone
                            most wants a site added, and the search term is
                            already the thing they want. Offering it anywhere
                            else means asking them to type it twice. */}
                        {search.trim() && (
                          <>
                            <p className="text-reading text-ink-2 max-w-[280px]">
                              Want <span className="text-ink">{search.trim()}</span> in the library?
                            </p>
                            <Link
                              href={`/submit?url=${encodeURIComponent(search.trim())}`}
                              className={'mt-1 ' + BTN.primaryLg}
                            >
                              Submit it
                              <ArrowRight className="w-3.5 h-3.5" weight="bold" />
                            </Link>
                          </>
                        )}

                        {categories.length > 0 && !refineKey && (
                          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1 max-w-[320px]">
                            {categories.map(({ name }) => (
                              <button
                                key={name}
                                onClick={() => handleFilterChange(name)}
                                className={BTN.chip(false)}
                              >
                                {name === 'All' ? name : displayKind(name)}
                              </button>
                            ))}
                          </div>
                        )}
                        {hasFilters && (
                          <button
                            onClick={clearAll}
                            className="text-meta text-ink-4 hover:text-ink underline underline-offset-2 transition-colors"
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                    )
                    : designs.map((design, i) => (
                      <DesignCard
                        key={design.id}
                        design={design}
                        index={i}
                        isSelected={selectedId === design.id}
                        onClick={() => handleCardClick(design)}
                        // Hover is the look before the leap: warm the detail
                        // row so the click opens on data, not a spinner.
                        onHover={() => { sounds.playHover(); prefetchDetail(design.id, row => warmUnderlay(row.screenshot_url)) }}
                        onTagClick={handleTagClick}
                        onColorClick={handleColorClick}
                        hasAnimated={hasAnimated.current}
                        isFavorite={favorites.includes(Number(design.id))}
                        onToggleFavorite={() => {
                          const isFavorited = favorites.includes(Number(design.id))
                          track('design_favorite_toggled', {
                            source_id: design.id,
                            is_favorited: !isFavorited,
                          })
                          toggleFavorite(design.id)
                        }}
                      />
                    ))
                }
              </AnimatePresence>
            </motion.div>
            )}
            </div>

            {wallCap != null && <JoinWall sites={wallShelf} hard={wallMode === 'hard' || wallMode === 'forced-hard'} onLift={() => setWallMode('off')} />}
            <div ref={sentinelRef} className="h-1 mt-4" />
            {isLoadingMore && (
              <div className="flex justify-center py-6">
                <Spinner />
              </div>
            )}

            {/* Announce result counts to screen readers without a visual change */}
            <p className="sr-only" role="status" aria-live="polite">
              {isRefetching ? 'Loading sites' : `${pagination.total} sites`}
            </p>
          </div>

        </main>

      {/* Detail panel — the column is always here. The empty state names
            what the panel holds, which is how you learn the tabs exist. */}
        {/* A scroll inside this column that reaches its end stops here
            instead of carrying on to the page. */}
        <div className={(view === 'index' ? 'hidden md:flex' : 'hidden xl:flex') + ' xl:col-span-4 track-panel' + ' flex-col sticky top-14 z-40 h-[calc(100vh-56px)] overflow-hidden overscroll-contain border-l border-edge-strong bg-background'}>
          {/* No AnimatePresence: every leave here was instant anyway, and an
              exit that waits a frame would hold the opening panel back — and a
              view transition (lib/site-transition) captures the new panel before
              any frame runs. Each entry fades up on its own. */}
          {isPanelOpen && !panelIsSheet ? (
            <motion.div
              key={selectedId}
              data-site-panel
              // Switching sites is constant: the new one fades up at once,
              // the old one leaves without holding the column empty. Opened
              // from a card, the view transition does the entrance instead.
              initial={isMorphing() ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12, ease: EASE }}
              className="flex flex-col h-full"
            >
              {renderDetailPanel('desktop')}
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: proNudgeOpen ? 0 : 1 }}
              className="flex items-center justify-center h-full"
            >
              <div className="flex flex-col items-center gap-2 text-center px-6">
                <p className="text-meta text-ink-4">Select a site</p>
                <p className="text-micro text-ink-4">
                  preview · mobile · colors · type
                </p>
              </div>
            </motion.div>
          )}
        </div>

      </div>

      {/* The sheet covers this corner on a phone, so the links hide only
          there. On desktop the corner stays visible and reachable with a card
          open — hiding them there stranded About/Changelog behind the panel. */}
      <SiteLinks hidden={isPanelOpen && panelIsSheet} />

      <BrowsePanel
        open={browseOpen}
        onClose={() => setBrowseOpen(false)}
        total={libraryTotal}
        kinds={browseKinds}
        collections={collections}
        recents={recentDesigns}
        onKind={handleBrowseKind}
        onSet={handleBrowseSet}
        onDeleteSet={deleteCollection}
        onOpenSite={handleBrowseOpen}
        onRequest={handleBrowseRequest}
      />

      {/* The panel below the three-pane split. On a tablet it is the same
          drawer the prototype draws: a card floating 10px inside the viewport,
          not a sheet bolted to the bottom. Under 640 it becomes the page. */}
      <AnimatePresence>
        {panelIsSheet && isPanelOpen && (
          <>
            <motion.div
              key="sheet-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="xl:hidden fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px]"
              onClick={closePanel}
            />

            <motion.div
              key="sheet"
              ref={sheetRef}
              data-site-panel
              role="dialog"
              aria-modal="true"
              aria-label="Site details"
              initial={isMorphing() ? false : { opacity: 0, transform: 'translateX(24px)' }}
              animate={{ opacity: 1, transform: 'translateX(0px)' }}
              // A function variant is read when the exit starts: closing into a
              // card, the view transition carries the sheet away instead.
              variants={SHEET_VARIANTS}
              exit="exit"
              transition={{ type: 'spring', damping: 38, stiffness: 420, mass: 0.8 }}
              className="site-sheet xl:hidden fixed z-50 flex flex-col overflow-hidden bg-card border border-edge-strong"
              style={{
                top: 'var(--sheet-top, 10px)',
                right: 'var(--sheet-right, 10px)',
                bottom: 'var(--sheet-bottom, 10px)',
                width: 'var(--sheet-width, min(636px, calc(100vw - 20px)))',
                borderRadius: 'var(--sheet-radius, 14px)',
                boxShadow: 'var(--sheet-shadow, 0 24px 80px -20px rgba(0,0,0,0.45))',
              }}
            >
              <div className="flex flex-col flex-1 min-h-0" style={{ touchAction: 'pan-y', paddingBottom: 'var(--safe-bottom)' }}>
                {renderDetailPanel(isPhone ? 'mobile' : 'desktop')}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </div>
  )
}
