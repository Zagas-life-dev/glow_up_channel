/**
 * Playlist analytics. Mirrors
 * `latest-glowup-channel/src/services/playlistAnalyticsService.js`.
 *
 * Counting, all one per person per playlist per UTC day:
 *   impressions          the card was on screen in Discover ("Seen")
 *   views                the playlist was opened ("Opened")
 *   visitsWithItemOpen   a visit that opened at least one item
 *   itemOpens            items opened (one per person per item per day)
 * The owner's and collaborators' own visits never count.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export interface PlaylistTotals {
  views: number
  uniqueViewers: number
  signedInViewers: number
  guestViewers: number
  playlistsViewed: number
  impressions: number
  visitsWithItemOpen: number
  shares: number
  itemOpens: number
  itemOpeners: number
  likes: number
  saves: number
  unsaves: number
  openRate: number
  clickThroughRate: number
  saveRate: number
  engagementRate: number
}

export interface PlaylistChange {
  views: number | null
  uniqueViewers: number | null
  saves: number | null
  visitsWithItemOpen: number | null
}

export interface PlaylistDay {
  date: string
  views: number
  impressions: number
  clicks: number
  shares: number
  saves: number
  likes: number
}

export interface PlaylistSharing {
  links: number
  opens: number
  signups: number
  byChannel: { channel: string; links: number; opens: number; signups: number }[]
}

export interface PlaylistOverview {
  days: number
  range: { start: string; end: string }
  totals: PlaylistTotals & { playlistsCreated: number; publicPlaylists: number; allPlaylists: number }
  change: PlaylistChange
  daily: PlaylistDay[]
  bySource: { source: string; views: number }[]
  sharing: PlaylistSharing
  topPlaylists: {
    playlistId: string
    name: string
    isPublic: boolean
    owner: string | null
    ownerId: string | null
    itemCount: number
    views: number
    uniqueViewers: number
    impressions: number
    openRate: number
    visitsWithItemOpen: number
    clickThroughRate: number
    itemOpens: number
    shares: number
    likes: number
    saves: number
  }[]
}

export interface PlaylistReport {
  playlist: { _id: string; name: string; isPublic: boolean; itemCount: number; createdAt: string | null }
  days: number
  range: { start: string; end: string }
  totals: PlaylistTotals
  change: PlaylistChange
  allTime: {
    views: number
    impressions: number
    visitsWithItemOpen: number
    shares: number
    saves: number
    likes: number
    uniqueViewers: number
  }
  daily: PlaylistDay[]
  bySource: { source: string; views: number }[]
  sharing: PlaylistSharing
  topItems: {
    contentType: string
    contentId: string
    title: string
    stillInPlaylist: boolean
    opens: number
    uniqueOpeners: number
  }[]
}

async function getJson<T>(path: string): Promise<T> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}${path}`)
  const json = await response.json().catch(() => null)
  if (!response.ok || !json?.success) {
    const err = new Error(json?.message || "Request failed") as Error & { status?: number }
    err.status = response.status
    throw err
  }
  return json.data as T
}

export const fetchPlaylistOverview = (days = 30) =>
  getJson<PlaylistOverview>(`/api/analytics/playlists/overview?days=${days}`)

export const fetchPlaylistReport = (playlistId: string, days = 30) =>
  getJson<PlaylistReport>(`/api/analytics/playlists/${encodeURIComponent(playlistId)}?days=${days}`)

export const VIEW_SOURCE_NAMES: Record<string, string> = {
  in_app: "Inside UP",
  shared_link: "Shared link",
  direct_link: "Direct link",
  unknown: "Unknown",
}

export const num = (n: number) => n.toLocaleString()
/** "1 person", "3 people". */
export const count = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`
export const pct = (r: number) => `${(r * 100).toFixed(r > 0 && r < 0.1 ? 1 : 0)}%`
export const changeHint = (c: number | null) =>
  c === null ? "Nothing earlier to compare" : `${c >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(c * 100))}% vs previous period`
