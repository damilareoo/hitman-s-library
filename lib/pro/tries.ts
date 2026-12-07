// lib/pro/tries.ts
//
// One free use of each Pro feature, per account, for good (pro_tries,
// migration 035). The first use claims the feature for one subject: a Refine
// query, or a site for History and Watch. That subject stays open; any other
// is locked. Pro members never spend a try.
import type { NeonQueryFunction } from '@neondatabase/serverless'
import { getSql } from '@/lib/db'
import { getEntitlement } from '@/lib/pro/entitlement'

export type TryFeature = 'refine' | 'history' | 'watch'
/** 'pro': a member. 'try': allowed on the free try. 'locked': the try went to something else. */
export type Access = 'pro' | 'try' | 'locked'

type Sql = NeonQueryFunction<false, false>

/**
 * Claim the try for this subject, or confirm it was already spent on it.
 * If the table can't be read (migration 035 not applied yet), it fails
 * closed: the feature stays locked as it was before tries existed, and
 * nothing else breaks.
 */
export async function claimTry(sql: Sql, userId: string, feature: TryFeature, subject: string): Promise<boolean> {
  try {
    const inserted = await sql`
      INSERT INTO pro_tries (user_id, feature, subject) VALUES (${userId}::uuid, ${feature}, ${subject})
      ON CONFLICT (user_id, feature) DO NOTHING RETURNING subject`
    if (inserted.length) return true
    const [row] = await sql`SELECT subject FROM pro_tries WHERE user_id = ${userId}::uuid AND feature = ${feature}`
    return row?.subject === subject
  } catch (err) {
    console.error('[pro_tries] claim failed', err)
    return false
  }
}

export interface AccessDeps { isPro: (userId: string) => Promise<boolean>; claim: (userId: string, feature: TryFeature, subject: string) => Promise<boolean> }

const defaultDeps = (): AccessDeps => {
  const sql = getSql()
  return { isPro: async u => (await getEntitlement(u)).pro, claim: (u, f, s) => claimTry(sql, u, f, s) }
}

export async function proAccess(userId: string, feature: TryFeature, subject: string, deps: AccessDeps = defaultDeps()): Promise<Access> {
  if (await deps.isPro(userId)) return 'pro'
  return (await deps.claim(userId, feature, subject)) ? 'try' : 'locked'
}

/** What each try was spent on, for /api/me: { refine: query, history: '415', ... }. Empty if unreadable, so sign-in never fails on it. */
export async function triesFor(sql: Sql, userId: string): Promise<Partial<Record<TryFeature, string>>> {
  try {
    const rows = await sql`SELECT feature, subject FROM pro_tries WHERE user_id = ${userId}::uuid`
    return Object.fromEntries(rows.map(r => [String(r.feature), String(r.subject)]))
  } catch (err) {
    console.error('[pro_tries] read failed', err)
    return {}
  }
}
