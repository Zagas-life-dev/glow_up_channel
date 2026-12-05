/**
 * Sign-up analytics for admins (tracking list #37-39). Mirrors `overview()` in
 * `latest-glowup-channel/src/services/signupAnalyticsService.js`.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export type FunnelStep = { step: string; visitors: number; ofStart: number | null; ofPrevious: number | null }
type Group = { newUsers: number; acted: number; actedShare: number | null; medianMs: number | null; within7d: number | null }

export interface SignupReport {
  days: number
  accountsCreated: number
  funnel: {
    all: FunnelStep[]
    signupPage: FunnelStep[]
    signinPage: FunnelStep[]
    medianCodeWaitMs: number | null
    errors: { step: string; reason: string; count: number }[]
  }
  methods: { method: string; offered: number; accounts: number; newAccounts: number; conversion: number | null; newConversion: number | null; shareOfNew: number | null }[]
  /** The guest sign-up nudge: why it showed, dismissals, and sign-ups that followed. */
  nudges?: Record<"seen" | "engaged", { shown: number; dismissed: number; signedUp: number; signUpRate: number | null }>
  firstAction: {
    newUsers: number
    acted: number
    actedShare: number | null
    medianMs: number | null
    medianOpenMs?: number | null
    within: { label: string; eligible: number; share: number | null }[]
    firstActions: { action: string; users: number; share: number | null }[]
    byMethod: (Group & { method: string })[]
    bySource: (Group & { source: string })[]
  }
}

export async function fetchSignupReport(days = 30): Promise<SignupReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/signup?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as SignupReport
}

export const STEP_LABELS: Record<string, string> = {
  start: "Saw the form",
  email: "Entered an email",
  code_sent: "Code sent",
  code_entered: "Typed the code",
  verified: "Verified, signed in",
}

export const METHOD_LABELS: Record<string, string> = {
  code: "Email code",
  google: "Google button",
  one_tap: "Google One Tap",
  password: "Password",
  unknown: "Before tracking",
}

export const ERROR_LABELS: Record<string, string> = {
  code_failed: "Code could not be sent",
  code_wrong: "Code not accepted",
  google_failed: "Google sign-in failed",
  password_failed: "Password sign-in or sign-up failed",
}

export const ACTION_LABELS: Record<string, string> = {
  save: "Saved a listing",
  apply: "Clicked apply",
  like: "Liked",
  share: "Shared",
  playlist_add: "Added to a playlist",
  playlist_create: "Made a playlist",
}
