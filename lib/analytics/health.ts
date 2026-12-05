/**
 * Admin Overview data (backend services/healthAnalyticsService.js) and the small
 * helpers that turn two periods into "up 12% on the week before".
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export interface HealthKpis {
  visitors: number
  signups: number
  openers: number
  applies: number
  appliers: number
  outcomes: number
  searches: number
  d7: number | null
  d7Cohort: number
  atRisk?: number
  atRiskNew?: number
}

export interface HealthAlert {
  level: "serious" | "warning"
  kind: string
  title: string
  detail: string
  href: string
}

export interface HealthReport {
  range: { days: number; from: string; to: string }
  kpis: { current: HealthKpis; previous: HealthKpis }
  funnel: { key: string; label: string; people: number }[]
  series: { date: string; visitors: number; signups: number; applies: number }[]
  sources: { medium: string; sessions: number; share: number | null }[]
  alerts: HealthAlert[]
}

export async function fetchHealth(days = 7): Promise<HealthReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/health?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as HealthReport
}

export type Change = { text: string; tone: "good" | "bad" | "flat" | "none" }

/**
 * A count compared with the period before. `higherIsBetter` decides the colour.
 * Small bases (under 5 before) show the raw difference, not a misleading percent.
 */
export function countChange(cur: number, prev: number, higherIsBetter = true): Change {
  if (!prev && !cur) return { text: "No change", tone: "flat" }
  if (!prev) return { text: `+${cur.toLocaleString()} (none before)`, tone: higherIsBetter ? "good" : "bad" }
  const diff = cur - prev
  if (diff === 0) return { text: "No change", tone: "flat" }
  const up = diff > 0
  const text = prev < 5 ? `${up ? "+" : "−"}${Math.abs(diff).toLocaleString()}` : `${up ? "+" : "−"}${Math.round(Math.abs(diff / prev) * 100)}%`
  return { text, tone: up === higherIsBetter ? "good" : "bad" }
}

/** A rate compared with the period before, in percentage points. */
export function rateChange(cur: number | null, prev: number | null): Change {
  if (cur == null || prev == null) return { text: "No earlier figure to compare", tone: "none" }
  const pts = Math.round((cur - prev) * 100)
  if (pts === 0) return { text: "No change", tone: "flat" }
  return { text: `${pts > 0 ? "+" : "−"}${Math.abs(pts)} pts`, tone: pts > 0 ? "good" : "bad" }
}

/** Share of the step before that made it to this step. */
export function stepRate(people: number, before: number | null): number | null {
  if (before == null || !before) return null
  return Math.min(1, people / before)
}

/** The weakest step in the funnel: where most people are lost. */
export function biggestDrop(funnel: HealthReport["funnel"]): { from: string; to: string; lost: number; rate: number | null } | null {
  let worst: { from: string; to: string; lost: number; rate: number | null } | null = null
  for (let i = 1; i < funnel.length; i++) {
    const rate = stepRate(funnel[i].people, funnel[i - 1].people)
    if (rate == null) continue
    if (!worst || (worst.rate ?? 1) > rate) {
      worst = { from: funnel[i - 1].label, to: funnel[i].label, lost: funnel[i - 1].people - funnel[i].people, rate }
    }
  }
  return worst
}
