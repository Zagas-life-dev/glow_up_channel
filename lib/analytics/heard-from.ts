/**
 * "Where did you hear about UP?" analytics. Mirrors
 * `latest-glowup-channel/src/services/heardFromAnalyticsService.js`. Admin only;
 * exact counts, nothing folded.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export interface HeardFromSourceRow {
  key: string
  name: string
  total: number
  inWindow: number
  withLink: number
}

export interface HeardFromLinkRow {
  link: string
  /** Null for handles ("@upng") and anything that isn't a URL. */
  href: string | null
  source: string
  total: number
  inWindow: number
  lastAt: string | null
}

export interface HeardFromDetailRow {
  source: string
  text: string
  total: number
  inWindow: number
}

export interface HeardFromReport {
  days: number
  totals: { answered: number; answeredInWindow: number; signupsInWindow: number }
  sources: HeardFromSourceRow[]
  links: HeardFromLinkRow[]
  details: HeardFromDetailRow[]
  daily: { date: string; count: number }[]
}

export async function fetchHeardFromReport(days = 30): Promise<HeardFromReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/heard-from?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as HeardFromReport
}
