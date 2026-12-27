// app/api/trends/route.ts
// The trends report. Pro members get all of it; everyone else gets the
// three headline trends, each with its evidence and a few sites using it.
import { NextResponse } from 'next/server'
import { currentUser, NO_STORE } from '@/lib/auth/request'
import { getEntitlement } from '@/lib/pro/entitlement'
import { trendsCached } from '@/lib/trends/load'
import { highlights } from '@/lib/trends/highlights'

export async function GET(req: Request) {
  try {
    const [t, me] = await Promise.all([trendsCached(), currentUser(req)])
    const pro = me ? (await getEntitlement(me.user.id)).pro : false
    // Everyone gets the three headline trends, each with its evidence; the
    // full report (every face and colour, with sites) is Pro.
    const body = pro
      ? { pro: true, highlights: highlights(t), ...t }
      : { pro: false, highlights: highlights(t), recentCount: t.recentCount, earlierCount: t.earlierCount }
    return NextResponse.json(body, { headers: NO_STORE })
  } catch (err) {
    console.error('[GET /api/trends]', err)
    return NextResponse.json({ error: 'unavailable' }, { status: 500, headers: NO_STORE })
  }
}
