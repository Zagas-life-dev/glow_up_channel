/**
 * Per-listing analytics, shared by the admin and provider portals.
 *
 * Both dashboards read the same endpoint and render the same numbers — the only
 * difference is scope, which the backend enforces from the caller's role. Types
 * and labels live here rather than in either page so the two cannot drift into
 * describing the same figure differently.
 *
 * Mirrors `latest-glowup-channel/src/services/listingAnalyticsService.js`.
 */

import ApiClient from "@/lib/api-client"
import {
  ISSUE_LABELS,
  REASON_LABELS,
  type TrackerIssue,
  type TrackerReason,
} from "@/lib/tracker/types"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export type ListingContentType = "opportunity" | "job" | "event" | "resource"

/** Straight counts off the listing's stored metrics. */
export interface ListingEngagement {
  /** Every detail-page open, including repeats by the same person. */
  views: number
  /** People, not opens. Always ≤ views. */
  uniqueViewers: number
  likes: number
  saves: number
  /** Outbound clicks to the listing's own site. */
  clicks: number
  registrations: number
  /** likes + saves + clicks + registrations. */
  total: number
}

/**
 * Where everyone who left for the listing ended up.
 *
 * `tracked` is the base: one entry per person who clicked through. The rest
 * partition it. `applied` folds the outcome states back in, because a
 * submission that later got a decision is still a submission.
 */
export interface ListingFunnel {
  tracked: number
  pending: number
  started: number
  submitted: number
  notForMe: number
  /** Got there and could not act on it. The defect count — see reportedIssues. */
  other: number
  used: number
  notUseful: number
  accepted: number
  declined: number
  noResponse: number
  unknown: number
  applied: number
  inProgress: number
  answered: number
}

export interface ListingRates {
  engagementRate: number
  saveRate: number
  likeRate: number
  clickThroughRate: number
  submitRate: number
  abandonRate: number
  notForMeRate: number
  /** Share of click-throughs that came back reporting the listing did not work. */
  issueRate: number
  answerRate: number
}

/**
 * One person's own words about what went wrong, as a provider sees it.
 *
 * Nothing identifying travels with it — not a name, not a user id. The tracker
 * is a private record someone keeps for themselves, and the only reason people
 * answer it honestly is that it never becomes a lead list for whoever posted
 * the listing. That goes double for a box they typed a complaint into.
 */
export interface ListingIssueNote {
  note: string
  issue: TrackerIssue | null
  at: string | null
}

export interface ListingAnalyticsRow {
  _id: string
  contentType: ListingContentType
  title: string
  status: "active" | "inactive" | "draft"
  isApproved: boolean
  isArchived: boolean
  providerId: string | null
  providerName: string | null
  createdAt: string | null
  updatedAt: string | null
  deadline: string | null
  engagement: ListingEngagement
  funnel: ListingFunnel
  rejectionReasons: Partial<Record<TrackerReason, number>>
  reportedIssues: Partial<Record<TrackerIssue, number>>
  /** The most recent free-text reports, newest first. Capped by the backend. */
  issueNotes: ListingIssueNote[]
  rates: ListingRates
}

export interface ListingAnalyticsTotals {
  listings: number
  liveListings: number
  engagement: ListingEngagement
  funnel: ListingFunnel
  rejectionReasons: Partial<Record<TrackerReason, number>>
  reportedIssues: Partial<Record<TrackerIssue, number>>
  rates: ListingRates
}

export interface ListingTimelinePoint {
  date: string
  clicks: number
  submitted: number
  started: number
  notForMe: number
  other: number
}

export const EMPTY_FUNNEL: ListingFunnel = {
  tracked: 0,
  pending: 0,
  started: 0,
  submitted: 0,
  notForMe: 0,
  other: 0,
  used: 0,
  notUseful: 0,
  accepted: 0,
  declined: 0,
  noResponse: 0,
  unknown: 0,
  applied: 0,
  inProgress: 0,
  answered: 0,
}

export const EMPTY_ENGAGEMENT: ListingEngagement = {
  views: 0,
  uniqueViewers: 0,
  likes: 0,
  saves: 0,
  clicks: 0,
  registrations: 0,
  total: 0,
}

export const EMPTY_TOTALS: ListingAnalyticsTotals = {
  listings: 0,
  liveListings: 0,
  engagement: EMPTY_ENGAGEMENT,
  funnel: EMPTY_FUNNEL,
  rejectionReasons: {},
  reportedIssues: {},
  rates: {
    engagementRate: 0,
    saveRate: 0,
    likeRate: 0,
    clickThroughRate: 0,
    submitRate: 0,
    abandonRate: 0,
    notForMeRate: 0,
    issueRate: 0,
    answerRate: 0,
  },
}

/**
 * The apply funnel as a dashboard shows it: four outcomes plus the people who
 * have not said yet. Order is the story — started, applied, ruled out, blocked,
 * silent.
 *
 * These stages have to partition `tracked` exactly. A status that is counted in
 * `tracked` but named by no stage does not read as a gap in the bar, it reads as
 * a bar that quietly no longer adds up, so anything added to STATUS_KEYS on the
 * backend has to land in one of these.
 */
export const FUNNEL_STAGES: {
  key: keyof ListingFunnel
  label: string
  hint: string
  tone: "amber" | "emerald" | "rose" | "violet" | "neutral"
}[] = [
  {
    key: "started",
    label: "Still applying",
    hint: "Opened the application and has not finished it",
    tone: "amber",
  },
  {
    key: "applied",
    label: "Applied",
    hint: "Confirmed they submitted, including those who already heard back",
    tone: "emerald",
  },
  {
    key: "notForMe",
    label: "Not for me",
    hint: "Looked, then ruled it out — see the reasons below",
    tone: "rose",
  },
  {
    key: "other",
    label: "Couldn't apply",
    hint: "Reached the listing and something stopped them — see the reports below",
    tone: "violet",
  },
  {
    key: "pending",
    label: "No answer yet",
    hint: "Clicked through but has not told us what happened",
    tone: "neutral",
  },
]

/** Outcomes that only exist once someone has submitted. */
export const OUTCOME_STAGES: { key: keyof ListingFunnel; label: string }[] = [
  { key: "accepted", label: "Accepted" },
  { key: "declined", label: "Declined" },
  { key: "noResponse", label: "No response" },
  { key: "unknown", label: "Never answered" },
]

export const CONTENT_TYPE_LABELS: Record<ListingContentType, string> = {
  opportunity: "Opportunity",
  job: "Job",
  event: "Event",
  resource: "Resource",
}

export { ISSUE_LABELS, REASON_LABELS }

/** Rejection reasons for one listing, biggest first. */
export function topRejectionReasons(
  reasons: Partial<Record<TrackerReason, number>>,
  limit = 5,
): { reason: TrackerReason; label: string; count: number }[] {
  return Object.entries(reasons || {})
    .map(([reason, count]) => ({
      reason: reason as TrackerReason,
      label: REASON_LABELS[reason as TrackerReason] ?? reason,
      count: count as number,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}

/** Reported issues for one listing, biggest first. */
export function topReportedIssues(
  issues: Partial<Record<TrackerIssue, number>>,
  limit = 6,
): { issue: TrackerIssue; label: string; count: number }[] {
  return Object.entries(issues || {})
    .map(([issue, count]) => ({
      issue: issue as TrackerIssue,
      label: ISSUE_LABELS[issue as TrackerIssue] ?? issue,
      count: count as number,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}

/** A percentage the backend already rounded, rendered without trailing noise. */
export function formatRate(value: number | undefined): string {
  if (!value || !Number.isFinite(value)) return "0%"
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`
}

export function formatCount(value: number | undefined): string {
  return (value ?? 0).toLocaleString()
}

/**
 * Status label matching the provider dashboard's existing six states, so a
 * listing does not read as "Live" on one screen and "Active" on another.
 */
export function listingStatusLabel(row: Pick<ListingAnalyticsRow, "status" | "isApproved">): string {
  if (row.status === "draft") return row.isApproved ? "Hidden" : "Draft"
  if (row.status === "inactive") return "Inactive"
  return row.isApproved ? "Live" : "Pending"
}

/* ------------------------------------------------------------------ fetching */

interface Envelope<T> {
  success: boolean
  message?: string
  data?: T
}

async function unwrap<T>(response: Response): Promise<T> {
  const json = (await response.json()) as Envelope<T>
  if (!response.ok || !json?.success) {
    throw new Error(json?.message || "Request failed")
  }
  return json.data as T
}

export interface ListingAnalyticsQuery {
  contentType?: ListingContentType | "all"
  search?: string
  /** Admin only. Scope the result to one provider's listings. */
  providerId?: string
  includeArchived?: boolean
  /** How many listings to analyse. The backend caps this at 1000. */
  limit?: number
}

export interface ListingAnalyticsResult {
  listings: ListingAnalyticsRow[]
  totals: ListingAnalyticsTotals
  /** True when more listings matched than were analysed — totals cover only these. */
  truncated?: boolean
  /** How many matched before the cap. */
  matchedCount?: number
  scope?: string
}

/**
 * Listing analytics for the current scope.
 *
 * A provider always gets their own listings regardless of what is passed —
 * `providerId` is honoured only for admins, and the backend is what enforces
 * that, not this function.
 */
export async function fetchListingAnalytics(
  query: ListingAnalyticsQuery = {},
): Promise<ListingAnalyticsResult> {
  const params = new URLSearchParams()
  if (query.contentType && query.contentType !== "all") params.set("contentType", query.contentType)
  if (query.search) params.set("search", query.search)
  if (query.providerId) params.set("providerId", query.providerId)
  if (query.includeArchived === false) params.set("includeArchived", "false")
  if (query.limit) params.set("limit", String(query.limit))

  const suffix = params.toString() ? `?${params.toString()}` : ""
  const response = await ApiClient.makeAuthenticatedRequest(
    `${API_BASE_URL}/api/analytics/listings${suffix}`,
  )
  return unwrap(response)
}

/** A people breakdown: distinct viewers per group, small groups folded into "Other". */
export interface BreakdownGroup {
  key: string
  name: string
  n: number
}
export interface BreakdownGroups {
  answered: number
  rows: BreakdownGroup[]
}

/** Admin only: one listing over a window — seen, sources, countries, audience, playlists, stories, promotions. */
export interface ListingBreakdown {
  days: number
  from: string
  to: string
  totals: {
    seen: number
    clicks: number
    uniqueViewers: number
    signedInViewers: number
    guestViewers: number
    shares: number
    saves: number
    likes: number
    applyClicks: number
    applied: number
    playlistClicks: number
    storyViews: number
    clickRate: number
    applyRate: number
    saveRate: number
    submitRate: number
  }
  change: Record<"seen" | "clicks" | "uniqueViewers" | "saves" | "applyClicks", number | null>
  daily: {
    date: string
    seen: number
    clicks: number
    uniqueViewers: number
    shares: number
    saves: number
    likes: number
    applyClicks: number
  }[]
  bySource: { source: string; views: number }[]
  countries: BreakdownGroups
  states: BreakdownGroups & { countryCode: string | null; country: string | null }
  audience: {
    signedIn: number
    age?: BreakdownGroups
    stage?: BreakdownGroups
    education?: BreakdownGroups
  }
  playlists: { _id: string; title: string; isPublic: boolean; clicks: number }[]
  stories: { views: number; viewers: number; opens: number; applies: number; saves: number }
  promotions: {
    _id: string
    packageType: string | null
    packageName: string | null
    status: string | null
    startDate: string | null
    endDate: string | null
  }[]
}

/** One listing in full, with its recent day-by-day activity. `breakdown` (admin only) adds the window breakdown. */
export async function fetchListingAnalyticsDetail(
  contentType: ListingContentType,
  contentId: string,
  days = 30,
  options: { breakdown?: boolean } = {},
): Promise<{ listing: ListingAnalyticsRow; timeline: ListingTimelinePoint[]; days: number; breakdown?: ListingBreakdown }> {
  const response = await ApiClient.makeAuthenticatedRequest(
    `${API_BASE_URL}/api/analytics/listings/${contentType}/${contentId}?days=${days}${options.breakdown ? "&breakdown=1" : ""}`,
  )
  return unwrap(response)
}

/** Admin only: listings that no provider owns yet. */
export async function fetchUnattachedListings(
  query: { contentType?: ListingContentType | "all"; search?: string } = {},
): Promise<ListingAnalyticsResult> {
  const params = new URLSearchParams()
  if (query.contentType && query.contentType !== "all") params.set("contentType", query.contentType)
  if (query.search) params.set("search", query.search)

  const suffix = params.toString() ? `?${params.toString()}` : ""
  const response = await ApiClient.makeAuthenticatedRequest(
    `${API_BASE_URL}/api/analytics/listings/unattached${suffix}`,
  )
  return unwrap(response)
}
