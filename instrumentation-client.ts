import posthog from 'posthog-js'
import { startCounting } from '@/lib/beacon/client'

const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST

if (!projectToken || !host) {
  const missingVariable = !projectToken
    ? 'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN'
    : 'NEXT_PUBLIC_POSTHOG_HOST'

  // A warning, never a throw: a throw here stops the whole app from starting,
  // which made `next dev` unusable without a PostHog key.
  console.warn(`[posthog] ${missingVariable} is not configured, so PostHog is off; our own counter still runs`)
} else {
  posthog.init(projectToken, {
    api_host: host,
    defaults: '2026-01-30',
    capture_exceptions: true,
    debug: process.env.NODE_ENV === 'development',
  })
}

// Our own counter (lib/beacon/client.ts): page views and outbound visits.
startCounting()
