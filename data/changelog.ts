export type ChangeType = 'new' | 'improved' | 'fixed' | 'open'

export type Author = 'damilare' | 'florence' | 'judie'

export interface Person {
  name: string
  /** Local copy of the GitHub avatar, so the page owns its own images. */
  avatar: string
}

export const AUTHORS: Record<Author, Person> = {
  damilare: { name: 'Damilare', avatar: '/people/damilare.jpg' },
  florence: { name: 'Florence', avatar: '/people/florence.jpg' },
  judie: { name: 'Judie', avatar: '/people/judie.jpg' },
}

export interface ChangeItem {
  type: ChangeType
  text: string
  author?: Author
}

export interface ChangelogRelease {
  date: string        // ISO date, e.g. "2026-04-02"
  title: string       // short release name, e.g. "Mobile Screenshots"
  description?: string
  items: ChangeItem[]
}

export interface ReleaseRef {
  /** Index into `changelog` — also the anchor id, as `rel-{index}`. */
  index: number
  date: string
  title: string
}

export interface MonthGroup {
  /** Anchor id for the month, e.g. "m-2026-08". */
  id: string
  /** Three letters, e.g. "AUG". */
  label: string
  year: string
  releases: ReleaseRef[]
}

const MONTH_LABEL = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC']

/**
 * The releases folded into the months they happened in, newest first.
 *
 * Months with nothing in them never appear — there was no release in June or
 * July, and a navigation that lists empty months is offering somewhere to go
 * that has nothing when you get there.
 */
export function groupByMonth(releases: ChangelogRelease[] = changelog): MonthGroup[] {
  const groups: MonthGroup[] = []
  releases.forEach((release, index) => {
    const [year, month] = release.date.split('-')
    const id = `m-${year}-${month}`
    let group = groups.find(g => g.id === id)
    if (!group) {
      group = { id, label: MONTH_LABEL[Number(month) - 1], year, releases: [] }
      groups.push(group)
    }
    group.releases.push({ index, date: release.date, title: release.title })
  })
  return groups
}

/** Everyone who has a line in this release, in the order they first appear. */
export function releaseAuthors(release: ChangelogRelease): Author[] {
  const seen: Author[] = []
  for (const item of release.items) {
    if (item.author && !seen.includes(item.author)) seen.push(item.author)
  }
  return seen
}

// To add a new release: prepend an entry to this array.
// Dates are displayed as "Apr 2, 2026".
// Types: "new" (green) | "improved" (blue) | "fixed" (muted)
// Set `author` on an item to say who made it. A release where everyone's
// lines belong to one person says so once, beside the date; a release with
// more than one hand in it names each line instead, because that is the
// only case where the question is actually being asked.
const changelog: ChangelogRelease[] = [
  {
    date: '2026-12-27',
    title: 'Always Open',
    items: [
      { type: 'fixed', author: 'damilare', text: 'The library stays readable when its database is down, from its last saved copy' },
      { type: 'fixed', author: 'damilare', text: 'A page that failed to load is no longer kept and shown again later' },
      { type: 'improved', author: 'damilare', text: 'Visits are counted without waking the database, so its free allowance lasts' },
      { type: 'improved', author: 'damilare', text: 'The database is backed up every night, so it can move in minutes' },
      { type: 'improved', author: 'damilare', text: 'An automatic check loads the library every fifteen minutes and flags trouble' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Pro, Shown Not Told',
    items: [
      { type: 'improved', author: 'damilare', text: 'Grid cards show a site’s name, the same one its panel and page use' },
      { type: 'improved', author: 'damilare', text: 'The page links slide away while you scroll down and return when you scroll up' },
      { type: 'improved', author: 'damilare', text: 'Refine offers five colours to start from, each matching dozens of sites' },
      { type: 'improved', author: 'damilare', text: 'The Pro page shows a real redesign the weekly check caught' },
      { type: 'improved', author: 'damilare', text: 'Fewer labels and less fine print on the Pro page, Pro card and History' },
      { type: 'improved', author: 'damilare', text: 'Trends lead with the biggest real move, not a font on one site' },
      { type: 'fixed', author: 'damilare', text: 'Older History looks whose captures were lost show a note, not a broken image' },
      { type: 'fixed', author: 'damilare', text: 'On small phones the page links stay on screen' },
      { type: 'fixed', author: 'damilare', text: 'The Index, History and site pages show readable font names' },
      { type: 'improved', author: 'damilare', text: 'Search results show each site’s name, not its whole page title' },
      { type: 'new', author: 'damilare', text: 'The Pro page lets you pick a colour and see the sites that use it' },
      { type: 'improved', author: 'damilare', text: 'Redesign alerts now live in each site’s History tab, not the Save menu' },
      { type: 'improved', author: 'damilare', text: 'A new site’s History says when tracking began and what comes next' },
      { type: 'improved', author: 'damilare', text: 'The Pro card leads with cancel any time; payment terms sit by the price' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Pro, Sooner',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Font names read properly, like Favorit Mono, instead of garbled build names' },
      { type: 'fixed', author: 'damilare', text: 'Refine finds a font by its real name, whatever the site called it' },
      { type: 'fixed', author: 'damilare', text: 'On phones the Pro card says touch, not hover' },
      { type: 'fixed', author: 'damilare', text: 'The Pro price sits next to its billing period without a gap' },
      { type: 'improved', author: 'damilare', text: 'The Pro card now reaches everyone browsing, signed in or not' },
      { type: 'improved', author: 'damilare', text: 'Pro shows up after you open three sites, built from their colours' },
      { type: 'improved', author: 'damilare', text: 'Closing the Pro card hides it for this visit only, not a whole day' },
      { type: 'fixed', author: 'damilare', text: 'Local development no longer stops when the analytics key is missing' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Steadier Library',
    items: [
      { type: 'improved', author: 'damilare', text: 'Pages are kept ready for longer, so the library stays up on quiet nights' },
      { type: 'improved', author: 'damilare', text: 'Crawler visits are counted at the edge and no longer wake the database' },
    ],
  },
  {
    date: '2026-12-17',
    title: 'Screenshots Restored',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Missing screenshots are back: every affected site was captured again' },
      { type: 'fixed', author: 'damilare', text: 'A card whose picture fails to load now shows a clean site name, not a broken icon' },
      { type: 'fixed', author: 'damilare', text: 'Two sites whose own preview pictures vanished now show a fresh capture instead' },
      { type: 'fixed', author: 'damilare', text: '150 cards showing only a site name have their pictures back' },
      { type: 'fixed', author: 'damilare', text: 'When a card picture fails, the next one is tried before falling back to the name' },
      { type: 'fixed', author: 'damilare', text: 'Opening a site keeps your place in the grid instead of jumping to the top' },
    ],
  },
  {
    date: '2026-12-16',
    title: 'Real People Only',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Site requests now pass a quiet person check, so bots no longer reach review' },
    ],
  },
  {
    date: '2026-12-11',
    title: 'Lighter Edge Cache',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Pages now cache in each data centre alone, so the daily storage limit no longer trips' },
    ],
  },
  {
    date: '2026-12-07',
    title: 'Quieter Home',
    items: [
      { type: 'improved', author: 'damilare', text: 'The New this week row is gone; the grid already shows the newest sites first' },
      { type: 'improved', author: 'damilare', text: 'History is a list to scroll: the current look on top, older looks below' },
      { type: 'improved', author: 'damilare', text: 'Weekly checks that found the same design fold into one look' },
    ],
  },
  {
    date: '2026-12-07',
    title: 'Try Pro Free',
    items: [
      { type: 'new', author: 'damilare', text: 'Every account gets one free Refine search, with the full results' },
      { type: 'new', author: 'damilare', text: 'Open one site\u2019s full History free, every version side by side' },
      { type: 'new', author: 'damilare', text: 'Watch one site for redesigns free, and get the before and after by email' },
      { type: 'improved', author: 'damilare', text: 'Pro opens right beside the feature you pressed, and checkout stays on the page' },
      { type: 'improved', author: 'damilare', text: 'Signing in to try a feature brings you straight back to it' },
      { type: 'improved', author: 'damilare', text: 'After your third save, the Saved menu offers to keep them on every device' },
    ],
  },
  {
    date: '2026-12-07',
    title: 'No False Alarms',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Link checkers and uptime monitors now see every page as up, not as an error' },
    ],
  },
  {
    date: '2026-11-29',
    title: 'Lighter Load',
    items: [
      { type: 'new', author: 'damilare', text: 'After five screens, signed-out visitors are invited to join free and keep their hearts' },
      { type: 'new', author: 'damilare', text: 'Free browsers get a Pro card built from the colours of sites they opened' },
      { type: 'improved', author: 'damilare', text: 'The digest can be tuned by the sites you opened, not only hearts' },
      { type: 'fixed', author: 'damilare', text: 'No line of text ends on a single word, in any browser' },
      { type: 'fixed', author: 'damilare', text: 'Small labels and key caps no longer drop below 11px' },
      { type: 'improved', author: 'damilare', text: 'Corners and buttons follow one set of sizes across the site' },
      { type: 'improved', author: 'damilare', text: 'Pages are answered from the nearest cache far more often, so fewer slow first loads' },
      { type: 'improved', author: 'damilare', text: 'A page loaded once anywhere now loads quickly for visitors in every country' },
      { type: 'fixed', author: 'damilare', text: 'The site description on search engines now lists what Pro really includes' },
    ],
  },
  {
    date: '2026-11-19',
    title: 'Clearer Counts',
    items: [
      { type: 'improved', author: 'damilare', text: 'Visit counts read as one chart with unique visitors, views and clicks' },
      { type: 'improved', author: 'damilare', text: 'Our own visits stay out of the count, and each of us can be viewed alone' },
      { type: 'fixed', author: 'damilare', text: 'Pro, Trends, Changelog and the other pages each name one address for search engines' },
      { type: 'improved', author: 'damilare', text: 'Visit counts gain a when-people-visit grid, sources by day and a dot map' },
      { type: 'improved', author: 'damilare', text: 'Visits that look like ours, by browser and country, are marked in the count' },
    ],
  },
  {
    date: '2026-11-18',
    title: 'Counted at Home',
    items: [
      { type: 'improved', author: 'damilare', text: 'Header controls share one size and one quiet style, with Saved in your account card' },
      { type: 'improved', author: 'damilare', text: 'Watch for redesigns moved from the panel header into the Save menu' },
      { type: 'improved', author: 'damilare', text: 'The preview sits under an address bar with reload and open beside it' },
      { type: 'improved', author: 'damilare', text: 'Panel footer buttons say what they do: Copy CSS, Copy Tailwind, tokens.json' },
      { type: 'improved', author: 'damilare', text: 'Visits are now counted on our own servers, with a random ID, never a name' },
      { type: 'improved', author: 'damilare', text: 'Privacy page explains what the count keeps: source, device type and country' },
    ],
  },
  {
    date: '2026-11-17',
    title: 'Every Site, Its Own Page',
    items: [
      { type: 'new', author: 'damilare', text: 'Every site has its own address now, like /site/cotool.ai, ready to share' },
      { type: 'improved', author: 'damilare', text: 'Search engines can find each site by name, palette and typeface' },
      { type: 'improved', author: 'damilare', text: 'Copied CSS, Tailwind and kit files note which site they were measured from' },
      { type: 'improved', author: 'damilare', text: 'Sharing a site link shows its capture on a field of its own colour' },
      { type: 'new', author: 'damilare', text: 'Follow new sites by RSS at /feed.xml, with each palette and typeface' },
      { type: 'fixed', author: 'damilare', text: 'Link previews on X now credit the right account' },
    ],
  },
  {
    date: '2026-11-17',
    title: 'Row by Row',
    items: [
      { type: 'improved', author: 'florence', text: 'Index lists every site as a row: kind, typeface, palette and the day it arrived' },
      { type: 'improved', author: 'florence', text: 'Each Index row shows the site’s screenshot, and Type skips icon and maths fonts' },
      { type: 'improved', author: 'florence', text: 'Refine, Sort and the Grid/Index switch now sit on the All sites bar' },
      { type: 'fixed', author: 'florence', text: 'Switching between Grid and Index no longer shifts the page width' },
      { type: 'improved', author: 'florence', text: 'Search opens narrower, with the kinds on one line' },
      { type: 'fixed', author: 'florence', text: 'Scrolling the preview no longer scrolls the page behind it' },
    ],
  },
  {
    date: '2026-11-16',
    title: 'Lost and Found',
    items: [
      { type: 'new', author: 'damilare', text: 'A missing page now shows 404 in library colours, with a way back' },
      { type: 'improved', author: 'damilare', text: 'Search ⌘K on the 404 page opens the library’s search directly' },
      { type: 'improved', author: 'damilare', text: 'Errors show one calm card with Try again, instead of a bare message' },
      { type: 'fixed', author: 'damilare', text: 'Fresh clones now build: a stray ignore rule had hidden a styling file' },
      { type: 'improved', author: 'damilare', text: 'The More menu on smaller screens now matches the other header cards' },
      { type: 'improved', author: 'florence', text: 'Trends now leads the page links at the bottom of the window' },
    ],
  },
  {
    date: '2026-11-13',
    title: 'Your Saves, Everywhere',
    items: [
      { type: 'improved', author: 'damilare', text: 'The Pro page’s AI example ends in one tidy line, with fair use a tap away' },
      { type: 'new', author: 'damilare', text: 'Pro now lives in the top bar, its colours washing in from the library' },
      { type: 'improved', author: 'damilare', text: 'Phones and tablets share the desktop search, Refine and sort, with ⌘K everywhere' },
      { type: 'improved', author: 'damilare', text: 'An open site shows its name in the address bar and the browser tab' },
      { type: 'fixed', author: 'damilare', text: 'Arrow keys and Enter now move through kinds, sets and recents in ⌘K' },
      { type: 'improved', author: 'damilare', text: 'Style kits are retired; a site’s colours and type now go straight to your AI tools' },
      { type: 'new', author: 'damilare', text: 'Pro: watch any site and get an email with its before and after when it redesigns' },
      { type: 'new', author: 'damilare', text: 'Pro: a History tab keeps every look of a site, re-checked weekly' },
      { type: 'new', author: 'damilare', text: 'Pro: a monthly Trends report on the typefaces and colours new sites use' },
      { type: 'new', author: 'damilare', text: 'Pro: connect the library to Claude, Cursor and other AI tools with one line' },
      { type: 'improved', author: 'damilare', text: 'Refine suggests real typefaces, clears from its own card, and shows when it is searching' },
      { type: 'improved', author: 'damilare', text: 'Pop-ups open with their pictures ready instead of filling in after' },
      { type: 'new', author: 'damilare', text: 'A New this week row above the grid shows the latest arrivals at a glance' },
      { type: 'fixed', author: 'damilare', text: 'Older iPhones show the right colours, borders and labels instead of solid blocks' },
      { type: 'improved', author: 'damilare', text: 'Small phones fit the header, sort row and site tabs without crowding' },
      { type: 'improved', author: 'damilare', text: 'Menus, panels and ⌘K respond faster, with quieter motion and no bounce' },
      { type: 'improved', author: 'damilare', text: 'Card images load faster and stay cached, so repeat visits show them instantly' },
      { type: 'improved', author: 'damilare', text: 'The ⌘K browser, Type tab and Submit page share the same cards, buttons and chips' },
      { type: 'fixed', author: 'damilare', text: 'Four sites that showed a borrowed share image now show real captures' },
      { type: 'new', author: 'damilare', text: 'Sign in with Google or an email link to keep hearts and sets on every device' },
      { type: 'new', author: 'damilare', text: 'No passwords, and the library stays fully open without an account' },
      { type: 'new', author: 'damilare', text: 'Download everything stored about you, or delete your account, from the account menu' },
      { type: 'new', author: 'damilare', text: 'A plain privacy page says what we keep, why, and how to remove it' },
      { type: 'improved', author: 'damilare', text: 'Your Google photo shows in the header, and the account menu says what you have saved' },
      { type: 'improved', author: 'damilare', text: 'Sign-in and your account now look like a library card, in the colours you heart' },
      { type: 'improved', author: 'damilare', text: 'Google sign-in shows the real Google mark, and both cards share one tighter layout' },
      { type: 'improved', author: 'damilare', text: 'Deleting your account now lives on the privacy page, keeping the account card simple' },
      { type: 'new', author: 'damilare', text: 'Style kits: DESIGN.md, Figma variables and captures in one zip, three free a month' },
      { type: 'improved', author: 'damilare', text: 'Style kit colours are named by role and hue, with plain how-to steps inside' },
      { type: 'new', author: 'damilare', text: 'Refine searches the library by colours from an image, a font, or readable text' },
      { type: 'improved', author: 'damilare', text: 'Account, sign-in, saved, digest and Pro cards now share one calmer layout' },
      { type: 'improved', author: 'damilare', text: 'Buttons, corners and spacing now match everywhere, including the site panel' },
      { type: 'new', author: 'damilare', text: 'New Pro members get a welcome email with Pro animating in their own colours' },
      { type: 'improved', author: 'damilare', text: 'Grid cards respond more clearly to hover, press and selection' },
      { type: 'improved', author: 'damilare', text: 'The Kit tab is shorter and easier to scan' },
      { type: 'improved', author: 'damilare', text: 'Search, sign-in, submit and every other field now share one input style' },
      { type: 'new', author: 'damilare', text: 'A Kit tab shows what the style kit gives you before you download it' },
      { type: 'new', author: 'damilare', text: 'Saved in the header opens your hearts and every set in one tap' },
      { type: 'improved', author: 'damilare', text: 'The site panel has cleaner tabs, one type scale and less visual noise' },
      { type: 'fixed', author: 'damilare', text: 'Hearted sites now stay filled after you reload the page' },
      { type: 'improved', author: 'damilare', text: 'Panel tabs keep their icons, now one consistent bold set that fills when active' },
      { type: 'improved', author: 'damilare', text: 'The panel leads with the site name, with domain and category underneath' },
      { type: 'fixed', author: 'damilare', text: 'The kit download and free copies no longer hide behind the page links' },
      { type: 'improved', author: 'damilare', text: 'Grid thumbnails load faster on phones, with smaller images for nearly every site' },
      { type: 'improved', author: 'damilare', text: 'Site requests made while signed in are linked to your account for review' },
    ],
  },
  {
    date: '2026-11-12',
    title: 'Quicker on a Slow Phone',
    items: [
      { type: 'improved', author: 'damilare', text: 'The first sites now appear in about a second on slow phones, not six' },
      { type: 'improved', author: 'damilare', text: 'Opening sites and scrolling the grid are faster, and the typeface is half the size' },
      { type: 'improved', author: 'damilare', text: 'Sign-ups and submissions are protected from abuse, and every page ships strict security headers' },
      { type: 'fixed', author: 'damilare', text: 'Cloudflare visitor analytics load again under the new security rules' },
      { type: 'fixed', author: 'damilare', text: 'Moving between pages no longer fails with a server error under load' },
    ],
  },
  {
    date: '2026-11-12',
    title: 'Faster to Open, Nothing Broken',
    items: [
      { type: 'improved', author: 'damilare', text: 'Pages now load from the edge on repeat visits, so the library stops timing out' },
      { type: 'fixed', author: 'damilare', text: 'Two background errors on every page load are gone, and the site panel preloads again' },
    ],
  },
  {
    date: '2026-11-09',
    title: 'The Weekly, Framed',
    items: [
      { type: 'improved', author: 'damilare', text: 'The weekly digest email now reads like a directory\u2019s mail — a \u201cNew in the library this week\u201d headline whose featuring line links the picks by name, featured captures framed in browser chrome and washed with their own palette, the rest as index rows wearing each site\u2019s favicon, a full-width \u201cOpen the library\u201d pill, and a proper sign-off' },
    ],
  },
  {
    date: '2026-11-08',
    title: 'Snap, Don\u2019t Fade',
    items: [
      { type: 'improved', author: 'damilare', text: 'Popovers and menus now land like they weigh something — the digest, the more menu, the save-a-site list and the \u2318K browser snap in on a spring instead of fading or just appearing' },
      { type: 'improved', author: 'damilare', text: 'The weekly digest email now opens with the mark and the date, leads with one featured pick at full width, then sets the rest two-up — every card in the gallery\u2019s own voice: the whisper border, the 16:10 capture, the palette dots with their kind line in the corner' },
      { type: 'improved', author: 'damilare', text: 'The similar-sites button is gone from the site panel' },
    ],
  },
  {
    date: '2026-11-07',
    title: 'A Front Door for Submissions',
    items: [
      { type: 'new', author: 'damilare', text: 'Submit has its own page. One address is the whole form — the library checks it against the shelf right there, and you can leave your name, email and a note so a person can credit you and answer you back' },
      { type: 'improved', author: 'damilare', text: 'Request a site is now Submit, in the header and in the corner of every page. Same queue, same review — just addressed to the person who made the thing instead of the person who wants it saved' },
    ],
  },
  {
    date: '2026-11-06',
    title: 'One Fix Held, One Didn\u2019t',
    items: [
      { type: 'open', author: 'damilare', text: 'The grid and About re-render on every single visit, which costs more than the new host allows per request — a share of visitors get an error page. This release was meant to end that by serving those pages from the edge cache on a five-minute timer, but it did not take: the home page reads its filters from the address, so it still renders per visit. The error stays quiet only while traffic is light. The real fix is still in flight' },
      { type: 'fixed', author: 'damilare', text: 'Sites captured from your own machine now file their colours alongside the screenshots. The palette was being measured by a tool the new host cannot run, so those sites landed with a picture and no colours at all' },
    ],
  },
  {
    date: '2026-11-03',
    title: 'Walled Gardens, Part Two',
    items: [
      { type: 'new', author: 'damilare', text: 'A walled site can now be captured from your own machine — one command rides real Chrome through the challenge and files the shots, with a palette measured off the capture, on the row' },
      { type: 'improved', author: 'damilare', text: 'The local capture also files the site\u2019s typography — the same honest rendered-face read the server pipeline runs, possible because your machine is the one renderer the wall admits' },
      { type: 'fixed', author: 'damilare', text: 'The wall is now spotted by its own machinery, not just its title — a challenge page whose title never painted was slipping through and being filed as an unreadable site' },
    ],
  },
  {
    date: '2026-11-03',
    title: 'Walled Gardens',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Sites behind a bot check (Cloudflare\u2019s \u201cJust a moment\u201d and friends) now answer quickly and honestly — the row says the preview is blocked instead of burning the full minute and failing with a shrug, and the wall\u2019s own colors are never filed as the site\u2019s palette' },
      { type: 'fixed', author: 'damilare', text: 'Adding a site that\u2019s already in the library says so instantly, instead of re-running the whole extraction first' },
    ],
  },
  {
    date: '2026-11-03',
    title: 'Fonts in Use',
    items: [
      { type: 'improved', author: 'damilare', text: 'The Type tab is now a single quiet list — each face\u2019s name set in itself with its provider right on the name line, the way type directories do it' },
      { type: 'fixed', author: 'damilare', text: 'Sources are now read off the stylesheet the site actually serves (Google Fonts, Adobe Fonts, Bunny, Fontshare) instead of guessed from the family name — no evidence, no attribution' },
    ],
  },
  {
    date: '2026-11-02',
    title: 'Color Trail',
    items: [
      { type: 'new', author: 'damilare', text: 'Every color hop leaves a crumb — the swatches you came through line up above the grid, tapping one rewinds the journey and the back button steps it' },
      { type: 'new', author: 'damilare', text: 'The trail keeps your last five stops, and it rides in the link so any color view can be shared mid-journey' },
    ],
  },
  {
    date: '2026-11-02',
    title: 'House Colors',
    items: [
      { type: 'improved', author: 'damilare', text: 'The weekly digest email now wears the library\u2019s own dark flat look — the books mark, ink-scaled type and every site\u2019s palette dots — instead of a borrowed white template' },
    ],
  },
  {
    date: '2026-11-02',
    title: 'Color Doors',
    items: [
      { type: 'new', author: 'damilare', text: 'Every palette dot is a door — click a swatch on any card to see the sites whose palettes sit nearest it, ordered by closeness' },
      { type: 'new', author: 'damilare', text: 'Each color inside a site\u2019s Colors tab carries a find-near action, and every color view is a link you can share and back out of' },
    ],
  },
  {
    date: '2026-11-01',
    title: 'Honest Failures',
    items: [
      { type: 'new', author: 'damilare', text: 'A site that is down or serving a failing certificate is now reported as unreachable, with a try-again suggestion' },
      { type: 'fixed', author: 'damilare', text: 'The word \u201clogin\u201d in a failed address no longer brands a site as login-gated — only genuine sign-in evidence does' },
    ],
  },
  {
    date: '2026-10-29',
    title: 'Clean Addresses',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Closing a site — or leaving it through a filter, collection or the index — no longer leaves a stale tab marker in the address bar' },
    ],
  },
  {
    date: '2026-10-28',
    title: 'Instant',
    items: [
      { type: 'improved', author: 'damilare', text: 'Opening a site paints from the card on the same frame — header, capture and palette appear at once and the rest of the detail row fills in behind them' },
      { type: 'improved', author: 'damilare', text: 'Clicks no longer re-run the page on the server: filters, tabs and site opens write the URL directly, so the view moves in the same frame instead of waiting on a fetch' },
      { type: 'improved', author: 'damilare', text: 'The detail panel is fetched while the page is idle, and a site\u2019s detail row while its card is hovered — the first open usually has nothing left to download' },
      { type: 'improved', author: 'damilare', text: 'Reopening a site is instant: its detail row stays ready for half a minute and refreshes silently, and the detail API answers in one database round trip instead of four' },
    ],
  },
  {
    date: '2026-10-28',
    title: 'Measured',
    items: [
      { type: 'new', author: 'damilare', text: 'The library now reports to PostHog: opens from every surface, favourites, collection changes, theme exports, digest sign-ups and app errors' },
      { type: 'new', author: 'damilare', text: 'Site requests log to PostHog from the server as well, with a batch\u2019s accepted count attached' },
      { type: 'fixed', author: 'damilare', text: 'The PostHog keys stay out of the repo and come from the Vercel environment, and a missing key now says so instead of silently switching analytics off' },
    ],
  },
  {
    date: '2026-10-26',
    title: 'Every Detail',
    items: [
      { type: 'fixed', author: 'damilare', text: 'An add no longer waits on the browser forever: after 45 seconds the page is set aside and the site saves with whatever its HTML and stylesheets supply' },
      { type: 'fixed', author: 'damilare', text: 'Adds read linked stylesheets the way the repair worker does, so colours and fonts that live in CSS files are saved instead of dropped' },
      { type: 'fixed', author: 'damilare', text: 'A saved site whose screenshot failed now reports success with a warning instead of “extraction failed”, and the repair worker retries the capture' },
      { type: 'fixed', author: 'damilare', text: 'Redirects on add are checked against the same public-address rules as the first URL, so a bounce to a private address is refused' },
      { type: 'fixed', author: 'damilare', text: 'A site added while its page was still redirecting no longer lands with just an og:image: extraction waits for the document and retries the read when the frame is replaced' },
      { type: 'fixed', author: 'damilare', text: 'When the browser cannot read a page, the colours and fonts in its HTML are written to the palette and type tabs instead of being thrown away' },
      { type: 'fixed', author: 'damilare', text: 'Repairs put empty palette and type ahead of missing captures, and use that same HTML fallback when the browser crashes' },
      { type: 'fixed', author: 'damilare', text: 'The browser-free repair now reads linked stylesheets too, recovering colours and fonts that are not written into the page HTML' },
      { type: 'fixed', author: 'damilare', text: 'That HTML fallback no longer files JavaScript identifiers as typefaces \u2014 \u201curl\u201d, \u201clink\u201d and \u201cprops\u201d were being read out of script bundles, and type is now taken only from markup' },
      { type: 'fixed', author: 'damilare', text: 'An empty extraction record no longer hides palette or type rows that already exist, and the morning backfill now repairs sites missing either instead of only missing captures' },
      { type: 'fixed', author: 'damilare', text: 'A repair fills a gap or improves on it \u2014 a page that half-renders can no longer replace a fuller palette or type set with a shorter one' },
      { type: 'fixed', author: 'damilare', text: 'A single page that never settles now gets its own deadline and is set aside; it used to spend the morning run\u2019s whole minute retrying, so no repair was ever written' },
      { type: 'fixed', author: 'damilare', text: 'A slow page now gets twelve seconds to reach its document, leaving the rest of its repair window to read and save its palette and type' },
      { type: 'fixed', author: 'damilare', text: 'Sites that are only missing their phone capture now get it on its own: a fresh browser per site, so one page that misbehaves can no longer poison the captures of every site after it' },
      { type: 'improved', author: 'damilare', text: 'The detail panel leads with the site\u2019s name and heart count, keeps one line of filing, and groups its actions with the prototype\u2019s single divider' },
      { type: 'improved', author: 'damilare', text: 'From 640 to 1279 the panel is a floating drawer at the edge rather than a bottom sheet; under 640 it remains the page' },
      { type: 'improved', author: 'damilare', text: 'Colors and Type always show their counts, and the admin can re-extract any site that landed without them' },
      { type: 'improved', author: 'damilare', text: 'On a phone the grid keeps only search — kinds, tags and sort live in the overview — and a filtered grid names the filter with a Clear action' },
      { type: 'improved', author: 'damilare', text: 'No site opens itself on load any more: the grid lands unselected at every width and a site opens on a tap or a ?site= link' },
    ],
  },
  {
    date: '2026-10-26',
    title: 'One Key',
    items: [
      { type: 'new', author: 'damilare', text: '⌘K, or /, opens a browse panel with every kind, set and newest arrival, and a search that answers as you type' },
      { type: 'improved', author: 'damilare', text: 'The left rail is gone: the grid takes its width and fits three columns from 1440, four from 1920' },
      { type: 'improved', author: 'damilare', text: 'Sets are removed from the panel that lists them, so the last thing that needed the rail has a home' },
    ],
  },
  {
    date: '2026-10-25',
    title: 'Both Views',
    items: [
      { type: 'new', author: 'damilare', text: 'Index view: every kind, set and recent arrival on one page, with no images to wait for' },
      { type: 'new', author: 'damilare', text: 'Grid and Index switch from the header, and each view keeps its own address' },
      { type: 'improved', author: 'damilare', text: 'On a phone the header folds Digest, Request and sound into More, so the switcher fits' },
    ],
  },
  {
    date: '2026-10-25',
    title: 'Silk',
    items: [
      { type: 'improved', author: 'damilare', text: 'Scrolling glides instead of stepping, and stays native where reduced motion is on' },
      { type: 'improved', author: 'damilare', text: 'The site panel loads when a card is opened — the gallery no longer carries it up front' },
      { type: 'improved', author: 'damilare', text: 'One way out of the panel, in the preview bar, instead of two buttons saying the same thing' },
    ],
  },
  {
    date: '2026-10-16',
    title: 'Ask for Many',
    items: [
      { type: 'new', author: 'damilare', text: 'Request a whole list at once — one per line, one shared receipt' },
    ],
  },
  {
    date: '2026-10-15',
    title: 'One Voice',
    items: [
      { type: 'improved', author: 'damilare', text: 'The whole library now sets in BDO Grotesk, at two text sizes' },
    ],
  },
  {
    date: '2026-10-15',
    title: 'Room to Breathe',
    items: [
      { type: 'improved', author: 'damilare', text: 'The digest invite folds to one line until you have favorites' },
      { type: 'fixed', author: 'damilare', text: 'The last paletteless cards now show measured colors' },
    ],
  },
  {
    date: '2026-10-15',
    title: 'Weekly Taste Digest',
    items: [
      { type: 'new', author: 'damilare', text: 'Heart sites and get new arrivals matched to your taste, weekly' },
    ],
  },
  {
    date: '2026-10-15',
    title: 'Tags You Can Trust',
    items: [
      { type: 'new', author: 'damilare', text: 'Filter chips for dark, serif, dense and sparse — computed, not guessed' },
      { type: 'fixed', author: 'damilare', text: 'Retired the tags that matched most of the library' },
    ],
  },
  {
    date: '2026-10-15',
    title: 'Second UI Pass',
    items: [
      { type: 'new', author: 'damilare', text: 'Any open site has a Link button — the address bar restores the exact tab' },
      { type: 'improved', author: 'damilare', text: 'Search matches kind as well, counts live, and empty searches suggest shelves' },
      { type: 'improved', author: 'damilare', text: 'Requesting a site takes an email, and says what happens next' },
      { type: 'improved', author: 'damilare', text: 'Type specimens show the measured size and line-height' },
    ],
  },
  {
    date: '2026-10-15',
    title: 'Five New Shelves',
    items: [
      { type: 'new', author: 'damilare', text: 'The giant Product shelf splits five ways: AI, Developer, Work, Money, Consumer' },
    ],
  },
  {
    date: '2026-10-14',
    title: 'A Fuller Front Door',
    items: [
      { type: 'new', author: 'damilare', text: 'The panel opens on a real site now instead of an empty column' },
      { type: 'improved', author: 'damilare', text: 'The grid says what it is on first sight' },
      { type: 'improved', author: 'damilare', text: 'Small text is larger and easier to read everywhere' },
      { type: 'improved', author: 'damilare', text: 'Wide screens get three and four columns instead of two' },
    ],
  },
  {
    date: '2026-10-14',
    title: 'Faster Cards',
    items: [
      { type: 'improved', author: 'damilare', text: 'Cards load images at the size they render — the homepage carries a fifth of the weight' },
      { type: 'fixed', author: 'damilare', text: 'Animated thumbnails no longer play in the grid' },
    ],
  },
  {
    date: '2026-10-14',
    title: 'Motion on Hover',
    items: [
      { type: 'new', author: 'damilare', text: 'Cards play the real site in motion when you hover them' },
      { type: 'improved', author: 'damilare', text: 'First paint costs nothing extra — clips load only on hover' },
    ],
  },
  {
    date: '2026-10-14',
    title: 'Visual Neighbors',
    items: [
      { type: 'new', author: 'damilare', text: 'Every site has a Similar action — a grid of its closest visual neighbors' },
      { type: 'new', author: 'damilare', text: 'Blank captures no longer surface as each other’s neighbors' },
    ],
  },
  {
    date: '2026-10-14',
    title: 'Design Drift',
    items: [
      { type: 'new', author: 'damilare', text: 'Every site has a History tab — pick any two snapshots to see what changed' },
      { type: 'new', author: 'damilare', text: 'Sites that were genuinely redesigned now carry a Redesigned badge' },
      { type: 'new', author: 'damilare', text: 'The changelog reads one site at a time with a ?site= link' },
    ],
  },
  {
    date: '2026-10-14',
    title: 'Snapshots, Not Overwrites',
    items: [
      { type: 'new', author: 'damilare', text: 'Re-extracting a site keeps every previous snapshot instead of replacing it' },
      { type: 'improved', author: 'damilare', text: 'Tag filtering is paused while tags are reworked — two tags matched most of the library' },
      { type: 'fixed', author: 'damilare', text: 'The build no longer crashes when the database address is not set' },
    ],
  },
  {
    date: '2026-09-14',
    title: 'Fresh Link Previews',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Shared links kept showing the old artwork. The picture has a new address now' },
      { type: 'fixed', author: 'damilare', text: 'Dragging the changelog rail could catch a dot from the hidden one' },
    ],
  },
  {
    date: '2026-09-14',
    title: 'Everything Previews',
    items: [
      { type: 'improved', author: 'damilare', text: 'Every site in the library now previews live, at both breakpoints' },
      { type: 'improved', author: 'damilare', text: 'Nine sites were stuck showing a screenshot for no reason. Seven are live again' },
      { type: 'improved', author: 'damilare', text: 'Removed seven sites that render blank or will not load at all' },
    ],
  },
  {
    date: '2026-09-14',
    title: 'One Preview, Not Two',
    items: [
      { type: 'improved', author: 'damilare', text: 'Opening a site loaded it twice. Now it loads once' },
      { type: 'fixed', author: 'damilare', text: 'An off-screen copy of the panel could take down the preview you were watching' },
    ],
  },
  {
    date: '2026-09-14',
    title: 'Palette And Specimen',
    items: [
      { type: 'improved', author: 'damilare', text: 'Colours are drawn as one palette, each band sized by how much the site uses it' },
      { type: 'improved', author: 'damilare', text: 'Type specimens lead with the face, a pangram and its character set' },
      { type: 'fixed', author: 'damilare', text: 'A specimen now says when it is showing a fallback instead of the real font' },
      { type: 'fixed', author: 'damilare', text: 'A font that never loaded left its specimen almost invisible' },
      { type: 'fixed', author: 'damilare', text: 'A specimen no longer claims a fallback when the real face is available' },
      { type: 'improved', author: 'damilare', text: 'A slow site gets longer to arrive before the preview gives up on it' },
      { type: 'fixed', author: 'damilare', text: 'Specimens no longer sit near-invisible while their font is downloading' },
    ],
  },
  {
    date: '2026-09-14',
    title: 'Previews On Their Own Ground',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Live previews crashed on almost every site the moment they loaded' },
      { type: 'new', author: 'damilare', text: 'Previews now run on their own domain, walled off from the library' },
      { type: 'improved', author: 'damilare', text: 'A site that uses local storage no longer breaks its own preview' },
      { type: 'fixed', author: 'damilare', text: 'A hidden copy of the panel could tear down the preview you were watching' },
    ],
  },
  {
    date: '2026-09-13',
    title: 'Live Again',
    items: [
      { type: 'fixed', author: 'damilare', text: 'Live previews gave up after three seconds on almost every site' },
      { type: 'fixed', author: 'damilare', text: 'A script error inside a page no longer counts as a page that failed' },
      { type: 'fixed', author: 'damilare', text: 'The mobile preview showed a screenshot instead of the live site' },
      { type: 'fixed', author: 'damilare', text: 'A capture now stands in only when the live page will not load' },
    ],
  },
  {
    date: '2026-09-13',
    title: 'Only Sites That Show',
    items: [
      { type: 'improved', author: 'damilare', text: 'Removed 31 sites that would not render in the preview panel' },
      { type: 'improved', author: 'damilare', text: 'Every remaining card previews live or opens straight to its capture' },
      { type: 'fixed',    author: 'damilare', text: 'Ten sites were only failing because the audit tested them all at once' },
    ],
  },
  {
    date: '2026-09-11',
    title: 'Previews That Load',
    items: [
      { type: 'fixed',    author: 'damilare', text: 'Most sites showed \u201cThis page couldn\u2019t load\u201d in the preview. That was our bug, not theirs' },
      { type: 'fixed',    author: 'damilare', text: 'Others loaded but stayed blank, waiting on a request the preview was blocking' },
      { type: 'improved', author: 'damilare', text: 'Previews weigh 86% less. A capture is sized for the panel, not shipped whole' },
      { type: 'improved', author: 'damilare', text: 'Opening the same site twice no longer refetches the entire page' },
    ],
  },
  {
    date: '2026-09-11',
    title: 'Scrub the Rail',
    items: [
      { type: 'new',      author: 'damilare', text: 'Drag the changelog rail to scrub through releases. The date keeps up' },
      { type: 'fixed',    author: 'damilare', text: 'Scrolling back up left the rail sitting on a release you had already passed' },
      { type: 'improved', author: 'damilare', text: 'Arrow keys step through releases one at a time' },
    ],
  },
  {
    date: '2026-09-11',
    title: 'Less Admin',
    items: [
      { type: 'improved', author: 'damilare', text: 'Dropped the Figma capture pipeline. It produced a capture for none of 278 sites' },
      { type: 'fixed',    author: 'damilare', text: 'A nightly job recaptured the whole library to fill a column nothing ever wrote' },
      { type: 'improved', author: 'damilare', text: 'Dropped the Excel importer, the Mobbin seed list, and the share-image fallback' },
    ],
  },
  {
    date: '2026-09-10',
    title: 'Filed by Kind',
    items: [
      { type: 'improved', author: 'damilare', text: 'The library is filed by what kind of site it is, not by its customer\u2019s industry' },
      { type: 'fixed',    author: 'damilare', text: 'hex.inc, a brand and product studio, had been filed under E-commerce' },
      { type: 'improved', author: 'damilare', text: 'Product, Studio, Editorial, Company, Portfolio, Store, Venue, Event \u2014 in fixed order, not by size' },
      { type: 'fixed',    author: 'damilare', text: 'Three quarters of the shelf used to sit in SaaS or uncategorised' },
    ],
  },
  {
    date: '2026-09-10',
    title: 'Every Breakpoint',
    items: [
      { type: 'new',      author: 'damilare', text: 'Every site now has a real mobile capture, shot at phone width from the start' },
      { type: 'fixed',    author: 'damilare', text: 'Mobile captures were desktop pages squeezed to 390px, not the mobile layout' },
      { type: 'fixed',    author: 'damilare', text: 'Six sites showed their own share image in place of a screenshot' },
      { type: 'fixed',    author: 'damilare', text: 'Twelve mobile captures were blank, or empty files that loaded nothing' },
      { type: 'improved', author: 'damilare', text: 'Sites the live preview can never reach now open straight to their capture' },
      { type: 'fixed',    author: 'damilare', text: 'Two sites whose domains stopped resolving have been removed' },
    ],
  },
  {
    date: '2026-09-07',
    title: 'Dark Surfaces',
    items: [
      { type: 'improved', author: 'florence', text: 'Dark mode sits on a new surface ladder. Background, cards and popovers step apart' },
      { type: 'fixed',    author: 'florence', text: 'Muted text on dark was too faint to read. Every level is lighter now' },
      { type: 'improved', author: 'florence', text: 'Card hover is a fill, not a hard border. Softer in both themes' },
      { type: 'improved', author: 'florence', text: 'Sidebar categories sit tighter together' },
    ],
  },
  {
    date: '2026-09-01',
    title: 'Link Previews',
    items: [
      { type: 'improved', author: 'damilare', text: 'New artwork when the site is shared, replacing a card from March' },
      { type: 'fixed',    author: 'damilare', text: 'The site answered on two addresses at once. www now redirects to hitmanslibrary.xyz' },
    ],
  },
  {
    date: '2026-08-31',
    title: 'Legibility',
    items: [
      { type: 'fixed',    author: 'damilare', text: 'The site read as not secure. One card stored its image over http, and a single insecure image drops the padlock for the whole page. Scraped URLs are upgraded to https on the way out now, so it cannot come back' },
      { type: 'improved', author: 'damilare', text: 'Muted text was too faint to read. The lightest level measured 1.7:1 on white; every level now clears 4.5:1 in both themes' },
      { type: 'improved', author: 'damilare', text: 'Type scale up one step across the board — the smallest labels were 10px' },
      { type: 'fixed',    author: 'damilare', text: 'The rule above the corner links stopped in mid-air on About and Changelog. It follows the sidebar on the gallery and spans the page where there is none' },
    ],
  },
  {
    date: '2026-08-31',
    title: 'A Mark',
    items: [
      { type: 'new',      author: 'damilare', text: 'A mark for the library — three books on a shelf, one leaning' },
      { type: 'new',      author: 'damilare', text: 'The mark is the loading screen. Books arrive onto the shelf, hold, clear, repeat' },
      { type: 'new',      author: 'damilare', text: 'Right-click the logo — or long-press it on a phone — to copy or download it as SVG' },
      { type: 'improved', author: 'damilare', text: 'Favicon, touch icon and app icon are generated from the same geometry the site draws' },
    ],
  },
  {
    date: '2026-08-31',
    title: 'Navigation',
    items: [
      { type: 'fixed',    author: 'damilare', text: 'Request a site, About and Changelog were all hidden below 640px — a phone reached the gallery and nothing else' },
      { type: 'improved', author: 'damilare', text: 'About and Changelog sit in the bottom-left corner of the window, at every width. They list the pages you are not on' },
      { type: 'new',      author: 'damilare', text: 'A changelog minimap — one dot per release, grouped by month. In the gutter on desktop, under the nav on mobile' },
      { type: 'improved', author: 'damilare', text: 'Month markers on the changelog timeline, so a jump lands somewhere marked' },
      { type: 'fixed',    author: 'damilare', text: 'sort=top could be set from a bookmark but never cleared' },
    ],
  },
  {
    date: '2026-08-31',
    title: 'About',
    items: [
      { type: 'new',      author: 'damilare', text: 'An About page — how a spreadsheet of links became this' },
      { type: 'new',      author: 'damilare', text: 'Both signatures draw themselves when they scroll into view' },
      { type: 'new',      author: 'damilare', text: 'Hover the word spreadsheet to see the original sheet' },
      { type: 'improved', author: 'damilare', text: 'Changelog bylines show faces. Each line keeps an initial' },
    ],
  },
  {
    date: '2026-08-30',
    title: 'Preview Panel & Gallery',
    items: [
      { type: 'improved', author: 'florence', text: 'Detail panel reads Preview / Mobile / Colors / Type. Mobile is a tab now, not a toolbar sitting over the preview' },
      { type: 'improved', author: 'florence', text: 'Live link moved into the panel header, beside the domain' },
      { type: 'improved', author: 'florence', text: 'Sort moved beside the result count. Categories select one at a time' },
      { type: 'improved', author: 'florence', text: 'Presentation mode and the filter chip row removed' },
      { type: 'fixed',    author: 'florence', text: 'An empty screenshot retries at viewport size; the shared browser reconnects after a crash instead of poisoning every capture after it' },
      { type: 'improved', author: 'florence', text: 'Duplicate detection ignores trailing slashes and query strings' },
      { type: 'fixed',    author: 'damilare', text: 'The selected sort pill was near-white on near-white in dark mode — 1.02:1, unreadable' },
      { type: 'fixed',    author: 'damilare', text: 'Live previews gave up on any failed image. Only real script errors count now' },
    ],
  },
  {
    date: '2026-08-27',
    title: 'Photographed Too Early',
    description: 'A dozen cards in the library were pictures of preloaders. The sites behind them had extracted perfectly — full palettes, both typefaces, dozens of assets — because the document was there the whole time, sitting underneath a splash screen. Nothing that reads the page could have caught it. Only the pixels showed it.',
    items: [
      { type: 'fixed',    text: 'Capture now waits for a page to finish painting itself rather than to finish loading. joyco.studio was a flat blue panel with a logo on it, therawmaterials.com a cream rectangle and one hairline, datum.xyz an empty white page with a nav bar — all three had complete data behind them. The test is whether the frame is still getting busier: content arriving pushes it up, a preloader holds it flat and low, and two samples without a rise means the page has arrived. therawmaterials climbs through three stages over four seconds before it settles' },
      { type: 'improved', text: 'How busy a frame is gets measured by asking the JPEG encoder, not by decoding the image. A flat colour costs almost nothing to store and a painted page costs a great deal, so the length of the buffer is the answer already — which is what makes this affordable to do four or five times a second inside a serverless function' },
      { type: 'fixed',    text: 'A capture that comes back nearly empty is now retaken once. Walking a page can restart an intro, and a scroll-triggered reveal may not have run at all, so the second attempt is compared against the first and the busier frame wins. A site that really is that sparse keeps the picture it had' },
      { type: 'new',      text: 'A tool that re-photographs the sources whose stored capture is a picture of nothing much, judging a replacement on two measures: how much is in the frame overall, and how much of the first screenful is given over to a single flat colour. The second is what catches a hero caught mid-transition — busy further down the page, blank across the top, which the first measure scores as perfectly healthy' },
      { type: 'improved', text: 'Fourteen cards replaced. joyco.studio, datum.xyz, shuttle.zip, therawmaterials.com, eandco, naotofukasawa and lyannetonk were blank or splash frames; variant.ai, payjustnow and waabi.ai were caught mid-transition. One site, occupied.unadsgn.tw, has stopped answering altogether — its host resolves and then never responds, which is now recorded rather than left looking like a capture that failed' },
    ],
  },
  {
    date: '2026-08-26',
    title: 'A Picture of an Outage',
    description: 'A site that has gone down often still answers 200, and an outage notice extracts perfectly well — a background colour, a line of type, no images. The library had one studio’s card replaced with a photograph of their PHP error, and nothing in the pipeline could tell the difference.',
    items: [
      { type: 'fixed',    text: 'Extraction now refuses to write when a page renders nothing readable. newterritory.studio fell over behind a Kirby error page served with a 200, and a backfill run captured that error page and filed it as the studio’s design — because from the pipeline’s point of view it was a page, and it loaded. No typography, no assets and almost no colour is not a site with an unusual design; it is a page that did not render. The previous capture is kept and the reason recorded, since a stale picture of the real site beats a fresh picture of somebody’s stack trace. New Territory’s card has been put back' },
      { type: 'fixed',    text: 'Spotify Design was filed under design.spotify.com, which does not resolve and never has. The entry had no screenshot, which meant it was not in the gallery at all — it existed only as a row. Repointed at spotify.design, where it extracts 12 colours, both typefaces and 43 assets' },
      { type: 'improved', text: 'Assets no longer decide whether a site counts as broken. A canvas game and a WebGL studio site have nothing in the document to extract, and no number of re-attempts changes that — three of them were being queued nightly forever on the strength of a panel they can never fill. A site is complete when it can be seen, read for colour and read for type; an empty assets tab now explains itself rather than being treated as a failure' },
      { type: 'fixed',    text: 'Four sites added this morning, before the extraction fixes landed, were still holding what the old pipeline gave them. Re-running the backfill recovered Raycast (16 colours, 82 assets), Aside (14 colours, 72 assets), illoca (6 colours, 26 assets) and Sleep Well Creatives, whose screenshot had never been captured. 283 of the 284 sites in the library now render every panel they can' },
    ],
  },
  {
    date: '2026-08-26',
    title: 'The Wrong Document',
    description: 'Four faults with one shape: the extractor was reading somewhere other than where the site actually was. The wrong elements, the wrong frame, the wrong dimension, and — for three sites — a gallery query that hid them completely while every check reported them healthy.',
    items: [
      { type: 'fixed',    text: 'Background images were only ever looked for on a guessed list of tags — sections, headers, anything with class="hero". That list matches inline style attributes and little else, so a site that art-directs properly, with its imagery in a stylesheet, read as having no imagery at all. The document is now walked. cameronsworld.net is built from 335 CSS backgrounds and had been reporting zero' },
      { type: 'fixed',    text: 'Some sites keep their entire document inside a frame, and everything the extractor does was reading the top document only. Same-origin child frames are now read as well — including the about:blank kind, which inherits its parent origin and gets filled by script after load, and which had been skipped on the assumption it was empty. Going looking only happens when the main document comes up thin, so ordinary pages are never trawled and nobody else’s advertising ends up filed as a site’s design language' },
      { type: 'fixed',    text: 'Screenshots clamped their height against Chrome’s pixel ceiling but never their width, and the ceiling applies to both. A page measuring 11520 wide blew the budget no matter how short the clip was, and came back empty every time. Width is now clamped too — and a document much wider than its own viewport is treated as overflow rather than layout, because a rogue absolutely-positioned element or a carousel measured at full length is not what the page looks like to a visitor' },
      { type: 'fixed',    text: 'Three sites with complete colour, typography and asset data were missing from the gallery entirely. The gallery only shows sources that have a screenshot, but the check for damaged sites only counted the three panels — so a site with everything except a picture passed every test while being invisible. The screenshot is now part of what counts as complete, which is what it always was to anyone looking' },
    ],
  },
  {
    date: '2026-08-26',
    title: 'Asking For Things',
    description: 'Anyone can now ask for a site to be added. The interesting part is what happens before you submit: with 280-odd sites already here, the likeliest answer to "please add this" is that it is already in the library — so the form tries to give you that answer instead of taking your request.',
    items: [
      { type: 'new',      text: 'Request a site from the header, or from the moment it actually occurs to you — search for something that is not here, and the empty result offers to request the thing you just searched for, rather than making you type it a second time somewhere else' },
      { type: 'new',      text: 'The address resolves as you type it. If the site is already in the library the form stops being a form and becomes a link to it. If somebody has already asked, it says how many. If it is genuinely new, it shows you the site — name, preview image, favicon — so you can confirm it is the one you meant before asking' },
      { type: 'new',      text: 'stripe.com, https://www.Stripe.com/, and stripe.com/?utm_source=twitter are one site, not three. Addresses are reduced to a common form before anything is compared, so the duplicate check works on what people actually type and two people asking for the same site increments a count instead of filing a second request' },
      { type: 'new',      text: 'Your browser remembers what you asked for and checks back on it. There are no accounts, so without this the flow would end at "thanks" and you would never learn whether it worked. Reopen the form later and your requests are listed as pending, passed, or added — and if it was added, there is a link straight to it' },
      { type: 'new',      text: 'A review queue in admin, ordered by how many people asked. Approving runs the same extraction the manual add form uses — one path into the library rather than two that drift apart. A failed approval leaves the request pending, because that is something to retry rather than something to lose. Passing on a site remembers the decision, but a fresh request revives it' },
      { type: 'improved', text: 'Rate limiting, which the site had none of anywhere. It lives in the database rather than in memory, because each serverless instance has its own memory and loses it on every cold start — a counter held there would reset constantly and be trivially outrun. It also runs before an address is resolved rather than after, so a stream of invalid addresses cannot spend DNS lookups without spending quota. If the check itself fails it lets the request through: a limiter that takes the whole feature down with a database hiccup is the worse failure' },
    ],
  },
  {
    date: '2026-08-26',
    title: 'The Third That Never Worked',
    description: 'Eighty-eight of the 281 sites in the library showed no colours, no typography, or no assets — and because the gallery sorts newest first, almost every one of them was on the first screen. Eight separate faults, none of which announced itself. Plus a rebuilt sidebar, a type scale with somewhere to go, and a good deal less weight to carry.',
    items: [
      { type: 'fixed',    text: 'Typography was being written to a database column that does not exist. The insert raised an error every single time, and the error was caught and thrown away, so the failure was completely silent. Seventy-eight sites hold no typography at all because of one wrong column name' },
      { type: 'fixed',    text: 'Extraction gave a page fifteen seconds to go completely quiet on the network before it would read anything, and if that never happened it threw the whole attempt away. A site with analytics, a chat widget, or an open websocket never goes quiet — so the timeout fired, and everything fell back to scraping colours out of raw HTML. That produced one unusable row and no type or assets, which is exactly what 55 sites were left holding. Getting the page is now what has to succeed; a quiet network is waited for briefly and then stopped caring about' },
      { type: 'fixed',    text: 'Assets were being read from a page that was moving. The asset scan ran at the same moment as the screenshot capture, and the screenshot capture scrolls — so images that load lazily were still empty when they were measured and got discarded as tracking pixels, and the logo detector, which looks for something near the top of the page, was looking at a viewport that had already scrolled past the header. The page is now brought to a complete stop first, once, and everything reads from there' },
      { type: 'fixed',    text: 'Sites behind Cloudflare were written off before the browser was ever asked. A plain request runs first to collect the title and preview image, and a 403 from it ended the entire attempt — even though the headless browser renders those sites perfectly well. Stripe, Wise, Mercury, Revolut and Airwallex had all been sitting in the library with nothing extracted for this reason' },
      { type: 'fixed',    text: 'Any page whose source contained the word "blocked" anywhere in it — a CSS class, a variable name, a sentence of copy — was rejected as a bot wall. Real challenge pages are now identified by the machinery they actually carry' },
      { type: 'fixed',    text: 'Tall pages came back with no screenshot. The height was capped at 12,000 pixels, but captures run at double density, so Chrome was being asked for 24,000 — past the limit where it silently returns an empty image instead of an error. The cap is now derived from the density actually in use' },
      { type: 'fixed',    text: 'One unreadable colour value discarded an entire palette. The colour parser does not always fail politely — it can throw from inside itself — and that happened outside the code guarding it. A site with 136 extracted colours was recorded as having none' },
      { type: 'fixed',    text: 'Extraction failures have never actually been recorded. The statement that writes the reason gave the database no way to work out what type the message was, so it raised every time, and the error was silently discarded. The explanation shown when a site has no data was never being written in the first place' },
      { type: 'fixed',    text: 'The most common "brand colour" in the entire library was #0000EE — the blue Chrome paints unstyled links. Sites that never styled their links were having a browser default filed as their brand' },
      { type: 'improved', text: 'A failure in one extractor no longer takes the others down. Colours, typography and assets are each caught separately, so a site with awkward assets still yields its palette and its type' },
      { type: 'improved', text: 'Heading fonts are now found by looking for the largest visible text on the page rather than the first h1 — which missed every site that builds headings out of divs, and every site keeping a hidden h1 for search engines in a font nobody sees. Body font is whichever family covers the most of the page, not whatever the first paragraph happened to use. And a monospace font now has to prove it is monospaced by measuring itself, which stopped Stripe being recorded as setting its code in Söhne' },
      { type: 'improved', text: 'Assets now include CSS background images, the largest image in a srcset rather than whichever one the browser picked, and anything inside a shadow root — which is most component-driven sites of the last few years. Logo detection gained two more ways to find a mark' },
      { type: 'improved', text: 'The sidebar was the least designed surface on the page — a plain list of text with a 2px mark beside whichever row was selected, which read as a list with a pointer next to it rather than a row that was on. Selected rows now fill: a solid surface, full ink, one weight up. Losing the mark also frees the leading edge, so labels start where the padding says they do instead of after a rule holding its place whether or not it was visible. Rows sit taller, the gaps between them close up so the column reads as one thing, and the counts share a fixed right-aligned column so the digits line up down the list' },
      { type: 'improved', text: 'The type scale runs from 10px to 32px instead of from 10px to 14px. Five of its seven tiers used to sit inside a four-pixel range, which is close enough that a card title and a category label read as the same voice. There is now a display tier, a heading tier, and a size meant for actually reading prose' },
      { type: 'improved', text: 'The admin screens had been re-declaring the type scale by hand — forty-two separate hand-written sizes that duplicated tiers already in the system, and three that had no tier at all' },
      { type: 'improved', text: 'Waiting for webfonts before reading type. Fonts routinely arrive after a page first paints, and reading before they land reports the fallback — which is how sites with real typography were recorded as using Arial' },
      { type: 'new',      text: 'A backfill tool that re-runs extraction across every site the pipeline previously failed on, and marks anything still unrecoverable with an honest reason rather than leaving it looking merely empty' },
    ],
  },
  {
    date: '2026-08-18',
    title: 'Clicking Anywhere',
    description: 'Only the title text of a card was clickable — everywhere else, including the screenshot, did nothing. That, and an audit across seven widths from a 375px phone to a 1920px display.',
    items: [
      { type: 'fixed',    text: 'Clicking a card did nothing unless you hit the title text exactly. The whole card is meant to be one target, carried by an invisible layer stretched across it — but pressing any control scaled it slightly, and that scale made the title button the anchor for its own overlay, shrinking the target to the size of the title mid-press. The mouse then lifted somewhere the target no longer was, so the click dissolved. The opt-out meant to prevent this had been written as a weaker rule than the one it was overriding, so it never applied' },
      { type: 'fixed',    text: 'A tablet was the worst place to browse the library. The three-pane split opened at 768px, which left the grid 384px to work with and cut cards to 158px wide — titles ran six lines and no two cards were the same height. The split now waits for 1280px, so everything below it gets the mobile layout with more room rather than the desktop one crushed into it. A small laptop at 1024px went from two 222px cards — narrower than a phone gets — to two at 484px' },
      { type: 'fixed',    text: 'Card titles carried two instructions that both set how the element displays, and the wrong one won, so the one-line clamp never applied at all. Every title now truncates as intended, which is what finally made card heights uniform across a row' },
      { type: 'fixed',    text: 'The industry label was told to truncate and also told it could not shrink, which are contradictory — so instead of an ellipsis it overflowed and got sliced mid-word at the card edge. It reads "FINANCE", not "FINANC"' },
      { type: 'improved', text: 'Every control in the header was smaller than a fingertip: sort buttons 23px tall, the changelog link 17px. All of them now carry a 44px touch target while looking exactly as they did — the target grew, the design did not' },
      { type: 'new',      text: 'A skip link. With up to 128 cards loaded and two stops on each, reaching the grid by keyboard meant tabbing past everything else first' },
      { type: 'fixed',    text: 'Near-black colour swatches were invisible in dark mode, sitting on an almost-black background behind a hairline too faint to separate them. They have a real ring now' },
      { type: 'improved', text: 'The preloader was tuned for a two-column grid that no longer exists — it was fetching images the browser then reported as unused, while missing the one that actually anchored the page load. It now follows the layout it really has' },
    ],
  },
  {
    date: '2026-08-13',
    title: 'Every Interaction',
    description: 'A craft pass over every control in the app, against Emil Kowalski\'s design engineering principles. Most of this is meant to be felt rather than noticed.',
    items: [
      { type: 'new',      text: 'Nothing in the app confirmed a press. All 27 controls now scale to 0.97 on press over 140ms — the single biggest reason the interface read as unresponsive, no matter how fast it actually was' },
      { type: 'improved', text: 'Cards are too large to scale without looking cheap, so pressing one lights its border instead. The press registers through the whole card, wherever you hit it' },
      { type: 'fixed',    text: 'No hover state was gated to fine pointers, so tapping on a phone left cards zoomed and buttons lit long after you had moved on. Movement-bearing hover is now pointer-gated' },
      { type: 'improved', text: 'One easing curve was doing every job. Split into three: the signature curve for entering and leaving, symmetric acceleration for movement across the screen, and a plainer curve for hover and press that never overshoots' },
      { type: 'fixed',    text: 'Reduced motion was flattening every transition to 0.01ms, including the colour and opacity changes that tell you something responded. It now neutralises movement only, and keeps the feedback' },
      { type: 'improved', text: 'Keyboard-driven actions no longer animate: arrow keys through presentation mode and the detail tabs are repeated constantly, and animating them made every step feel like it lagged the key. Pointer and swipe navigation keep the motion' },
      { type: 'improved', text: 'The detail tab underline moved from 300ms to 200ms on a movement curve — it is clicked often enough that the old timing read as drag' },
      { type: 'fixed',    text: 'Two places used transition-all, animating layout properties off the GPU' },
    ],
  },
  {
    date: '2026-08-12',
    title: 'Filtering, Rebuilt',
    description: 'Filtering worked but did not feel like it. Two real bugs, and a pass on the language around them.',
    items: [
      { type: 'fixed',    text: 'Two quick category clicks both branched from the same URL snapshot, so the second silently dropped the first — picking SaaS then Finance left you with only Finance. Consecutive edits now compose' },
      { type: 'fixed',    text: 'Filtering left you where you were scrolled, so a new result set opened halfway down and read as though nothing had changed. Changing a filter returns you to the top; opening a site still does not move the page' },
      { type: 'fixed',    text: 'The sidebar All row was counting the filtered results, so selecting Finance made it read "All 13"' },
      { type: 'improved', text: 'Selected categories now carry a rule on the leading edge and go to full ink, instead of a background wash you had to look for. The rule holds its slot when inactive, so nothing shifts' },
      { type: 'new',      text: 'A filter bar above the grid shows everything currently applied — categories, tags and the search term as removable chips, with a result count and Clear all. Applied state used to be split between the sidebar, the header and a separate tag list' },
      { type: 'improved', text: 'Result sets crossfade with the grid height held, rather than the whole grid dropping to 40% opacity and the page collapsing between sets' },
      { type: 'fixed',    text: 'The favicon was v0\'s logo — the SVG shipped in the template was theirs, not ours. Rebuilt as the library\'s own hash mark, legible at 16px. Also dropped leftover v0 authorship metadata' },
    ],
  },
  {
    date: '2026-08-12',
    title: 'Locked Down, Server-Rendered, Linkable',
    description: 'A full audit pass. Every write endpoint now has real authentication, the proxy can no longer be pointed at internal hosts, the gallery ships as HTML instead of an empty shell, and every view you can reach has a URL you can send someone.',
    items: [
      { type: 'fixed',    text: 'Admin was a client-side illusion: the gate was a sessionStorage flag, so every write route — delete, extract, re-extract, bulk import, deduplicate, Figma backfill, mobile capture, element capture — was callable by anyone with curl. All of them now verify an HMAC-signed httpOnly session cookie server-side, with a bearer-token path for scripts' },
      { type: 'fixed',    text: 'The link proxy validated only that a URL started with http — it would happily fetch cloud metadata endpoints and internal hosts and hand back the response. It now resolves DNS and rejects loopback, link-local, private, CGNAT and multicast ranges, re-checking on every redirect hop' },
      { type: 'new',      text: 'The gallery is server-rendered: the grid, categories and counts arrive as HTML. Crawlers previously saw 141 characters of text on a library of 199 sites' },
      { type: 'new',      text: 'Every view has a URL — category, tag, search, sort and the open site all live in the query string, so views are shareable and the back button works. A ?site= link opens that site even when it sits outside the first page of results' },
      { type: 'new',      text: 'robots.txt, sitemap.xml and a web manifest, none of which existed; SVG favicon instead of a 28KB JPEG; filtered views are marked noindex so they stop competing with the index' },
      { type: 'fixed',    text: 'Tag filtering never worked — clicking a tag refetched with the tag silently dropped, so nothing changed. Tags now filter properly, stack with categories, and show as removable chips' },
      { type: 'fixed',    text: 'Titles were raw <title> tags: HTML entities rendered literally ("International Tax &amp; Legal") and brands repeated the domain right below them. Entities are decoded and echoed brand suffixes trimmed, but only when what remains still describes the page' },
      { type: 'fixed',    text: 'Broken thumbnails: some stored URLs kept their HTML entities and 404d; those are decoded on read. A new scripts/repair-screenshots.mjs finds sites whose screenshot uploaded as zero bytes (5 of 199) and re-extracts them' },
      { type: 'fixed',    text: 'Root cause of those empty screenshots: Chrome returns an empty buffer rather than an error when a page is too tall to encode, and the result was uploaded unchecked. Captures are now clamped to 12000px and an empty buffer is never uploaded. Three of the five recovered by falling back to the site OG image; the two that resist capture entirely (sarvam.ai, vap.studio) show their domain, as designed' },
      { type: 'improved', text: 'Search no longer replaces the grid with 32 skeletons on every keystroke — results stay put and dim while refetching, and out-of-order responses can no longer overwrite newer ones' },
      { type: 'improved', text: 'The preloader was a flat 2.1s block unrelated to loading, and it server-rendered on every route, so /changelog shipped a blank overlay reading 000. It now races the page with a 900ms ceiling, is client-only, and sits out entirely for reduced-motion visitors' },
      { type: 'improved', text: 'Cards: the visit link was invisible until hover, so touch users could never reach it — now always visible. Removed a link nested inside a role="button", and the five colour swatches announce as one palette instead of five hex codes' },
      { type: 'improved', text: 'List and category responses are cached at the edge instead of no-store on every request; sort is its own labelled row on mobile rather than sharing a scroll strip with categories' },
      { type: 'fixed',    text: 'Escape now closes the detail panel at every breakpoint, and the mobile focus trap no longer runs against a hidden sheet on desktop' },
    ],
  },
  {
    date: '2026-08-04',
    title: 'Design Language Refinement',
    description: 'Same character, sharper execution. The language now runs on a real system: a six-step type scale, four ink levels, three edge weights, one radius, one easing — swept across every surface. Plus a roomier inspector.',
    items: [
      { type: 'improved', text: 'Foundation tokens: ink levels (100/62/40/24) replace eleven ad-hoc text opacities; edge weights (70/50/30) replace four border treatments; 4px radius everywhere; one signature easing with four tokenized durations' },
      { type: 'improved', text: 'Type scale: micro 10px / meta 11px / ui 12px / body 13px / title 14px — nothing in the UI renders below 10px anymore (specimen footers were 7.5px)' },
      { type: 'new',      text: 'Roomier inspector: desktop split is now sidebar 2 / gallery 6 / panel 4 — specimens, palettes, and asset grids finally breathe; cards are wider at typical desktop widths (2-up, 3-up on very large screens)' },
      { type: 'new',      text: 'Press / to focus search (keycap hint in the field); panel load failures now offer Retry' },
      { type: 'improved', text: 'Panel tabs: sliding active underline (shared layout animation), legible 10px labels' },
      { type: 'improved', text: 'One spinner, one copy-feedback pattern (in-place check morph, no layout shift — export buttons no longer jump), one section-label treatment, one focus ring' },
      { type: 'improved', text: 'Calmer motion: scale-pop removed from panel content, card hover eased to 1.015 on the signature curve, all durations tokenized' },
      { type: 'improved', text: 'Skeleton cards now match real card geometry exactly; mobile filter pills returned to library materials (mono, tabular counts); sheet respects safe-area' },
      { type: 'improved', text: 'Presentation mode: white-alpha steps mirroring the ink system, keycap hints for pointer users, tokenized progress motion' },
      { type: 'fixed',    text: 'Type specimens: fade-in-up keyframe was never defined in globals — specimens could render invisible; now defined' },
      { type: 'fixed',    text: 'viewport themeColor now matches the real background tokens (#f7f7f5 / #0e0e0e)' },
      { type: 'fixed',    text: 'Removed dead components theme-toggle.tsx and typography-display.tsx; duplicate Google Fonts link on specimens' },
    ],
  },
  {
    date: '2026-08-03',
    title: 'Design Language Lift & Figma Tab Removed',
    description: 'Warmer, more refined UI across every surface — same density, better craft. Figma tab removed entirely.',
    items: [
      { type: 'improved', text: 'Design cards: subtler hover scale (1.02×), visit link replaced with a blurred pill that reveals on hover, metadata section has cleaner hierarchy — title in tight tracking, domain in 40% opacity mono, industry in uppercase caps' },
      { type: 'improved', text: 'Header title: "Hitman\'s Library" split so the apostrophe-s renders in font-light — intentional weight contrast, not a typo' },
      { type: 'improved', text: 'Sidebar: active category now uses bg-muted/70 instead of full bg-foreground inversion — less aggressive, more editorial' },
      { type: 'improved', text: 'Panel tabs: labels now uppercase with wider letter-spacing, 1.5px border indicator, slightly smaller icons — tighter and more refined' },
      { type: 'improved', text: 'Panel header: hostname uses tighter tracking, industry/tag shows as uppercase badge below' },
      { type: 'improved', text: 'Empty panel state: stale "figma" removed from hint text, type treatment more restrained' },
      { type: 'improved', text: 'Globals: 2.2% SVG fractal noise grain overlay on body — gives all surfaces a material, warm quality instead of flat digital feel' },
      { type: 'improved', text: 'Skeleton cards match the updated 3px border-radius of real cards' },
      { type: 'fixed',    text: 'Removed Figma tab entirely — panel-tabs, site-detail-panel updated; figma-tab.tsx deleted' },
    ],
  },
  {
    date: '2026-05-14',
    title: 'Designed States — No More Screenshot Crutches',
    description: 'Every "loading" and "blocked" state is now a proper designed UI — honest, intentional, and consistent with the design language. Screenshots are no longer used as automatic fallbacks when a live preview fails.',
    items: [
      { type: 'improved', text: 'Preview tab loading state: clean domain name + three staggered pulsing dots — no screenshot background while the iframe loads. What you see while loading matches what you\'ll see when it\'s ready' },
      { type: 'improved', text: 'Preview tab proxy-failed state: domain name + "Live preview unavailable" label + "Open site ↗" CTA. Honest about what\'s happening instead of silently showing a static screenshot as if it were live' },
      { type: 'improved', text: 'Presentation mode proxy-failed state: subtle dot-grid background, large domain name, industry label, color palette swatches, and a "Visit site ↗" link. Blocked sites now feel like reference cards, not broken frames' },
      { type: 'improved', text: 'Design card selected state: top accent line (2px) appears when a card is active — stronger visual signal that pairs with the brighter border' },
      { type: 'improved', text: 'Design card color swatches are slightly larger (14px) for better readability at a glance' },
      { type: 'improved', text: 'Empty panel state: "Select a site" now shows the list of available tabs (preview · colors · type · assets · figma) as a quiet visual hint of what\'s inside' },
    ],
  },
  {
    date: '2026-05-14',
    title: 'Figma Layers — Copy Any Site as Editable Layers',
    description: 'New "Layers" button in the Figma tab copies the full site as real Figma layers — text, shapes, and structure — not a flat screenshot. No plugin required.',
    items: [
      { type: 'new', text: 'Layers button in the Figma tab — opens the site in a capture window using Figma\'s own publicly-hosted capture.js script (the same tool that powers their AI integrations). Click "Copy to clipboard" in the toolbar that appears, then ⌘V in Figma to get fully editable text, shapes, and layout — not a rasterized PNG' },
      { type: 'new', text: 'Element selection in capture mode — the capture toolbar lets you select any component (nav, card, pricing section) instead of capturing the full page, so you can pull only what you need into Figma' },
    ],
  },
  {
    date: '2026-05-14',
    title: 'Performance & Design Polish',
    description: 'Faster perceived load across preview and presentation mode. Sharper visual hierarchy in the sidebar and detail panel.',
    items: [
      { type: 'improved', text: 'Presentation mode shows the site thumbnail immediately while the proxy iframe loads — navigating between sites now feels instant instead of flashing to black' },
      { type: 'improved', text: 'Presentation mode: added always-visible prev/next buttons to the bottom HUD — arrows are now immediately discoverable instead of requiring hover over the preview area' },
      { type: 'improved', text: 'Sidebar active category now has a left border accent — clearer visual signal for which filter is selected, especially when multiple industries are active' },
      { type: 'improved', text: 'Panel tabs: active tab label is now font-medium — stronger differentiation from inactive tabs at a glance' },
    ],
  },
  {
    date: '2026-05-14',
    title: 'Critical: App Crash on Site Preview',
    description: 'Fixed a root-cause bug that crashed the entire app when previewing certain sites.',
    items: [
      { type: 'fixed', text: 'Added sandbox attribute to all proxy iframes — the root cause of "Application error" crashes. The proxy serves external sites at the hitmanslibrary.xyz origin, so their JavaScript ran same-origin, letting any unhandled JS error in those sites fire window.onerror on the parent and trigger the Next.js error page. Sandboxing the iframes without allow-same-origin isolates errors to the iframe while keeping postMessage (used for proxy-failed signals and the Figma picker) fully functional.' },
    ],
  },
  {
    date: '2026-05-14',
    title: 'Presentation Mode Redesign & Touch Targets',
    description: 'Presentation mode rebuilt from the ground up with a minimal overlay HUD. Touch targets increased to 44px+ across the entire UI.',
    items: [
      { type: 'improved', text: 'Presentation mode: minimal overlay HUD — controls float at top-right and fade in after a beat so the first thing you see is the site, not chrome' },
      { type: 'improved', text: 'Presentation mode: nav arrows appear only on hover over the preview area, keeping the experience immersive when you\'re just watching' },
      { type: 'improved', text: 'Presentation mode: thin animated progress bar at the very top shows your position across the full collection at a glance' },
      { type: 'improved', text: 'Presentation mode: bottom HUD shows domain, industry, counter, and color palette in one compact row instead of two separate top/bottom bars' },
      { type: 'improved', text: 'Presentation mode: info row slides in the direction of navigation — left when going back, right when going forward — giving a physical sense of movement' },
      { type: 'new', text: 'Presentation mode: swipe left/right to navigate on touch devices — works on any phone or tablet without tapping arrows' },
      { type: 'improved', text: 'Header icon buttons increased from 32px to 36px — easier to tap accurately on touch screens' },
      { type: 'improved', text: 'Mobile category filter pills increased from 28px to 40px height — were consistently too small to tap without mis-tapping adjacent pill' },
      { type: 'improved', text: 'Sidebar filter rows increased to 36px — matches minimum recommended touch target for dense lists' },
      { type: 'improved', text: 'Detail panel action buttons (re-extract, close) increased from 32px to 36px' },
      { type: 'improved', text: 'Panel tabs increased from 40px to 44px height — meets Apple HIG minimum touch target recommendation' },
      { type: 'improved', text: 'Color copy button expanded to 28px minimum — was previously a 12px hit target from a 4px padding box' },
      { type: 'improved', text: 'Type specimen action icons (copy, Google Fonts link) increased from 24px to 32px' },
    ],
  },
  {
    date: '2026-05-14',
    title: 'Performance, Bug Fixes & Figma Tab',
    description: 'Fixed site-wide performance regression, wired the missing Figma tab, and patched several data display bugs.',
    items: [
      { type: 'fixed', text: 'Figma tab now appears in the detail panel — it was fully implemented but never wired into the panel tabs' },
      { type: 'improved', text: 'Replaced transition-all on all buttons and links with transition-colors — eliminates browser compositing cost across all CSS properties on every click target' },
      { type: 'fixed', text: 'Sidebar and mobile filter "All" count now shows the real total (e.g. 177) instead of the current page load (32)' },
      { type: 'fixed', text: 'Removed invalid workflow key from next.config.mjs that was generating startup warnings on every dev server boot' },
    ],
  },
  {
    date: '2026-05-14',
    title: 'TypeScript Bug Fixes',
    description: 'Full type-error sweep — zero TS errors across the entire codebase.',
    items: [
      { type: 'fixed', text: 'Created missing UI components: Label, Select, Badge, Tabs, ScrollArea, Textarea, Slider — many node and panel components were importing these non-existent files' },
      { type: 'fixed', text: 'Created missing lib/node-utils module — all node components importing getStatusColor() were silently broken at runtime' },
      { type: 'fixed', text: 'Node components now use correct @xyflow/react v12 NodeProps generic — NodeProps<FlowNode<DataType>> instead of NodeProps<DataType>' },
      { type: 'fixed', text: 'fetch() timeout option removed — not part of RequestInit; replaced with AbortController signal for proper 8s timeout on URL extraction' },
      { type: 'fixed', text: 'motion/react Variants type — AnimationGeneratorType now gets the spring transition type as a string literal (as const)' },
      { type: 'fixed', text: 'unknown → ReactNode errors in 6 node files — output conditions now use !! to guarantee boolean before &&' },
      { type: 'fixed', text: 'Missing CheckCircle import in excel-parser node' },
      { type: 'fixed', text: 'prompt-node onFocus handler accepts SyntheticEvent instead of MouseEvent' },
      { type: 'fixed', text: 'Implicit any on Slider onValueChange callbacks — destructured value now typed as number[]' },
      { type: 'fixed', text: 'Implicit any on forEach callbacks in browser-extraction.ts — all font string arrays now typed explicitly' },
    ],
  },
  {
    date: '2026-05-11',
    title: 'Accessibility, Polish & Code Health',
    description: 'Keyboard navigation, screen-reader labels, design-token alignment, and bundle cleanup from a full quality audit.',
    items: [
      { type: 'improved', text: 'Removed unused DesignBrowser component — eliminates dead code and reduces bundle' },
      { type: 'fixed', text: 'Type specimen sample text and glyphs now render at correct opacity — was using hsl() around an oklch token which browsers silently ignored' },
      { type: 'fixed', text: 'Design cards are now keyboard-navigable — Tab to reach, Enter or Space to open the detail panel' },
      { type: 'improved', text: 'Status colors (success, error, loading) now use design tokens — consistent across nodes, type specimens, figma tab, and changelog' },
      { type: 'improved', text: 'Consolidated to single icon library (@phosphor-icons) — removed lucide-react dependency' },
      { type: 'fixed', text: 'Search inputs now have accessible labels for screen readers via aria-label' },
      { type: 'fixed', text: 'Filter and sort buttons now announce their active/inactive state to screen readers via aria-pressed' },
      { type: 'fixed', text: 'Color swatch copy button now announces its action and value to screen readers' },
      { type: 'fixed', text: 'Re-extract button uses aria-label instead of title — now accessible to screen readers and keyboard users' },
      { type: 'fixed', text: 'Mobile detail sheet upgraded to native <dialog> with showModal() — gains proper focus trapping, Escape to close, and system backdrop' },
      { type: 'fixed', text: 'Presentation mode screenshot alt text now describes the site by name, not just domain' },
      { type: 'improved', text: 'Extracted shared NodeStatus component — eliminates duplicated status icon logic across all node components' },
      { type: 'fixed', text: 'Google Fonts stylesheet now only injected once per URL — prevents duplicate network requests when multiple type specimens share a font' },
      { type: 'fixed', text: 'Theme toggle button now announces the destination mode ("Switch to dark mode") rather than just "Toggle theme"' },
      { type: 'fixed', text: 'Preloader is now hidden from screen readers via aria-hidden — decorative counter is not meaningful content' },
      { type: 'fixed', text: 'Preloader setTimeout calls now properly cleaned up on unmount — eliminates potential state updates after component is removed' },
      { type: 'fixed', text: 'Color swatches on gallery cards now have role="img" and aria-label with the hex value for screen readers' },
      { type: 'improved', text: 'Replaced all spring/bounce easing (0.34,1.56,0.64,1) with ease-out-expo (0.22,1,0.36,1) — animations feel faster and more intentional' },
      { type: 'improved', text: 'Extracted DesignCard component and getDomain helper to their own files — reduces page.tsx by ~130 lines' },
      { type: 'improved', text: 'Assets tab checkerboard background now uses design tokens — adapts correctly to light and dark mode' },
      { type: 'improved', text: 'Preview tab screenshot image now uses loading="lazy" — deferred until the panel is actually viewed' },
      { type: 'improved', text: 'Re-extract and close icon buttons in the detail panel increased from 28px to 32px for easier touch activation' },
      { type: 'improved', text: 'Package name corrected from "ai-agent-builder" to "hitmans-library"' },
    ],
  },
  {
    date: '2026-05-11',
    title: 'Figma Native Paste, Thumbnail Fix & UI Polish',
    description: 'Copy any screenshot directly to your clipboard and paste into Figma without any plugin. All 177 site cards now show their own captured screenshots reliably.',
    items: [
      { type: 'new',      text: 'Figma tab — copy Desktop or Mobile screenshot as a PNG image, paste directly into Figma with ⌘V — no html.to.design plugin required' },
      { type: 'new',      text: 'Sort pills in header — New / Old / A–Z / Top (quality)' },
      { type: 'new',      text: 'Multi-select industry filters — hold multiple categories at once' },
      { type: 'new',      text: 'Card hover reveals a visit ↗ button without opening the detail panel' },
      { type: 'new',      text: 'Tags shown on gallery cards and in the detail panel header' },
      { type: 'new',      text: 'Detail panel hostname is now a direct link to the site' },
      { type: 'improved', text: 'All 177 thumbnails now use captured blob screenshots — eliminates blank cards from rate-limited external screenshot services' },
      { type: 'improved', text: 'Sidebar category counts now match exactly what the gallery shows' },
      { type: 'fixed',    text: 'Font 404 errors — removed dead @font-face declarations for missing SuisseIntl files' },
      { type: 'fixed',    text: 'Extraction error UI in Preview tab was never visible due to an impossible condition' },
      { type: 'fixed',    text: 'Re-extract could crash Colors/Type/Assets tabs by not normalizing null arrays' },
      { type: 'fixed',    text: 'Quality sort silently fell back to "newest" — now correctly sorts by extracted quality score' },
      { type: 'fixed',    text: 'SVG assets tab had an XSS vector from inline rendering of raw DB content' },
    ],
  },
  {
    date: '2026-04-06',
    title: 'Breakpoints, Full-Page Copy & Bug Fixes',
    description: 'Figma tab now lets you simulate any breakpoint and copy the full page. Stability fixes eliminate the client-side crash and missing site cards.',
    items: [
      { type: 'new',      text: 'Breakpoint selector in Figma tab — switch between Auto / 390 / 768 / 1440px and see the site respond live' },
      { type: 'new',      text: 'Full-page copy — one click captures the entire page as Figma layers, not just a single element' },
      { type: 'fixed',    text: 'Client-side exception on some sites — API error responses now handled gracefully, no more crash on load' },
      { type: 'fixed',    text: 'Site cards not visible — gallery query was referencing non-existent DB columns, now uses safe correlated subqueries' },
      { type: 'fixed',    text: 'Retina screenshots — desktop now captured at 2× DPR, mobile at 3×, with lazy-image scroll-through before capture' },
      { type: 'improved', text: 'Card image hover — CSS transition replaces motion.img for better performance and no layout shift' },
    ],
  },
  {
    date: '2026-04-05',
    title: 'Figma Element Picker & Live Preview',
    description: 'The Figma tab now shows the live site — hover to inspect, click any element to copy it to Figma instantly. Full-page copy is pre-loaded so it\'s immediate too.',
    items: [
      { type: 'new',      text: 'Element picker — hover any element to highlight it, click to copy directly to Figma' },
      { type: 'new',      text: 'Full-page Figma layers pre-loaded on tab open — copy is instant, no wait' },
      { type: 'new',      text: 'HTML proxy — loads any site inside the panel, even one whose X-Frame-Options would block it' },
      { type: 'new',      text: 'Live preview — embedded iframe replaces static screenshots entirely' },
      { type: 'new',      text: 'Figma tab — dedicated panel tab with auto-capture on first open' },
      { type: 'new',      text: 'Search input in header — search across all sites in real time' },
      { type: 'improved', text: 'Panel header redesigned — compact icon row for visit, re-extract, and close' },
      { type: 'improved', text: 'Preview simplified — responsive iframe with no desktop/mobile toggle needed' },
      { type: 'fixed',    text: 'Filter effect dep used JSON.stringify on every render — replaced with stable primitives' },
    ],
  },
  {
    date: '2026-04-02',
    title: 'Copy to Figma, Mobile Views & More',
    description: 'A batch of tools that make the library more actionable — export designs, capture mobile layouts, and send layers directly to Figma.',
    items: [
      { type: 'new',      text: 'Copy to Figma — paste any captured site as editable layers directly into Figma' },
      { type: 'new',      text: 'Mobile screenshots alongside desktop — captured at 390×844 during extraction' },
      { type: 'new',      text: 'Desktop / Mobile toggle in the preview tab' },
      { type: 'new',      text: 'Palette export — copy colors as CSS custom properties or Tailwind config in one click' },
      { type: 'new',      text: 'Bulk add — paste multiple URLs at once and watch them process in a live queue' },
      { type: 'new',      text: 'Preloader — 000→100 counter on first visit' },
      { type: 'improved', text: 'HEX and OKLCH values are now separately copyable from the colors tab' },
    ],
  },
  {
    date: '2026-04-01',
    title: 'UI Redesign & Sound',
    description: 'The whole interface got a quiet, high-contrast overhaul. Sound feedback added for copy and success actions.',
    items: [
      { type: 'improved', text: 'Full gallery layout redesign — cleaner grid, tighter type, better dark mode' },
      { type: 'new',      text: 'Subtle sound effects on copy and successful extraction' },
      { type: 'improved', text: 'Admin CMS — passcode protection and one-click duplicate removal' },
      { type: 'fixed',    text: 'Admin page was unscrollable due to a global overflow:hidden — resolved' },
    ],
  },
  {
    date: '2026-03-17',
    title: 'Performance, Polish & Mobile',
    description: 'Faster perceived load, better mobile interactions, and more color control.',
    items: [
      { type: 'new',      text: 'Skeleton loading on first page load and category filtering' },
      { type: 'new',      text: 'HEX / OKLCH format toggle on the colors tab' },
      { type: 'improved', text: 'Dark / light theme toggle — instant, no flash of wrong theme' },
      { type: 'improved', text: 'Category labels rewritten to better reflect actual design context' },
      { type: 'improved', text: 'Mobile sheet — safe-area insets and 44px touch targets throughout' },
      { type: 'fixed',    text: 'Prevented scroll chaining between preview panel and page body on mobile' },
      { type: 'fixed',    text: 'Edge case: achromatic and scientific-notation OKLCH values now parse correctly' },
    ],
  },
  {
    date: '2026-03-04',
    title: 'Real Screenshots',
    description: 'Cards now show actual screenshots of the captured site instead of color blocks.',
    items: [
      { type: 'new',      text: 'Live website screenshots displayed on every design card' },
      { type: 'improved', text: 'Switched to a reliable headless screenshot pipeline after testing multiple providers' },
    ],
  },
  {
    date: '2026-02-24',
    title: 'Copy Feedback & Social',
    description: 'Small interactions that make copying feel right.',
    items: [
      { type: 'new',      text: 'Copy feedback on color swatches — animated toast on click' },
      { type: 'new',      text: 'OG image and social meta for sharing the library' },
      { type: 'improved', text: 'Microinteractions across the UI following Emil Kowalski\'s principles' },
    ],
  },
  {
    date: '2026-02-23',
    title: 'Initial Launch',
    description: 'Hitman\'s Library ships. Extract, browse, and reference design systems from any URL.',
    items: [
      { type: 'new', text: 'Color palette extraction — brand colors with OKLCH values' },
      { type: 'new', text: 'Typography extraction — font families, roles, and Google Fonts links' },
      { type: 'new', text: 'Asset catalog — logos, icons, images discovered per site' },
      { type: 'new', text: 'Industry categorization for every captured site' },
      { type: 'new', text: 'Browse and search across your entire design library' },
      { type: 'new', text: 'Excel import for bulk seeding the library' },
    ],
  },
]

export default changelog
