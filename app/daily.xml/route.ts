// app/daily.xml/route.ts
// RSS of the daily site spotlights: hitmanslibrary.xyz/daily.xml. One item per
// day, released at 09:00 Lagos time, newest first. Each item carries the plate
// (4:5 as the enclosure, 16:9 as a second media:content), the X caption, alt
// text and the tracked link. For the bot that posts for @hitmanslibrary.
import { loadDailyPosts, released, releaseTime, imageUrl } from '@/lib/read/daily-posts'

export const dynamic = 'force-dynamic'

const HOME = 'https://hitmanslibrary.xyz'
const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// The X caption ends with the link; the link is its own element here.
const text = (caption: string, link: string) => caption.replace(link, '').trim()

export async function GET() {
  let posts
  try {
    posts = released(await loadDailyPosts(), Date.now())
  } catch {
    // Never serve an empty feed: a bot would read it as "nothing to post".
    return new Response('daily feed unavailable', { status: 503, headers: { 'retry-after': '600', 'cache-control': 'no-store' } })
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
<title>Hitman's Library, daily</title>
<link>${HOME}</link>
<atom:link href="${HOME}/daily.xml" rel="self" type="application/rss+xml"/>
<description>One site a day from Hitman's Library, with its colours and type.</description>
<language>en</language>
${posts.map(p => {
  const portrait = imageUrl(p.images.portrait)
  const wide = imageUrl(p.images.wide)
  return `<item>
<title>${x(p.title)}</title>
<link>${x(p.link)}</link>
<guid isPermaLink="false">hitmanslibrary-daily-${x(p.date)}-${x(p.site)}</guid>
<pubDate>${new Date(releaseTime(p.date)).toUTCString()}</pubDate>
<description>${x(text(p.caption_x, p.link))}</description>
<content:encoded>${x(text(p.caption_long, p.link))}</content:encoded>
<enclosure url="${x(portrait)}" type="image/jpeg" length="0"/>
<media:content url="${x(portrait)}" medium="image" type="image/jpeg" width="2160" height="2700"><media:description>${x(p.alt)}</media:description></media:content>
<media:content url="${x(wide)}" medium="image" type="image/jpeg" width="3200" height="1800"><media:description>${x(p.alt)}</media:description></media:content>
</item>`
}).join('\n')}
</channel>
</rss>
`
  return new Response(body, {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'cache-control': 'public, s-maxage=600, stale-while-revalidate=3600',
    },
  })
}
