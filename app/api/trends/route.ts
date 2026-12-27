// app/api/trends/route.ts
// The trends report. Pro members get all of it; everyone else gets the
// three headline trends, each with its evidence and a few sites using it.
import { NextResponse } from 'next/server'
import { currentUser, NO_STORE } from '@/lib/auth/request'
import { getEntitlement } from '@/lib/pro/entitlement'
import { trendsCached } from '@/lib/trends/load'
import { highlights } from '@/lib/trends/highlights'
import { movers } from '@/lib/trends/movers'

export async function GET(req: Request) {
  try {
    const [t, me] = await Promise.all([trendsCached(), currentUser(req)])
    const pro = me ? (await getEntitlement(me.user.id)).pro : false
    // Everyone gets the three headline trends, each with its evidence; the
    // rest of the issue (the faces and colours that moved most) is Pro.
    const h = highlights(t)
    const report = movers(t, h)
    const head = { highlights: h, recentCount: t.recentCount, earlierCount: t.earlierCount, census: t.census, firstAt: t.firstAt }
    // Non-members see the index's first line in each column, then the Pro card.
    const preview = {
      fonts: [...report.fonts.rising, ...report.fonts.falling].slice(0, 1),
      hues: [...report.hues.rising, ...report.hues.falling].slice(0, 1),
    }
    const body = pro ? { pro: true, ...head, report } : { pro: false, ...head, preview }
    return NextResponse.json(body, { headers: NO_STORE })
  } catch (err) {
    console.error('[GET /api/trends]', err)
    return NextResponse.json({ error: 'unavailable' }, { status: 500, headers: NO_STORE })
  }
}
