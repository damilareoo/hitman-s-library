// lib/edge/head.ts
//
// HEAD asks for a page's headers without its body. Link checkers, uptime
// monitors and some crawlers use it to see whether a page exists. The Worker
// and Next only handle GET properly, so a HEAD fell through and came back 503,
// which reads as "site down". Answer it as the GET it stands for, then drop
// the body: same status, same headers, cached the same way.

/** The GET a HEAD request stands for, or null for any other method. */
export function headAsGet(request: Request): Request | null {
  return request.method === 'HEAD' ? new Request(request, { method: 'GET' }) : null
}

/** The GET's answer with its body dropped, as a HEAD answer must be. */
export function withoutBody(res: Response): Response {
  // Nothing will read the body: cancel it so the stream is released.
  res.body?.cancel().catch(() => {})
  return new Response(null, { status: res.status, statusText: res.statusText, headers: res.headers })
}
