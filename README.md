# Hitman's Library

A personal design library for collecting, analyzing, and browsing websites — extracting colors, typography, assets, and full-page screenshots automatically.

**Live:** (https://www.hitmanslibrary.xyz/)

---

## What it does

When you add a URL, the app:
1. Launches a headless browser and captures a full-page screenshot
2. Extracts the dominant color palette (HEX + OKLCH)
3. Identifies typography roles (heading, body, mono)
4. Collects SVG/image assets
5. Stores everything in a database for instant browsing

---

## Features

- **Card grid** — Browse all sites with staggered card entrances, filter by kind of site
- **Detail panel** — Click any site to see preview, mobile, colors, and type in a wide inspector with a sliding tab underline
- **About** — Where the library came from, with both signatures drawn on as single-centreline SVG paths when they scroll into view (`components/signature.tsx`; art in `data/signatures.ts`)
- **Keyboard** — `/` focuses search, arrow keys cycle tabs, `Esc` closes the panel
- **Full-page preview** — Scrollable screenshot in a bounded panel with back-to-top button; Mobile is its own tab when a mobile screenshot is available
- **Color extraction** — HEX and OKLCH values, copy-paste ready, sorted by lightness
- **Typography** — Font family, role, weight, and Google Fonts link
- **Assets** — SVG logos, icons, and images
- **Re-extract** — Re-run extraction for any site from the detail panel footer
- **Theme switch** — Light/dark toggle with animated icon transition
- **Sound effects** — Subtle UI sounds, toggleable via header
- **Failure messaging** — Categorised error states (bot protection, login required, timeout, 404) with plain-language explanations
- **Extraction progress** — Animated stage labels while a URL is being processed
- **Bulk add** — Paste multiple URLs in admin and process them sequentially with live per-item status
- **Site requests** — anyone can ask for a site to be added. The form resolves the URL as it is typed: already in the library, already requested, or new with a live preview. Requests queue for review in `/admin`; approving one runs the normal extraction
- **Changelog** — `/changelog` feed showing all additions, re-extractions, and deletions
- **Color export** — Copy palette as CSS custom properties or Tailwind config snippet
- **Admin CMS** — Passcode-protected admin at `/admin` to add, search, and delete sites; bulk duplicate removal
- **Linkable views** — Kind, tag, search, sort, and the open site all live in the URL, so any view can be shared and the back button steps through history
- **Join wall** — Signed-out visitors browse five screens of the home grid or index, then it fades under a free Membership card (their hearted or opened sites, "Keep what you love"). On a first visit "Keep browsing" lifts it for the visit; from the second visit on it stays until they join or sign in; `/site` pages and crawlers are never gated (`components/join-wall.tsx`). `?wall` (or `?wall=hard`) shows it for a preview
- **Pro page** — `/pro` is two columns on desktop: the membership card (a Monthly / Yearly / Lifetime switch over one large price) pinned on the left, and one proof card per feature scrolling on the right; on phones the card comes first. No feature list: each feature is shown working on live library data: a colour search already run on today's library (pick one of five colours, see six sites that use it and the total; "Search it" opens the same search in the grid; `components/refine-demo.tsx`, `lib/read/pro-sample.ts`), the library inside your AI tools as a real request and answer (`components/ai-exchange.tsx`, from the colour-search data), this month's trends as share bars of accent colours and the rising typeface (`components/trends-proof.tsx`, `trendView`), and a real redesign the weekly check caught (`components/redesign-proof.tsx`, `loadRedesign`). Refine offers the same five colours as starting swatches while its palette is empty (`lib/search/demo-colours.ts`). Grid cards, the site panel, /site pages and the Pro page share one site name (`siteName`, `lib/short-name.ts`). Font labels everywhere (Index, History, /site pages, Refine) go through `fontName` (`lib/font-name.ts`), which drops build-tool hashes, fallback faces and weight words. Older History snapshots whose captures were in the blocked Vercel Blob store read as "no capture" (`liveCapture`, `lib/media.ts`). **Watch** (redesign alerts) lives in each site's History tab (`components/history-tab.tsx`, `components/watch-button.tsx`). Funnel steps: `pro_demo_colour`, `pro_demo_search`
- **Free try of Pro** — Every account gets one use of each Pro feature, for good: one Refine search (re-running that same search stays free), one site's full History, and one watched site whose redesign email carries the offer. Stored per account in `pro_tries` (migration 035, `lib/pro/tries.ts`), so cookies can't reset it. A second use opens the Pro offer beside the control that was pressed, with Bachs checkout over the same page (`components/pro-offer.tsx`, `lib/pro-offer.ts`, `lib/bachs/use-checkout.ts`). Signed out, the controls say "Sign in to try it free"; Refine and History keep their state in the URL, and Watch remembers its site for 30 minutes across sign-in. Signed-out visitors also see the Saved menu open once, on their third save. Funnel steps: `pro_lock_seen`, `pro_try_used`, `pro_offer_opened`
- **Nudges** — The header opens one of its own cards on the home grid. **Pro first:** for everyone not on Pro, signed in or not, once they have opened three sites in a visit and the site panel is closed again, a Pro card whose pixel mark is built from those sites' colours. Closing it hides it for the rest of the visit only. **Digest second:** for signed-in members with some taste (opened or hearted sites), after about three screens of scrolling and at least a minute after the Pro card; closing it hides it for two weeks. Each at most once per visit (`components/nudge.tsx`, `components/pro-nudge.tsx`, `lib/nudge.ts` › `pickNudge`). `?nudge=pro` or `?nudge=email` opens one for a preview

---

## How sites are filed

Every source carries a `kind` — what kind of site it is, which is the question
someone browsing a design library is actually asking:

| Kind | What belongs in it |
|---|---|
| **AI** | Models, agents, copilots, and AI platforms — the product *is* artificial intelligence |
| **Developer** | APIs, infrastructure, and tools for people who build software |
| **Work** | Team productivity, collaboration, and workplace SaaS |
| **Money** | Banking, payments, trading, and crypto |
| **Consumer** | Games, browsers, devices, and personal apps |
| **Studio** | Agencies and studios selling their own craft |
| **Editorial** | Publications, galleries, archives, guidelines |
| **Company** | Businesses that aren't covered above |
| **Portfolio** | One person's work, under their own name |
| **Store** | Things you buy |
| **Venue** | Places you physically go |
| **Event** | Something with a date on it |

Product used to be the first row and held half the library on its own, so it
was split five ways (AI, Developer, Work, Money, Consumer) in October 2026.
The rule for the borderline: AI means the product *is* artificial
intelligence; AI-assisted tools in a vertical stay in their vertical.

The rail lists them in that fixed order rather than by size, because a list that
reshuffles as sites are added is one you have to read again every visit.

This replaced `industry`, which recorded the business a site's *customer* was in.
Three quarters of the library sat in two buckets under that scheme — 104 sources
filed as "SaaS", another 105 as some flavour of uncategorised — and the labels
that did exist were often wrong: hex.inc, a brand and product studio, was filed
under E-commerce. The `industry` column is still there and nothing reads it; it
is the only record of how a source was originally filed.

A source with no kind shows as **Unsorted** and sorts last, so a newly added site
is visible rather than silently unreachable. To file a batch, edit
`scripts/kinds.json` and run:

```bash
node scripts/apply-kinds.mjs --dry   # print what would change
node scripts/apply-kinds.mjs         # write it
```

Tags are a separate matter and are not currently a filter. They were
auto-detected and are not trustworthy at the level a filter needs: `animated` is
on 216 of 277 sources and `glassmorphism` on 157. A filter that matches most of
the library is not a filter.

---

## Security model

The gallery is read-only, and everything that **deletes or drives a headless
browser** stays behind an admin session. Site requests are the single exception
to public writes, and are fenced accordingly.

- `POST /api/admin/auth` exchanges `ADMIN_PASSWORD` for an HMAC-signed, httpOnly
  session cookie (12 hour TTL). The passcode is compared in constant time.
- `requireAdmin()` in `lib/admin-auth.ts` guards every mutating route:
  `design/delete`, `design/extract`, `design/[id]/reextract`, and all of
  `api/admin/*`. Scripts can pass `Authorization: Bearer $ADMIN_PASSWORD`
  instead of a cookie.
- The guard fails closed — with no passcode configured, nothing is callable.
- `lib/safe-url.ts` protects every server-side fetch of a caller-supplied URL.
  It resolves DNS and rejects loopback, link-local (including cloud metadata),
  private, CGNAT, and multicast addresses, re-validating on each redirect hop.
  `/api/proxy` and `/api/design/extract` both run through it.

Client-side admin state (`lib/use-is-admin.ts`) only decides what to render.
It is never the thing that grants access.

### Public writes: site requests

`POST /api/request` is the only unauthenticated endpoint that writes. It inserts
a row into `design_requests` and does nothing else — no extraction, no browser,
no blob storage. Approving a request is what starts real work, and that is
behind `requireAdmin()`.

Five things fence it:

- **`assertPublicUrl`** on every submitted address, so a request cannot point at
  anything internal.
- **`checkRateLimit`** (`lib/rate-limit.ts`), 5 submissions and 40 previews per
  IP per 10 minutes. Backed by Postgres rather than process memory, because
  serverless instances share none and an in-process counter resets on every cold
  start. It runs *before* the URL is resolved, so invalid addresses cannot spend
  DNS lookups without spending quota. It fails **open** — a limiter that took the
  feature down with a database hiccup would be the worse failure.
- **A honeypot field**, off-screen and out of the tab order, answered with the
  same response a success gets so there is nothing to learn from the difference.
- **Cloudflare Turnstile** (`lib/turnstile.ts`). The form gets a token from an
  invisible check and the route confirms it with Cloudflare before writing a
  row. Direct posts with no token get a 403. The secret is the Worker secret
  `TURNSTILE_SECRET_KEY`; without it (local dev, tests) the check is off.
- **Hashed IPs only.** `ip_hash` is salted with the admin session secret; the raw
  address is never stored.

`POST /api/request/preview` makes an outbound fetch on a caller-supplied URL, so
it goes through `safeFetch`, which re-validates every redirect hop.

`POST /api/request/status` is public but only answers about URLs the caller
already named — it discloses nothing they could not learn from the request form.

---

## Rendering and SEO

`app/page.tsx` is a server component. It queries the database directly through
`lib/design-queries.ts` — the same module the API route uses — and hands the first
page of results to the client gallery, so the grid, categories, and counts ship as
HTML rather than being fetched after hydration.

- Filter state is read from `searchParams`, so a shared link server-renders the
  view it describes.
- **Every site has its own page: `/site/<slug>`** (`app/site/[...slug]/page.tsx`),
  e.g. `/site/cotool.ai` or `/site/vercel.com/design/guidelines`. It renders the
  gallery with that site's panel open, with its own title, description, canonical,
  link card and JSON-LD, built from stored rows in `lib/read/site-page.ts`. Names
  come from `siteName()`: the page title when it names the site, else the domain.
- One address per site: the client writes `/site/<slug>` when a site is open on its
  own and `/?site=…&…` when anything else is in the view (`urlForParams` in
  `lib/use-url-params.ts`). `middleware.ts` 308s old `/?site=<slug>` links and
  mixed-case paths before any HTML streams; numeric ids still render and rewrite.
- The sitemap lists every site page; the crawlable index under the gallery links to
  them. Filtered views (`?q=`, `?category=`, `?tag=`, `?site=` with other params)
  stay `noindex`.
- Every export (CSS, Tailwind, tokens.json, and the files the AI tools get) carries one
  line naming the site it came from and its library page (`sourceComment`).
- `app/robots.ts`, `app/sitemap.ts`, and `app/manifest.ts` generate their routes.
- **The canonical host is the apex, `hitmanslibrary.xyz`.** `metadataBase`, the
  sitemap's `BASE`, `robots.host`, and the `og:image` URL all say so, and
  `www.` is a 301 to it, set in Cloudflare (outside this repo). These have to
  agree: a canonical tag pointing at a URL that redirects splits the site in
  two as far as a crawler is concerned. If you ever move the serving host,
  change all four here in the same commit.
- `public/og.png` is the link preview card. It is one fixed image on purpose:
  platforms scrape it once and serve it from their own cache, so it has no
  viewer and no theme to answer. The card's frame follows the phone; the picture
  inside it cannot. `public/og-light.png` is the same artwork inverted, kept for
  a light-ground surface if one ever needs it. Changing the artwork means
  changing the filename too — platforms cache the old bytes against the old URL.
- Favicons *are* theme-aware: `public/icon.svg` answers `prefers-color-scheme`,
  as does `themeColor` in `app/layout.tsx`.

---

## The live preview

The preview tab renders the real site through `/api/proxy`: the HTML is fetched
server-side, `<base href>` is rewritten to the real origin so relative CSS,
images and links resolve, and the response carries no `X-Frame-Options` or CSP,
which is the entire point of the route.

### Why the preview has its own domain

The proxy answers on `preview.hitmanslibrary.xyz`, not on the app's own host,
and the panel's iframe carries `allow-same-origin`.

Both halves are load-bearing. Without `allow-same-origin` the framed page gets
an opaque origin, `localStorage` throws on first access, and a modern site's
hydration dies there — which is what was killing the live preview on nearly
every site in the library. And that flag cannot go on the app's own origin: it
grants the framed page whatever origin the document came from, so third-party
JavaScript would hold ours, with the app's storage, its `window.parent`, and
`/api/admin/*` with the session cookie attached.

A separate host resolves "same origin" to somewhere harmless. The admin session
cookie is host-only, so it is never sent there; storage is per-origin;
middleware serves only `/api/proxy` and `/api/proxy-asset` on that hostname and
404s the rest; and the panel ignores `postMessage` from any other origin.

`lib/preview-origin.ts` picks the host. Where there is no separate one — a
deployment URL, a bare IP — it returns empty and the flag stays off, so
previews degrade rather than the isolation. Set `NEXT_PUBLIC_PREVIEW_ORIGIN` to
override. In development `localhost` and `127.0.0.1` are the same server and
different origins, which is exactly the separation needed, so dev gets a real
preview too.

A failed preview is reported by the injected script over `postMessage`, and the
panel waits 20 seconds for a frame that never loads at all. It used to report
window errors and unhandled rejections as well, and that took previews down
across the library: a cross-origin script that throws yields the string
`"Script error."` and nothing more, and a proxied page is almost entirely
cross-origin script. A page that renders and throws is a working preview.

**`<base href>` also moves `document.baseURI`,** and that is where it bites.
Every client-side router resolves the URL it passes to `history.replaceState`
against `baseURI`, so the call goes cross-origin, throws a `SecurityError`
during hydration, and drops the whole page to Chrome's "This page couldn't
load". It presents as the site being broken; it is ours. The injected head
script guards `pushState` and `replaceState` and retries without the URL, which
leaves the router's state machine intact — only the address bar is untouched,
and nobody can see that inside a panel.

A site that cannot render live can carry `metadata.live_preview: false` and
open straight to its capture rather than spending the whole timeout
rediscovering that on every visit. Nothing carries it today.

**That flag needs re-testing whenever the preview changes.** Nine sites held it
from an audit that predated the preview's own origin, and all nine previewed
perfectly once it was cleared — seven of them are still in the library because
the flag was questioned rather than trusted. A sweep cannot tell you a flagged
site is broken: it opens to a capture by configuration, so confirming it shows
a capture is circular. Clear the flag and re-measure.

`scripts/preview-audit.mjs` checks the whole library at once, loading each site
through the real proxy in a real browser and judging what painted:

```bash
node scripts/preview-audit.mjs                  # all of them
node scripts/preview-audit.mjs --ids 3,4,5      # a few
BASE_URL=http://localhost:3000 node scripts/preview-audit.mjs
```

Be suspicious of a high failure count. A bad metric will happily report that
most of the library is broken — an earlier version of this script compared each
render against the site's stored capture and failed 90% of them, because
headless Chrome reports `prefers-color-scheme: dark` and half the web answers
that with a different palette. Look at a screenshot before believing a number.

---

## Extraction pipeline

`lib/browser-extraction.ts` owns the browser. The order of operations is the
load-bearing part:

1. **`gotoResilient()`** — `domcontentloaded` with a 20s ceiling, then a *soft*
   wait for network idle that resolves rather than throws. A page that rendered
   but never went quiet is a page worth extracting from. Only a navigation that
   never committed is treated as a failure.
2. **`settlePage()`** — force lazy images eager, one full autoscroll and back,
   then `document.fonts.ready`. Everything downstream reads a stationary,
   fully-loaded page.
3. **Reads** — colours, assets and typography in parallel, each caught
   individually so one failure cannot zero the other two.
4. **Captures** — desktop then mobile, last, because they scroll and resize.

Screenshot height is capped in *device* pixels, derived from the device pixel
ratio in force (2× desktop, 3× mobile). Chrome returns an empty buffer rather
than an error past roughly 16k device pixels.

Typography roles are inferred, not looked up: heading is the largest visible
text on the page whatever tag carries it, body is the family covering the most
rendered text area, and mono must prove itself by measuring `iiii` against
`WWWW` in its own face.

Everything writes `hex_value`/`oklch` for colours and role-tagged rows for
typography, because those are the only shapes the detail API reads. Do not add
a fallback that writes some other shape — that is precisely how a third of the
library ended up holding data nothing would ever render.

### Backfill

```bash
bun run scripts/backfill-extraction.ts --dry-run   # list degraded sources
bun run scripts/backfill-extraction.ts             # re-extract them
bun run scripts/backfill-extraction.ts --limit 10
bun run scripts/backfill-extraction.ts --all       # every source
```

"Degraded" is judged the way the UI judges it — a source counts as broken if it
cannot be seen, read for colour, or read for type, which is stricter than asking
whether rows exist. A missing screenshot counts: the gallery query filters on
`screenshot_url IS NOT NULL`, so a source without one is not merely missing a
picture, it is absent from the gallery altogether. Assets deliberately do not
count. A canvas game has nothing in the document to extract and would otherwise
be re-attempted nightly forever; its empty panel is recorded as a note instead.
Sources that still cannot be extracted get a written `metadata.extraction_error`
explaining which part failed.

Extraction refuses to write when a page renders nothing readable — no
typography, no assets, and almost no colour. A site that has gone down often
still answers 200 with an outage notice, and that notice extracts perfectly
well: `newterritory.studio` fell over behind a Kirby PHP error and a backfill
run filed a screenshot of it as the studio's card. The existing capture is kept
and the reason recorded, because a stale picture of the real site beats a fresh
picture of somebody's stack trace.

### Colour coverage

`design_colors.area_share` records how much of a page each colour accounts for,
and the palette in the panel is drawn at those proportions. Rows without one
draw at equal weight, and the tab says so.

```bash
node scripts/backfill-color-shares.mjs             # everything unmeasured
node scripts/backfill-color-shares.mjs --ids 3,4
node scripts/backfill-color-shares.mjs --limit 20
```

The script only writes that one number — it never inserts, deletes or rewrites
a colour. Re-running the full extractor would have done the job and would also
have replaced good palettes and typography with whatever today's render
produced, which is too much risk for one number. Sites added later need a run
to be measured.

Three things this got wrong before it got them right, all of them worth
knowing if you touch `lib/color-area.js`:

- Headless Chrome reports `prefers-color-scheme: dark`, so a theme-aware site
  paints a palette unrelated to the one stored against it. The backfill asks
  for light.
- Exact hex matching throws away nearly every measurement, because a page
  repaints `#fdfdfc` where the palette recorded `#ffffff`. Measurements are
  attributed to the nearest stored colour within a small radius.
- Counting background area alone returns one colour at 100% and the rest at
  zero, for every site. True of a page, useless as a palette. Ink is counted
  too, at a glyph's share of its em square.

```bash
bun run scripts/test-extraction.ts                 # pipeline check, no writes
```

### Captures

```bash
bun run scripts/recapture-flat.ts --dry-run        # list captures of nothing much
bun run scripts/recapture-flat.ts                  # retake them
bun run scripts/recapture-flat.ts --ids 4,73,188   # retake named sources
```

Capture waits for the page to finish painting, not merely to finish loading —
`waitForPaint` samples the viewport as a low-quality JPEG and watches whether the
buffer is still growing. Content arriving pushes it up; a preloader holds it flat
and low. This is measured through the encoder rather than by decoding the image,
which is what makes it cheap enough to run several times a second inside a
function.

Sites with intro animations had been photographed mid-preloader while extracting
their colour, type and assets perfectly — the document was there the whole time,
underneath a splash. A capture that still comes back nearly empty is retaken once
and the busier of the two frames kept, so a genuinely sparse page keeps its
picture. `recapture-flat.ts` applies the same judgement to captures already
stored, on two measures: bytes per megapixel across the whole frame, and how much
of the first screenful is one flat colour. The second is what catches a hero
caught mid-transition, which the first scores as healthy.

---

## Design system

The full system is written down in [`DESIGN.md`](DESIGN.md) and rendered live, from the real components, at `/system` (hidden from search and unlinked). Read both before building anything new.

- **Tokens** live in `app/globals.css`: surfaces, four ink levels (100 / 80 / 68 / 58 percent, each clearing 4.5:1), three edge weights, `--pro` amber (Pro or focus only), `--error-ink`, and the motion curves and durations mirrored in `lib/motion.ts`
- **Primitives** live in `components/member-card.ts`: the radius ladder `R` (16 / 10 / 6 / 5 / full, concentric), buttons `BTN`, inputs `INPUT` / `FIELD`, icon sizes `ICON`, and the card anatomy `CARD` (tinted head, one-idea body, tinted foot) that every card, popover, sheet and system page uses
- **Type** is BDO Grotesk throughout, on seven utilities from `text-display` to `text-micro`
- **Figma**: a matching library (variables, text and effect styles, icons, components) at https://www.figma.com/design/EXmkCniW1fwaw1cVQYhX9q

The only other shared primitive in `components/ui` is the Spinner.

### Layout

The three-pane split (categories / grid / detail) opens at `xl`, not `md`. Below that, phones and tablets share one layout: horizontal category chips, a sort row, a full-width grid, and the detail view as a bottom sheet. A tablet is treated as a wide phone rather than a narrow desktop. The two earlier positions both failed: `md` left cards 158px wide at 768px, and `lg` left them 222px at 1024 — narrower than the phone's 335px, because the panes fit but leave the grid half the window.

The detail panel holds its column at all times — `2 / 6 / 4` of a 12-column grid. The empty state is deliberate: it names what the panel contains (preview, mobile, colors, type), which is how the tabs are discovered in the first place. Do not reclaim that space for the grid.

Touch targets are expanded with pseudo-element overlays rather than padding, so controls hit 44px without changing how they are drawn. Note that `overflow-x-auto` clips these overlays vertically — the compact sort row compensates with padding and a matching negative margin.

---

## Tech stack

- **Framework:** Next.js 16 App Router (React 19)
- **Styling:** Tailwind CSS v4
- **Animations:** motion (Framer Motion v11)
- **Hosting:** Cloudflare Workers via OpenNext. Every merge to `main` deploys through `.github/workflows/deploy.yml`; the repo is not connected to Vercel. HEAD requests (link checkers, uptime monitors) get the GET's answer without its body (`lib/edge/head.ts`). `cloudflare-worker.ts` answers repeat page and API reads from the edge cache before the Next server loads. Pages built only from code stay fresh until the next deploy; the home and about pages (they list the library) and APIs for 30 minutes; other pages for 6 hours. Then they are served stale while one request refreshes them. Every refresh queries Neon and keeps its compute awake for five minutes, so these windows are kept long to stay inside the free plan.
- **Visit counter:** `/api/a` is answered in the Worker (`lib/beacon/ingest.ts`) without loading Next; speed numbers arrive as one batch per visit. Speed samples and crawler counts older than 200 days are pruned weekly by the re-check workflow (`scripts/prune-analytics.ts`)
- **Database:** Neon PostgreSQL (serverless, free plan: 100 compute-hours a month, and each query keeps it awake five minutes). Built to survive Neon refusing reads, as it did when that allowance ran out on 26 December 2026:
  - Every public read's last good answer is kept in the private R2 bucket `hitmans-library-fallback` (`lib/db-fallback.ts`) and served when Neon fails; pages built that way carry `x-hl-fallback: 1` and are cached five minutes only. Accounts, Pro and writes still need Neon.
  - The edge cache never stores a page whose render failed (`isErrorRender` in `lib/edge/edge-cache.ts`); Next answers those 200.
  - Visits and page speed queue in D1 (`beacon_queue`, `lib/beacon/queue.ts`) and move into Neon once a day (Worker cron 04:15 UTC) and whenever the admin opens analytics, so visitors never wake Neon. Each batch is claimed with one `DELETE … RETURNING` and inserted in one transaction, so overlapping moves never duplicate a visit; a refused batch goes back in the queue.
  - Nightly backup (`.github/workflows/backup.yml`): `pg_dump` (direct host, not the pooler) into R2 `backups/<date>.dump`, kept 30 days. To move: new Neon project, `pg_restore --no-owner -d "$NEW_URL" <dump>`, update `DATABASE_URL` (Worker secret and GitHub secret).
  - Uptime (`.github/workflows/uptime.yml`): loads the cached home page every 15 minutes with `x-hl-probe: 1`, which never starts a background refresh, so it never wakes Neon; fails, and GitHub emails, on an error page or a fallback-built page.
  - If Neon's allowance runs out anyway: in console.neon.tech switch the org to Launch (no minimum; bills under $0.50 are not collected), then back to Free, which resets the allowance.
- **Storage:** Vercel Blob (screenshots and thumbnails), the one Vercel service still in use. `lib/media.ts` already treats `media.hitmanslibrary.xyz` as ours, ready for a move to Cloudflare R2, but that host is not set up yet
- **Capture:** sites behind bot walls are captured by real Chrome on your own machine (`scripts/capture-walled.ts`) and uploaded
- **Analytics:** PostHog, loaded in the browser only (`lib/analytics.ts`)
- **Fast path:** `/api/design/:id` and `/api/design/filter-advanced` are answered in `cloudflare-worker.ts` straight from Neon, without loading Next. Both paths share `lib/read/site-detail.ts` and `lib/design-queries.ts`, so the JSON is identical
- **Accounts:** optional. Google (Arctic, PKCE) or a single-use email link (Resend). Sessions follow the Lucia guide: the cookie holds a random token and the database only its SHA-256. Pages never read cookies and stay edge-cached; the browser asks `/api/me`. Hearts and collections merge as a union across devices (`lib/auth/user-data.ts`). Migrations: `node scripts/apply-sql.mjs scripts/025-accounts.sql`
- **Security headers:** `lib/edge/security-headers.ts` adds HSTS, nosniff, referrer and permissions policies and an enforced CSP (`CSP_ENFORCE` in `wrangler.jsonc`). The preview host gets transport headers only
- **Package manager:** bun

---

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob storage token (screenshots; the last Vercel service) |
| `ADMIN_PASSWORD` | Passcode for `/admin`, and the bearer token for scripts |
| `ADMIN_SESSION_SECRET` | Optional. Signs session cookies; falls back to `ADMIN_PASSWORD`. Set it so rotating the passcode does not invalidate the signing key |
| `CRON_SECRET` | Bearer token for the cron routes. The weekly digest runs from the `cron/` worker; the nightly `/api/cron/backfill` is not scheduled on Cloudflare, because capture cannot run in a Worker (see `cron/worker.ts`) |
| `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` | PostHog project key. Needed at build time, or analytics stay off |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in (Worker secrets). Without them the sheet offers email only |
| `RESEND_SIGNIN_FROM` | Optional. Sender for sign-in emails; defaults to signin@hitmanslibrary.xyz |
| `NEXT_PUBLIC_PREVIEW_ORIGIN` | Optional. Host that serves the live preview. Derived from the current hostname when unset |

---

## Payments (Pro)

Pro is sold through Bachs (bachs.io), at one price everywhere in US dollars (`data/price-groups.ts`):

| Plan | Price | Bachs product | Secret |
|---|---|---|---|
| Monthly | $3 a month | recurring, monthly | `BACHS_PRO_MONTHLY` |
| Yearly (shown first) | $29 a year, saves 19% | recurring, yearly | `BACHS_PRO_YEARLY` |
| Founding lifetime | $59 once | one-time (no billing cycle) | `BACHS_PRO_LIFETIME` |

- **Checkout** (`POST /api/checkout`, `lib/bachs/checkout.ts`): the server makes the Bachs session for the signed-in member, with `metadata.user_id`, `plan` and `product_id`, and the browser opens it in Bachs' overlay. Monthly and yearly are refused for anyone already Pro or with a subscription still billing (they manage it in the portal). Lifetime is refused once 100 members hold it (`sold-out`) and for a member who already does (`already-lifetime`); a subscriber may buy it, and the Pro card then tells them to cancel the subscription.
- **Lifetime cap:** the first 100 members, counted from unrefunded rows in `lifetime_grants` (migration 036). The /pro page reads the seats left with its render; the Pro offer reads `GET /api/pro/seats` (edge-cached for 30 minutes). When none are left, Lifetime leaves the plan control. Two people paying for the last seat at the same moment can both be granted: a paid checkout is never left unfulfilled.
- **Webhook** (`/api/bachs/webhook`, `lib/bachs/webhook.ts`): every request is HMAC-verified. `customer.subscription.*` write `subscriptions`. A lifetime payment arrives as `checkout.completed` and `collection.succeeded`, in either order; the first grants and sends the welcome email, the second only fills in the charge id. Only a paid lifetime product with our user id grants. Event ids are recorded in `paddle_events`, and the checkout id is unique, so retries never grant twice. `refund.paid` (it carries only the charge id) ends the grant and frees the seat (`lib/pro/lifetime.ts`).
- **Who is Pro:** the `pro_users` view: an active subscription (plus a day's grace), a comp grant, or an unrefunded lifetime grant.
- **Setup** (`scripts/bachs-setup.mjs`, reads `BACHS_API_KEY` from `.env.local`; the key picks sandbox or live):
  ```bash
  node scripts/bachs-setup.mjs --dry-run      # reads only: what it would create, add or archive
  node scripts/bachs-setup.mjs                # find-or-create the three products, add the webhook events, store the secrets
  node scripts/bachs-setup.mjs --archive-old  # same, then archive the older Pro products ($5 / $48)
  ```
  Archiving stops new purchases of an old price; existing subscribers keep theirs. The webhook needs `checkout.completed`, `collection.succeeded` and `refund.paid` added to the subscription events (the script does it).
- **Order to go live:** apply `node scripts/apply-sql.mjs scripts/036-lifetime.sql`; run the setup script (storing secrets restarts the live Worker, so for a few minutes the old page may show $5 while charging $3, never the reverse); deploy; then run it again with `--archive-old`.

---

## Feed

`/feed.xml` (`app/feed.xml/route.ts`, data in `lib/read/feed.ts`) is RSS of the 30
newest sites. Each item links to the site's `/site/` page and says, in plain words,
its background, text and accent hex, its palette and its typefaces, with its link
card as the enclosure image. Feed readers, automations and the bot that posts for
@hitmanslibrary read it. Cached an hour at the edge.

## Analytics

Our own visit counter runs alongside PostHog and Cloudflare Web Analytics. It is
first-party (`/api/a`), so ad blockers leave it alone, and it keeps the team's own
visits apart from everyone else's.

- `lib/beacon/client.ts` (started in `instrumentation-client.ts`) sends one beacon
  per page view, including the gallery's `/site/` address changes, and per outbound
  link. Every `track()` call in `lib/analytics.ts` is mirrored to it too: panel
  opens, copies, exports, pricing, checkout.
- A visitor is a random ID in localStorage; a session ends after 30 quiet minutes.
  The first hit of a session carries the referrer, `?utm_source=` / `?ref=`,
  `?utm_medium=`, `?utm_campaign=` and `?utm_content=`,
  grouped into a platform (X, LinkedIn, Google and so on) by `lib/beacon/parse.ts`.
  Device, browser and OS come from the user agent; country from Cloudflare. Bots,
  scripts and other origins are dropped. Rows live in `hits` (`scripts/033-hits.sql`).
- Team: `/admin/analytics` makes a signed "this is me" link per teammate. Opening it
  sets a `hl_team` cookie; any browser that ever carried it counts as team,
  including its visits from before.
- Speed: `components/web-vitals.tsx` reports LCP, INP, CLS, FCP and TTFB from each
  page load (Next's own measuring code) to the same endpoint; rows live in `vitals`.
- Crawlers never run the beacon, so the Worker counts them (`lib/edge/bot-count.ts`):
  one upsert per crawler page request into Cloudflare D1 (database `hitman-bot-hits`,
  binding `BOT_DB`, schema `d1/001-bot-hits.sql`), grouped as Search, AI, Social or
  Tools by `botOf()` in `lib/beacon/parse.ts`. Never Neon: each insert kept Neon awake
  for five minutes and used up the free plan's compute. The admin reads D1 through the
  Worker's binding (`lib/read/bot-hits.ts`, no API token) and adds the older counts
  still in Neon's `bot_hits` (schema: `scripts/034-analytics-v2.sql`).
- `/admin/analytics` (admin session), laid out like Vercel's Web Analytics with
  Cloudflare's filters:
  - one row scopes the page: whose visits, `+ Filter` (page, entry or exit page,
    source, referrer, UTM source/medium/campaign/content, country, device, browser,
    system, event, site), and the period. Clicking any row in any panel adds it as a
    filter; filters live in the address (`?f.country=NG`). A filter keeps the visits
    that match and counts everything they did.
  - four figures (visitors, page views, bounce rate, visit duration) over one chart,
    this period against the one before, or visitors by hour of the week.
  - panels: Pages / Entry / Exit, Sources / Referrers / UTM (with a per-source
    trend), Countries / Devices / Browsers / Systems, Events (each with its detail
    and sites), Sites, From visit to Pro, Speed, Came back (weekly cohorts),
    Crawlers, and Team. A live count of people on the site sits in the header.
  - Queries: `lib/read/analytics.ts`; live count: `/api/admin/analytics/live`.
- Add `?ref=x`, `?ref=linkedin` etc. to links you post: in-app browsers often drop
  the referrer, and the tag names the platform anyway.

---

## Link cards

Every site has a link card: its capture on a flat field of one of its own colours,
1600x900, no text (`lib/link-card.ts`). It is the `/site/` page's `og:image`, so a
shared site link shows it on X, LinkedIn and in chat apps.

- `scripts/site-cards.ts` renders cards for sites without one, uploads them to Blob
  and files them in `site_cards` (`scripts/032-site-cards.sql`). `--all` backfills,
  `--ids 12,40 --force` redoes chosen sites.
- `.github/workflows/site-cards.yml` runs it daily at 12:30 UTC for new sites.
- The field is the site's accent when it reaches 4.5:1 against the site's
  background, else another palette colour that does, else ink or paper.

---

## Checks

```bash
bun run check                                # types, tests, write-endpoint guards and raw-SQL check
node scripts/check-bundle.mjs                # Worker size budget and forbidden code (after a build)
node scripts/audit-errors.mjs <base-url>     # console errors, CSP violations, LCP/CLS on a throttled phone
node scripts/compare-fast-path.mjs <dev-url> # fast path and Next return identical JSON
node scripts/measure-cpu.mjs                 # real Worker CPU per route on production
node scripts/page-weight.mjs                 # HTML weight per page
```

## Development

```bash
bun install
bun run dev
```

Build:

```bash
bun run build
```

---

## Maintenance

Extraction occasionally uploads a zero-byte screenshot. The blob then answers
200 with an empty body, the image optimizer returns 502, and the card falls back
to plain text. To find and repair those:

```bash
node scripts/repair-screenshots.mjs              # report only
node scripts/repair-screenshots.mjs --fix        # re-extract the broken ones
node scripts/repair-screenshots.mjs --fix --limit 5
```

`--fix` calls the live re-extract endpoint, so it needs `ADMIN_PASSWORD` and
`BASE_URL` (defaults to production).

A few sites resist capture entirely — heavy client-rendered apps and bot
protection. Where there is no usable capture the card degrades to the domain
name, which is the intended behaviour.

There used to be a `--salvage` mode that promoted a site's OG thumbnail into
`screenshot_url` so the card showed *something*. It is gone. A promoted share
graphic is not a capture of the page and nothing downstream could tell the
difference: six sources were displaying their own OG image as their screenshot,
Linear and Granola among them, and every one of those rows looked healthy
because the URL resolved and the bytes decoded. A site that will not photograph
should say so, not quietly show a different picture.

### Checking captures

A stored URL proves nothing. It can 404, answer 200 with an empty body, or
return a single flat colour because the shutter fired before the page painted.
`validate-captures.mjs` fetches every capture, decodes it, and measures pixel
variance, so a blank page fails the way a missing one does:

```bash
node scripts/validate-captures.mjs        # writes capture-problems.json
node scripts/recapture.mjs --desktop 13,31 --mobile 34,97
```

`backfill-mobile.mjs` captures the mobile breakpoint for every source missing
one. It sets the phone viewport and user agent *before* navigating, which the
`/api/admin/mobile-capture` route does not: that route navigates at 1440px and
then resizes to 390, so a site serving a different document to phones was
photographed as a desktop page squeezed to phone width.

```bash
node scripts/backfill-mobile.mjs             # everything missing a mobile shot
node scripts/backfill-mobile.mjs --ids 3,4   # named sources, re-shot
```

### Sites that will not preview

Every card offers a live preview, so a site that cannot render inside the panel
has less to offer than its capture suggests. `preview-audit.mjs` walks the
library through the proxy and measures what actually paints; anything it flags
goes to `preview-recheck.mjs`, which retries the flagged set three times each
and writes `preview-confirmed.json`.

```bash
node scripts/preview-audit.mjs               # writes preview-results.json
node scripts/preview-recheck.mjs             # confirms, one site at a time
node scripts/remove-sites.mjs --dry          # plan, plus a restore file
node scripts/remove-sites.mjs                # remove them
```

The recheck is serial on purpose. The audit runs eight headless tabs at once
and they starve each other: on the run that produced this list, ten of the
forty-one it flagged rendered perfectly when given a browser to themselves.
Removing straight from a parallel audit would have deleted working sites, so
nothing is removed until a serial pass agrees.

Two sweeps, measuring different things. `preview-sweep.mjs` loads the proxy at
the top level and asks whether a site can be rendered at all.
`panel-sweep.mjs` opens the real panel and asks whether a visitor gets a live
page or a capture — those differ, and the gap between them is where the sandbox
bugs lived.

```bash
node scripts/preview-sweep.mjs               # the proxy, both breakpoints
node scripts/panel-sweep.mjs                 # the panel, both breakpoints
```

`remove-sites.mjs` writes every row a site owns to `removed-sites-<date>.json`
before deleting anything. Colors, typography and assets cascade off
`design_sources`, which makes removal one statement and makes an unexamined
removal unrecoverable — hence the export, and hence `--dry` first.

## Contributors

- [Damilare](https://github.com/damilareoo)
- [Judie](https://github.com/Judiedesigns)
