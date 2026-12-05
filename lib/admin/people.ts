/**
 * Admin Users: the members list and everything gathered about one member.
 * Mirrors `latest-glowup-channel/src/services/userInsightService.js`. Super admin only.
 */

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export type Segment = "all" | "new" | "at_risk" | "unverified" | "staff"
export type SortKey = "newest" | "last_login" | "oldest"
export type SignupMethod = "code" | "google" | "one_tap" | null

export interface PersonRow {
  id: string
  name: string | null
  email: string
  role: string
  status: string | null
  isActive: boolean
  emailVerified: boolean
  joinedAt: string | null
  lastSeenAt: string | null
  source: string
  method: SignupMethod
  activeDays30: number
  applyClicks: number
  atRisk: { daysAway: number | null; flaggedAt: string | null } | null
}

export interface PeoplePage {
  page: number
  pageSize: number
  total: number
  pages: number
  counts: Record<Segment, number>
  users: PersonRow[]
}

export type TimelineKind = "visit" | "search" | "apply" | "link" | "save" | "action" | "outcome" | "survey" | "account" | "problem" | "payment" | "message"

export interface PersonInsight {
  account: {
    id: string
    name: string | null
    email: string
    phone: string | null
    dateOfBirth: string | null
    role: string
    status: string | null
    isActive: boolean
    emailVerified: boolean
    joinedAt: string | null
    lastLoginAt: string | null
    browsers: number
  }
  signup: {
    method: SignupMethod
    source: string
    referral: { channel: string | null; sharer: string | null; sharerId: string | null; viaPlaylist: boolean; at: string | null } | null
    heardFrom: { source: string; link?: string | null; detail?: string | null } | null
  }
  profile: Partial<{
    country: string
    province: string
    city: string
    gender: string
    careerStage: string
    educationLevel: string
    fieldOfStudy: string
    institution: string
    interests: string[]
    industrySectors: string[]
    skills: string[]
    aspirations: string[]
    completionPercentage: number
    onboardingCompleted: boolean
  }> | null
  activity: {
    firstSeenAt: string | null
    lastSeenAt: string | null
    visits: number
    activeDays: number
    pageViews: number
    listingsOpened: number
    searches: number
    applyClicks: number
    saves: number
    likes: number
    shares: number
    playlists: number
    surveysAnswered: number
    outcomes: { status: string; count: number }[]
    cameFrom: { medium: string; visits: number }[]
    devices: { device: string; os: string; views: number }[]
  }
  atRisk: { flaggedAt: string | null; lastSeenAt: string | null; daysAway: number | null; activeDays: number | null } | null
  payments: { ref: string; track: string; amountNg: number; status: string; createdAt: string; method: string | null }[]
  messages: { channel: "push" | "email"; kind: string; sent: number; opened: number }[]
  timeline: { at: string; kind: TimelineKind; text: string; detail: string | null }[]
}

async function getJson<T>(path: string): Promise<T> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}${path}`)
  const json = await response.json().catch(() => null)
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as T
}

export function fetchPeople({ q = "", segment = "all", sort = "newest", page = 1 }: { q?: string; segment?: Segment; sort?: SortKey; page?: number }) {
  const qs = new URLSearchParams({ segment, sort, page: String(page) })
  if (q.trim()) qs.set("q", q.trim())
  return getJson<PeoplePage>(`/api/admin/people?${qs}`)
}

export const fetchPerson = (id: string) => getJson<PersonInsight>(`/api/admin/people/${encodeURIComponent(id)}`)

/** Deletes every tracking row tied to the account (the account itself stays). */
export async function deleteTracking(email: string): Promise<number> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/privacy/admin/delete-tracking`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  })
  const json = await response.json().catch(() => null)
  if (!response.ok || !json?.success) throw new Error(json?.message || "Could not delete tracking data")
  return json.data?.total ?? 0
}

export const SEGMENT_LABELS: Record<Segment, string> = {
  all: "Everyone",
  new: "Joined this week",
  at_risk: "Gone quiet",
  unverified: "Email not confirmed",
  staff: "Staff",
}

export const ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: "opportunity_seeker", label: "Member" },
  { value: "founder_batch", label: "Founder batch" },
  { value: "monitor", label: "Monitor" },
  { value: "admin", label: "Admin" },
  { value: "super_admin", label: "Super admin" },
]

export const roleLabel = (r: string) => ROLE_OPTIONS.find((o) => o.value === r)?.label ?? (r === "opportunity_poster" ? "Poster (old)" : r.replace(/_/g, " "))

export const methodLabel = (m: SignupMethod) => (m === "google" ? "Google" : m === "one_tap" ? "Google One Tap" : m === "code" ? "Email code" : "Not recorded")

export const MEDIUM_NAMES: Record<string, string> = {
  share: "Shared link",
  search: "Search",
  social: "Social",
  referral: "Other sites",
  push: "Push",
  email: "Email",
  campaign: "Campaign",
  direct: "Direct",
  internal: "Direct",
}

export const OUTCOME_LABELS: Record<string, string> = {
  pending: "No answer yet",
  started: "Started, not finished",
  submitted: "Applied",
  not_for_me: "Not for me",
  used: "Used it",
  not_useful: "Not useful",
  other: "Something else",
  accepted: "Accepted",
  declined: "Declined",
  no_response: "No response",
  unknown: "Never answered",
}

/** "3 days ago", "just now", "in 2 days"; "—" for nothing. */
export function ago(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return "—"
  const ms = now - new Date(iso).getTime()
  if (!Number.isFinite(ms)) return "—"
  const abs = Math.abs(ms)
  const unit = abs < 60_000 ? null : abs < 3_600_000 ? ["minute", 60_000] : abs < 86_400_000 ? ["hour", 3_600_000] : abs < 30 * 86_400_000 ? ["day", 86_400_000] : abs < 365 * 86_400_000 ? ["month", 30 * 86_400_000] : ["year", 365 * 86_400_000]
  if (!unit) return "just now"
  const n = Math.floor(abs / (unit[1] as number))
  const word = `${n} ${unit[0]}${n === 1 ? "" : "s"}`
  return ms >= 0 ? `${word} ago` : `in ${word}`
}

/** Timeline entries grouped by calendar day (local), newest day first. */
export function byDay<T extends { at: string }>(items: T[]): { day: string; items: T[] }[] {
  const out: { day: string; items: T[] }[] = []
  for (const it of items) {
    const d = new Date(it.at)
    const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
    const last = out[out.length - 1]
    if (last && last.day === day) last.items.push(it)
    else out.push({ day, items: [it] })
  }
  return out
}

/** One-line plain summary of a member, for the top of their page. */
export function personSummary(p: PersonInsight): string {
  const parts: string[] = []
  parts.push(`Joined ${ago(p.account.joinedAt)} via ${p.signup.source === "Before tracking" ? "an unknown channel" : p.signup.source}`)
  if (p.signup.method) parts.push(`signed up with ${methodLabel(p.signup.method)}`)
  const a = p.activity
  parts.push(a.activeDays ? `active on ${a.activeDays} ${a.activeDays === 1 ? "day" : "days"}` : "no visits recorded")
  if (a.applyClicks) parts.push(`${a.applyClicks} apply ${a.applyClicks === 1 ? "click" : "clicks"}`)
  if (p.atRisk) parts.push(`gone quiet ${p.atRisk.daysAway ?? "14+"} days`)
  return parts.join(", ") + "."
}
