/**
 * Email deliverability for admins: bounce, spam and open rates by day and week,
 * the guardrail state and the live weekly marketing cap.
 *
 * Mirrors `latest-glowup-channel/src/services/emailDeliverability.js`
 * (GET /api/admin/notifications/email/deliverability).
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export interface DeliverabilityCounts {
  sent: number
  delivered: number
  bounced: number
  hardBounced: number
  softBounced: number
  complained: number
  opened: number
  clicked: number
  delayed: number
  failed: number
  suppressed: number
}

export interface DeliverabilityRates {
  attempted: number
  bounceRate: number
  spamRate: number
  openRate: number
  clickRate: number
}

export type DeliverabilityStatus = "ok" | "tripped" | "no_data"

export interface DeliverabilityHealth extends DeliverabilityRates {
  status: DeliverabilityStatus
  reasons: string[]
  windowDays: number
  totals: DeliverabilityCounts
  limits: { bounceRate: number; spamRate: number; minSample: number }
  weeklyCap: { base: number; target: number; effective: number }
  canScale: boolean
  lastEventAt: string | null
  webhookConfigured: boolean
}

export interface DeliverabilityReport {
  health: DeliverabilityHealth
  guardrail: { tripped: boolean; since: string; reasons: string[] } | null
  daily: Array<DeliverabilityCounts & DeliverabilityRates & { day: string }>
  weekly: Array<DeliverabilityCounts & DeliverabilityRates & { week: string; days: number }>
  suppressions: Record<string, number>
}

export async function fetchDeliverability(days = 30): Promise<DeliverabilityReport> {
  const response = await ApiClient.makeAuthenticatedRequest(
    `${API_BASE_URL}/api/admin/notifications/email/deliverability?days=${days}`,
  )
  const json = await response.json().catch(() => null)
  if (!response.ok || !json?.success) throw new Error(json?.message || "Could not load email deliverability")
  return json.data as DeliverabilityReport
}

/** 0.0131 -> "1.31%"; spam rates need a third decimal to be readable. */
export function pct(rate: number, digits = 2): string {
  return `${(rate * 100).toFixed(digits)}%`
}
