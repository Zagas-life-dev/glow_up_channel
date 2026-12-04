/**
 * Share-link analytics for admins. Mirrors `overview()` in
 * `latest-glowup-channel/src/services/shareLinkService.js`.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export interface SharesReport {
  days: number
  /** Members who shared at least once in the window. */
  sharers: number
  /** Sign-ups whose first share link came from a member. */
  memberReferredSignups: number
  /** memberReferredSignups / sharers. */
  kFactor: number
  signupsTotal: number
  /** Percent of all sign-ups that came through any share link. */
  referredShare: number
  shares: { channel: string; family: string; shares: number }[]
  opens: { channel: string; opens: number }[]
  signups: { channel: string | null; family: string | null; n: number }[]
  playlists: { signups: number; top: { playlistId: string; name?: string; signups: number }[] }
  topSharers: { userId: string; name: string; signups: number }[]
}

export async function fetchSharesReport(days = 30): Promise<SharesReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/share-links/overview?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as SharesReport
}

export const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  x: "X",
  ig_story: "IG Story",
  telegram: "Telegram",
  copy: "Copied link",
  native: "Share menu",
  other: "Other",
  unknown: "Unknown",
}

export const channelLabel = (c: string | null | undefined) => (c ? CHANNEL_LABELS[c] ?? c : "Unknown")

/** One row per channel: shares made, unique opens, sign-ups. Busiest first. */
export function channelRows(r: SharesReport) {
  const rows = new Map<string, { channel: string; shares: number; opens: number; signups: number }>()
  const row = (c: string | null | undefined) => {
    const key = c || "unknown"
    if (!rows.has(key)) rows.set(key, { channel: key, shares: 0, opens: 0, signups: 0 })
    return rows.get(key)!
  }
  for (const s of r.shares) row(s.channel).shares += s.shares
  for (const o of r.opens) row(o.channel).opens += o.opens
  for (const s of r.signups) row(s.channel).signups += s.n
  return [...rows.values()].sort((a, b) => b.opens - a.opens || b.shares - a.shares)
}
