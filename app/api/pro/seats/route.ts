// app/api/pro/seats/route.ts
// Founding lifetime seats still open, for the Pro offer that opens beside a
// locked control. Anonymous, and edge-cached like other API reads
// (lib/edge/edge-cache.ts), so a count can lag by up to half an hour; checkout
// refuses a sold-out lifetime on its own count (lib/bachs/checkout.ts).
import { getSql } from '@/lib/db'
import { lifetimeSeatsLeft } from '@/lib/pro/lifetime'

export async function GET() {
  try {
    const left = await lifetimeSeatsLeft(getSql())
    return Response.json({ left }, { headers: { 'Cache-Control': 'public, max-age=300' } })
  } catch (err) {
    console.error('[GET /api/pro/seats]', err)
    // Not a 200, so it's never cached; the offer shows lifetime without a count.
    return Response.json({ left: null }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
