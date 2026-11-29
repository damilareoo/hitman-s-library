// app/api/a/route.ts
// Our own visit counter (lib/beacon/ingest.ts). On the live site the Worker
// answers /api/a before Next loads; this route serves it under `next dev` and
// anywhere the Worker entry is not in front. The short path keeps it off
// ad-block lists that catch /analytics and /collect.
import { ingest } from '@/lib/beacon/ingest'

// guard: none — every visitor's browser sends this; origin-checked, bot-filtered, size-capped, insert-only
export async function POST(req: Request) {
  return ingest(req)
}
