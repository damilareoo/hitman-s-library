// Who is on the site in the last five minutes, for the dashboard's live count.
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { loadLive } from '@/lib/read/analytics'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  try {
    return NextResponse.json(await loadLive(), { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ online: 0, pages: [] }, { status: 500 })
  }
}
