/**
 * Platform-wide listing viewership and engagement over a window. Mirrors
 * `latest-glowup-channel/src/services/listingOverviewService.js`. Admin only.
 *
 * Unlike the per-listing table (capped at the newest 200), every figure here
 * covers every listing, and unique viewers count each person once.
 */

import ApiClient from "@/lib/api-client"
import type { ListingContentType } from "@/lib/analytics/listing-analytics"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export interface ListingOverview {
  days: number
  range: { start: string; end: string }
  totals: {
    views: number
    uniqueViewers: number
    signedInViewers: number
    guestViewers: number
    listingsViewed: number
    viewsPerViewer: number
    siteVisitors: number
    /** Share of site visitors who opened at least one listing. */
    viewerReach: number
    saves: number
    likes: number
    shares: number
    applyClicks: number
    applied: number
    /** (saves + likes + shares + apply clicks) / views */
    engagementRate: number
    saveRate: number
    likeRate: number
    applyClickRate: number
    /** applied / apply clicks */
    applyRate: number
  }
  /** Versus the window before; null when the earlier window had nothing. */
  change: { views: number | null; uniqueViewers: number | null; saves: number | null; applyClicks: number | null }
  allTime: { listings: number; views: number; saves: number; likes: number }
  daily: { date: string; views: number; uniqueViewers: number; saves: number; applyClicks: number }[]
  byType: {
    type: ListingContentType
    views: number
    uniqueViewers: number
    saves: number
    likes: number
    applyClicks: number
    saveRate: number
    applyClickRate: number
    engagementRate: number
  }[]
  bySource: { source: string; views: number }[]
  topListings: {
    contentType: ListingContentType
    contentId: string
    title: string
    provider: string | null
    live: boolean
    views: number
    uniqueViewers: number
    saves: number
    applyClicks: number
    applied: number
    saveRate: number
    applyClickRate: number
  }[]
}

export async function fetchListingOverview(days = 30): Promise<ListingOverview> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/listings/overview?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as ListingOverview
}
