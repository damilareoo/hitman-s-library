// lib/search/handle.ts
// GET /api/search/pro: signed in → Pro or the free try → a real query →
// ranked ids. Locked: how many sites matched, so the offer can say so. Never cached.
import { NO_STORE, problem } from '@/lib/auth/request'
import type { Access } from '@/lib/pro/tries'
import { parseSearchQuery, searchIndex, type SearchEntry } from './search'

export interface SearchDeps {
  user: (req: Request) => Promise<{ id: string; cookies: string[] } | null>
  /** Pro, the free try (spent on this query), or locked. */
  access: (userId: string, subject: string) => Promise<Access>
  index: () => Promise<SearchEntry[]>
}

/** The same search in any order of parameters is the same subject. */
export const searchSubject = (params: URLSearchParams) =>
  [...params].sort(([a, x], [b, y]) => (a + x < b + y ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('&').slice(0, 500)

function json(body: unknown, cookies: string[], status = 200) {
  const headers = new Headers({ 'content-type': 'application/json', ...NO_STORE })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(JSON.stringify(body), { status, headers })
}

export async function handleProSearch(req: Request, deps: SearchDeps): Promise<Response> {
  const me = await deps.user(req)
  if (!me) return problem(401, 'signed-out')
  const params = new URL(req.url).searchParams
  const q = parseSearchQuery(params)
  if (q.empty) return problem(400, 'empty-query', me.cookies)
  const access = await deps.access(me.id, searchSubject(params))
  const ids = searchIndex(await deps.index(), q).slice(0, 200)
  if (access === 'locked') return json({ error: 'pro', total: ids.length }, me.cookies, 402)
  return json({ ids, total: ids.length, ...(access === 'try' ? { trial: true } : {}) }, me.cookies)
}
