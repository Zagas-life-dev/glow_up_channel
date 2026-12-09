/**
 * Admin Overview: visitors, active members and sign-ups per day, by type
 * (GET /api/analytics/overview-trends), and the media holdout's verdict
 * (GET /api/analytics/media-holdout).
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export type RoleSplit = { seekers: number; publishers: number; staff: number }
export type MethodSplit = { code: number; password: number; google: number; one_tap: number; untracked: number }

export interface TrendDay {
  date: string
  visitors: number
  visitorsSignedIn: number
  visitorsGuest: number
  /** People with an account who opened UP that day, signed in or not. */
  accountVisitors?: number
  accountVisitorsSignedOut?: number
  activeUsers: number
  activeNew: number
  activeReturning: number
  activeByRole: RoleSplit
  signups: number
  signupsByRole: RoleSplit
  signupsByMethod: MethodSplit
}

export interface OverviewTrends {
  range: { start: string; end: string; days: number }
  series: TrendDay[]
  totals: {
    visitors: number
    visitorsSignedIn: number
    visitorsGuest: number
    accountVisitors?: number
    accountVisitorsSignedOut?: number
    peakAccountVisitors?: number
    activeUserDays: number
    uniqueActiveMembers: number
    signups: number
    peakVisitors: number
    peakActiveUsers: number
    peakSignups: number
    signupsByRole: RoleSplit
    signupsByMethod: MethodSplit
  }
  traffic: {
    since: string | null
    bySource: { source: string; visitors: number }[]
    byDevice: { device: string; visitors: number }[]
  }
}

export interface RateCompare { a: number | null; b: number | null; liftPts: number | null; p: number | null }
export interface MeanCompare { a: number | null; b: number | null; liftPct: number | null; p: number | null }

export interface MediaHoldout {
  start: string
  end: string
  holdoutPct: number
  running: boolean
  started: boolean
  daysIn?: number
  groups?: { media: number; holdout: number }
  eligible?: { nextDay: { media: number; holdout: number }; within7Days: { media: number; holdout: number } }
  backNextDay?: RateCompare
  backWithin7?: RateCompare
  activeDays?: MeanCompare
  applies?: MeanCompare
  saves?: MeanCompare
  /** Everyone who visits (bigger sample): return rates by the same groups. */
  visitors?: { groups: { media: number; holdout: number }; backNextDay: RateCompare; backWithin7: RateCompare }
  decidedOn?: string
  verdict?: { call: "positive" | "negative" | "unclear" | "too_early"; text: string }
}

async function get<T>(path: string): Promise<T> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}${path}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as T
}

export const fetchOverviewTrends = (days = 30) => get<OverviewTrends>(`/api/analytics/overview-trends?days=${days}`)
export const fetchMediaHoldout = () => get<MediaHoldout>(`/api/analytics/media-holdout`)
