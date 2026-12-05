/**
 * Discovery analytics for admins. Mirrors `overview()` in
 * `latest-glowup-channel/src/services/discoveryAnalyticsService.js`.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

type Listing = { contentType: string; contentId: string; title?: string }

export interface DiscoveryReport {
  days: number
  scroll: {
    page: string
    views: number
    medianDepth: number | null
    reached25: number
    reached50: number
    reached75: number
    reachedEnd: number
    medianCards: number | null
  }[]
  cards: {
    totals: { impressions: number; clicks: number; ctr: number | null }
    surfaces: { surface: string; impressions: number; clicks: number; ctr: number | null }[]
    topListings: (Listing & { impressions: number; clicks: number; ctr: number | null })[]
    overlooked: (Listing & { impressions: number; clicks: number; ctr: number | null })[]
  }
  dwell: {
    views: number
    medianMs: number | null
    readShare: number | null
    byType: { contentType: string; views: number; medianMs: number | null }[]
    longest: (Listing & { views: number; medianMs: number; readShare: number })[]
    shortest: (Listing & { views: number; medianMs: number; readShare: number })[]
  }
  search: {
    searches: number
    distinctQueries: number
    zeroRate: number | null
    clickRate: number | null
    medianFirstClick: number | null
    topQueries: { q: string; searches: number; avgResults: number; zeroRate: number; clickRate: number }[]
    zeroResultQueries: { q: string; searches: number; avgResults: number; zeroRate: number; clickRate: number }[]
    unclicked: { q: string; searches: number; avgResults: number; zeroRate: number; clickRate: number }[]
    filters: { filter: string; uses: number }[]
    tabs: { tab: string; searches: number }[]
  }
  interest: {
    members: number
    topTags: { tag: string; label: string; facet: string; members: number; strong: number; weight: number }[]
    byFacet: Record<string, { tag: string; label: string; members: number; strong: number; weight: number }[]>
    byType: { contentType: string; members: number; weight: number }[]
  }
}

export async function fetchDiscoveryReport(days = 30): Promise<DiscoveryReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/discovery?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as DiscoveryReport
}

export const SURFACE_LABELS: Record<string, string> = {
  feed: "For You feed",
  search: "Search results",
  listing: "Listing pages",
  playlist: "Playlists",
  story: "Stories",
  profile: "Profiles",
  related: "On another listing",
  other: "Elsewhere",
}

export const FACET_LABELS: Record<string, string> = {
  type: "Category",
  industry: "Industry",
  skill: "Skill",
  level: "Level",
  format: "Format",
  work: "Work style",
  community: "Community",
}

export const TYPE_PATH: Record<string, string> = { opportunity: "opportunities", job: "jobs", event: "events", resource: "resources" }
export const TYPE_LABEL: Record<string, string> = { opportunity: "Opportunities", job: "Jobs", event: "Events", resource: "Resources" }

/** Seconds as "1 m 20 s" or "45 s". */
export function duration(ms: number | null | undefined): string {
  if (ms == null) return "—"
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} s`
  return `${Math.floor(s / 60)} m ${String(s % 60).padStart(2, "0")} s`
}
