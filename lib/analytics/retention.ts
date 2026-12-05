/**
 * Retention, notification returns, people at risk and payments for admins
 * (tracking list #40-43). Mirrors `overview()` in
 * `latest-glowup-channel/src/services/retentionAnalyticsService.js`.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export type WindowKey = "d1" | "d7" | "d30"
export type CohortRow = {
  users: number
  d1: number
  d1Eligible: number
  d1Rate: number | null
  d7: number
  d7Eligible: number
  d7Rate: number | null
  d30: number
  d30Eligible: number
  d30Rate: number | null
}
export type NotificationRow = {
  channel: "push" | "email"
  kind?: string
  sent: number
  opened: number
  clicked: number
  returned: number
  openRate: number | null
  clickRate: number | null
  clickOfOpened: number | null
  returnRate: number | null
  medianOpenMs: number | null
}
export type AtRiskPerson = {
  id: string
  name: string
  email: string | null
  joined: string | null
  lastSeenAt: string | null
  flaggedAt: string | null
  daysAway: number | null
  activeDays: number | null
}

export interface RetentionReport {
  days: number
  retention: {
    windows: { key: WindowKey; label: string; from: number; to: number }[]
    users: number
    overall: CohortRow | null
    byWeek: (CohortRow & { week: string })[]
    bySource: (CohortRow & { source: string })[]
  }
  notifications: { channels: NotificationRow[]; byKind: NotificationRow[] }
  atRisk: {
    rule: { afterDays: number; minActiveDays: number }
    total: number
    bands: { key: string; label: string; users: number }[]
    flaggedInWindow: number
    cameBack: number
    cameBackRate: number | null
    lastFlaggedAt: string | null
    /** Win-back emails to silent members: 2 a week (Mon + Thu), own quota. */
    winback?: { perWeek: number; sent: number; reached: number; cameBack: number; cameBackRate: number | null }
    people: AtRiskPerson[]
  }
  payments: {
    steps: { step: string; label: string; count: number; unit: string; ofFirst: number | null; ofPrevious: number | null }[]
    paid: number
    revenueNg: number
    abandoned: number
    abandonedNg: number
    stillOpen: number
    abandonRate: number | null
    cameBackUnpaid: number
    resumeOffered: number
    medianTimeToPayMs: number | null
    methods: { method: string; paid: number; amountNg: number; failed: number }[]
    unpaidStates: { state: string; count: number }[]
    byTrack: { track: string; orders: number; paid: number; abandoned: number; amountNg: number; paidRate: number | null }[]
  }
}

export async function fetchRetentionReport(days = 90): Promise<RetentionReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/retention?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as RetentionReport
}

export const KIND_LABELS: Record<string, string> = {
  picks: "Daily picks and nudges",
  weekly: "Weekly digest",
  winback: "Come back",
  reminder: "Reminders",
  countdown: "Deadline countdown",
  tracker_ask: "Did you apply?",
  promotion: "Promotions",
  gift: "Gifts",
  announcement: "Announcements",
  campaign: "Email campaigns",
  playlist_update: "Playlist updates",
  other: "Other",
}

export const METHOD_LABELS: Record<string, string> = {
  card: "Card",
  bank_transfer: "Bank transfer",
  bank: "Bank account",
  ussd: "USSD",
  qr: "QR",
  mobile_money: "Mobile money",
  apple_pay: "Apple Pay",
  opay: "OPay",
  other: "Other",
  unknown: "Not known",
}

export const STATE_LABELS: Record<string, string> = {
  abandoned: "Left Paystack without paying",
  failed: "Payment failed",
  reversed: "Reversed",
  ongoing: "Still in progress",
  pending: "Pending",
  processing: "Processing",
  queued: "Queued",
  short: "Paid less than the total",
  unknown: "Not known",
}

export const TRACK_LABELS: Record<string, string> = { listing: "Listings", resource: "Resources", promotion: "Promotions" }

export const naira = (n: number | null | undefined) => (n == null ? "—" : `₦${Math.round(n).toLocaleString("en-NG")}`)
