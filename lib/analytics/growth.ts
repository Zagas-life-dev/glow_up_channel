/** Admin Growth data (backend services/growthAnalyticsService.js). */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export interface GrowthTotals {
  visitors: number
  newVisitors: number
  returningVisitors: number
  signups: number
  signupRate: number | null
}

export interface GrowthChannel {
  channel: string
  newVisitors: number
  signups: number
  signupRate: number | null
  signupShare: number | null
  d7Rate: number | null
  d7Eligible: number
}

export interface GrowthReport {
  range: { days: number; from: string; to: string }
  totals: { current: GrowthTotals; previous: GrowthTotals }
  channels: GrowthChannel[]
}

export async function fetchGrowth(days = 30): Promise<GrowthReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/growth?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as GrowthReport
}

/** Minimum new visitors before a channel's sign-up rate is worth comparing. */
export const MIN_FOR_RATE = 20

/**
 * One-line takeaways: the channel that brings the most sign-ups, the one that
 * turns visitors into sign-ups best, and the one whose people stay best.
 */
export function growthTakeaways(channels: GrowthChannel[]): string[] {
  const out: string[] = []
  const tracked = channels.filter((c) => c.channel !== "Before tracking")
  const most = [...tracked].sort((a, b) => b.signups - a.signups)[0]
  if (most && most.signups > 0) {
    out.push(`${most.channel} brings the most sign-ups (${most.signups.toLocaleString()}${most.signupShare != null ? `, ${Math.round(most.signupShare * 100)}% of all` : ""}).`)
  }
  const rated = tracked.filter((c) => c.newVisitors >= MIN_FOR_RATE && c.signupRate != null)
  const best = [...rated].sort((a, b) => (b.signupRate ?? 0) - (a.signupRate ?? 0))[0]
  if (best && rated.length > 1) out.push(`${best.channel} turns visitors into sign-ups best: ${Math.round((best.signupRate ?? 0) * 100)}% of new visitors sign up.`)
  const stays = tracked.filter((c) => c.d7Eligible >= 10 && c.d7Rate != null)
  const loyal = [...stays].sort((a, b) => (b.d7Rate ?? 0) - (a.d7Rate ?? 0))[0]
  if (loyal && stays.length > 1) out.push(`People from ${loyal.channel} stay best: ${Math.round((loyal.d7Rate ?? 0) * 100)}% come back in their second week.`)
  return out
}
