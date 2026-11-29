'use client'

// Page speed, measured in each visitor's browser (LCP, INP, CLS, FCP, TTFB)
// and sent to our own counter, the way Cloudflare's and Vercel's Speed
// Insights collect it. Next already ships the measuring code; this only reports.
import { useReportWebVitals } from 'next/web-vitals'
import { vital } from '@/lib/beacon/client'

export function WebVitals() {
  useReportWebVitals(vital)
  return null
}
