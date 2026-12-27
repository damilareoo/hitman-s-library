// lib/db-fallback-scope.ts
// Creates the per-request scope lib/db-fallback.ts reads, once per isolate.
// Server-only: imported by the Worker entry (and tests), never by code a
// client bundle can reach, because node:async_hooks does not exist there.
import { AsyncLocalStorage } from 'node:async_hooks'
import { SCOPE_KEY, type FallbackScope } from './db-fallback'

const g = globalThis as unknown as Record<symbol, AsyncLocalStorage<FallbackScope> | undefined>
export const fallbackScope: AsyncLocalStorage<FallbackScope> = (g[SCOPE_KEY] ??= new AsyncLocalStorage<FallbackScope>())
