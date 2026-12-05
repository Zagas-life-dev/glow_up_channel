/**
 * Listing journey analytics for admins (tracking list #28-31). Mirrors
 * `overview()` in `latest-glowup-channel/src/services/journeyAnalyticsService.js`.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

type Listing = { contentType: string; contentId: string; title?: string }
type FunnelRow = {
  opened: number
  saved: number
  applyClicks: number
  returned: number
  saveRate: number | null
  applyRate: number | null
  returnRate: number | null
}

export interface JourneyReport {
  days: number
  funnel: {
    totals: FunnelRow
    byType: (FunnelRow & { contentType: string })[]
    medianAwayMs: number | null
    backWithinHour: number | null
  }
  unopened: {
    saves: number
    neverReopened: number
    share: number | null
    afterDays: number
    byType: { contentType: string; saves: number; neverReopened: number; share: number | null }[]
    top: (Listing & { saves: number })[]
    reminders: { sent: number; opened: number; openRate: number | null }
  }
  partners: {
    hosts: { host: string; clicks: number; applyClicks: number; people: number; listings: number; returnRate: number | null }[]
    organisations: { organisation: string; listings: number; opened: number; applyClicks: number; clickThrough: number | null }[]
  }
  expired: {
    listingVisits: number
    expiredVisits: number
    share: number | null
    stayedShare: number | null
    byState: { state: "expired" | "hidden" | "gone"; visits: number }[]
    bySource: { medium: string; source: string; visits: number; share: number | null }[]
    top: (Listing & { title: string; state: "expired" | "hidden" | "gone"; visits: number; lastVisit: string; topSource: string })[]
  }
}

export async function fetchJourneyReport(days = 30): Promise<JourneyReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/journey?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as JourneyReport
}

export const STATE_LABELS: Record<string, string> = {
  expired: "Closed",
  hidden: "Taken down",
  gone: "Removed",
}

/** "40 s", "12 min", "3 h 05 min". */
export function awayTime(ms: number | null | undefined): string {
  if (ms == null) return "—"
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`
}
