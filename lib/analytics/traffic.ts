/**
 * Site traffic for admins. Mirrors `overview()` in
 * `latest-glowup-channel/src/services/trafficAnalyticsService.js`.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export type Period = { period: string; visitors: number; sessions: number; views: number }
export type Pct = { p50: number | null; p75: number | null; n: number }
export type Speed = { samples: number; lcp: Pct; fcp: Pct; ttfb: Pct; inp: Pct; cls: Pct; goodLcpShare: number | null }

export interface TrafficReport {
  days: number
  totals: { views: number; visitors: number; sessions: number; signedInVisitors: number; pagesPerSession: number }
  series: { day: Period[]; week: Period[]; month: Period[] }
  bySource: { source: string; medium: string; sessions: number; visitors: number; views: number; bounceRate: number }[]
  byMedium: { medium: string; sessions: number; views: number }[]
  entryPages: { page: string; entries: number; bounces: number; bounceRate: number }[]
  exitPages: { page: string; exits: number; views: number; exitRate: number }[]
  steps: { from: string; to: string; count: number }[]
  journeys: { path: string; count: number }[]
  heatmap: { dow: number; hour: number; views: number; sessions: number }[]
  byHour: { hour: number; views: number }[]
  byDow: { dow: number; views: number }[]
  speed: {
    overall: Speed
    byDevice: (Speed & { device: string })[]
    byNetwork: (Speed & { net: string })[]
    slowestPages: (Speed & { tpl: string })[]
  }
}

export async function fetchTrafficReport(days = 30): Promise<TrafficReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/traffic?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as TrafficReport
}

export const MEDIUM_LABELS: Record<string, string> = {
  direct: "Direct",
  search: "Search",
  social: "Social",
  referral: "Other sites",
  share: "Shared links",
  push: "Push",
  email: "Email",
  campaign: "Campaigns",
}

export const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

export const num = (n: number) => n.toLocaleString()
export const pct = (r: number | null | undefined) => (r == null ? "—" : `${Math.round(r * 100)}%`)
/** Milliseconds as seconds (one decimal) or ms below one second. */
export const ms = (v: number | null | undefined) => (v == null ? "—" : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`)

/** Google's Core Web Vitals lines, for colouring a 75th percentile. */
export function rating(metric: "lcp" | "inp" | "cls" | "fcp" | "ttfb", v: number | null): "good" | "needs" | "poor" | null {
  if (v == null) return null
  const [good, poor] = { lcp: [2500, 4000], inp: [200, 500], cls: [0.1, 0.25], fcp: [1800, 3000], ttfb: [800, 1800] }[metric]
  return v <= good ? "good" : v <= poor ? "needs" : "poor"
}
