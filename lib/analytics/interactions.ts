/**
 * Interactions analytics for admins (tracking list #32-36). Mirrors `overview()`
 * in `latest-glowup-channel/src/services/interactionsAnalyticsService.js`.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

type TapRow = { page: string; area: string; role: string; label: string; n: number }

/** For You reels on one kind of device. `people` are browsers that opened the feed. */
export interface ReelReport {
  people: number
  peopleOpened: number
  /** Listings opened, without the double taps. */
  opens: number
  zones: { zone: string; opens: number; share: number | null; people: number }[]
  /** Opened at least one listing by its title or details. */
  words: { people: number; share: number | null }
  doubleTaps: { total: number; people: number; share: number | null; moreThanOnce: number; onPicture: number }
  swipes: { opens: number; people: number; share: number | null; cancelled: number }
  /** Taps per square of the reel: 8 down, 5 across. */
  grid: number[][]
}

export interface InteractionsReport {
  days: number
  /** Missing from a backend older than the reels. */
  reels?: { touch: ReelReport; computer: ReelReport }
  taps: {
    totals: { taps: number; dead: number; rage: number; deadRate: number | null; rageRate: number | null }
    pages: { page: string; taps: number; dead: number; rage: number; frustration: number | null }[]
    top: TapRow[]
    dead: TapRow[]
    rage: TapRow[]
  }
  engagement: {
    totals: {
      listingShares: number
      listingSaves: number
      playlistShares: number
      playlistSaves: number
      playlistSubscribes: number
      creatorSubscribes: number
      subscribeVia: Record<string, number>
    }
    series: { day: string; shares: number; saves: number; subscribes: number }[]
    listings: { contentType: string; contentId: string; title: string; shares: number; saves: number }[]
    playlists: { playlistId: string; name: string; shares: number; saves: number; unsaves: number; subscribes: number; unsubscribes: number }[]
    creators: { creatorId: string; name: string; subscribes: number; unsubscribes: number }[]
  }
  plays: {
    stories: {
      plays: number
      completionRate: number | null
      medianFrames: number | null
      reached: { frame: number; share: number | null }[]
      dropAt: number | null
      byKind: { kind: string; plays: number; completionRate: number | null; medianFrames: number | null }[]
    }
    playlists: {
      visits: number
      visitsWithOpen: number
      openRate: number | null
      plays: number
      medianOpened: number | null
      completionRate: number | null
      depth: { position: number; share: number | null }[]
      top: { playlistId: string; name: string; length: number; plays: number; medianOpened: number | null; avgShareOpened: number }[]
    }
  }
}

export async function fetchInteractionsReport(days = 30): Promise<InteractionsReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/interactions?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as InteractionsReport
}

export const REEL_ZONE_LABELS: Record<string, string> = {
  picture: "Tapped the picture",
  title: "Tapped the title",
  text: "Tapped the details",
  button: "Tapped the button",
  swipe: "Swiped left",
  key: "Used the keyboard",
}

export const AREA_LABELS: Record<string, string> = {
  nav: "Navigation",
  header: "Header",
  footer: "Footer",
  sidebar: "Sidebar",
  dialog: "Pop-up",
  card: "Listing card",
  main: "Page",
  other: "Elsewhere",
}

export const STORY_KIND_LABELS: Record<string, string> = {
  digest: "Your digest",
  expiring: "Closing soon",
  category: "Category",
  other: "Other",
}

export const VIA_LABELS: Record<string, string> = {
  bell: "Bell switch",
  save: "Saving the playlist",
  creator: "Subscribing to the creator",
}
