"use client"

import type { IconType } from "react-icons"
import { RiBug2Line, RiChat3Line, RiFlag2Line, RiLightbulbFlashLine } from "react-icons/ri"

/**
 * Talk to UP: feedback, suggestions, bug reports and listing reports, each a thread.
 * Backend: latest-glowup-channel/src/routes/feedback.js (feedbackService).
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080"

export type FeedbackType = "suggestion" | "bug" | "listing_report" | "feedback"
export type FeedbackStatus = "received" | "looking" | "done" | "closed"
export type ReportReason = "dead_link" | "closed" | "scam" | "wrong_info" | "duplicate" | "other"
export type ListingKind = "opportunity" | "job" | "event" | "resource"

export type FeedbackMessage = { _id: string; from: "user" | "staff"; author: string; text: string; at: string }

export type FeedbackThread = {
  _id: string
  type: FeedbackType
  typeLabel: string
  status: FeedbackStatus
  subject: string
  reason: ReportReason | null
  reasonLabel: string | null
  listing: { contentType: ListingKind; contentId: string; title: string; url: string } | null
  screenshotUrl: string | null
  messages: FeedbackMessage[]
  createdAt: string
  updatedAt: string
  lastMessageAt: string
  lastMessageFrom: "user" | "staff"
  unread: boolean
}

export type FeedbackSummary = Omit<FeedbackThread, "messages"> & { preview: { author: string; text: string } | null }

/** Icons, never emojis: UP's interface uses react-icons only. `short` is for filter chips. */
export const FEEDBACK_TYPES: { type: FeedbackType; label: string; short: string; desc: string; icon: IconType }[] = [
  { type: "suggestion", label: "Suggest something", short: "Suggestions", desc: "An idea or a feature you'd like", icon: RiLightbulbFlashLine },
  { type: "bug", label: "Something's broken", short: "Bugs", desc: "A page, button or link isn't working", icon: RiBug2Line },
  { type: "listing_report", label: "Report a listing", short: "Listing reports", desc: "Dead link, closed, wrong or a scam", icon: RiFlag2Line },
  { type: "feedback", label: "General feedback", short: "Feedback", desc: "Anything else you want us to know", icon: RiChat3Line },
]

export const REPORT_REASONS: { reason: ReportReason; label: string }[] = [
  { reason: "dead_link", label: "The apply link is broken" },
  { reason: "closed", label: "It's closed or expired" },
  { reason: "scam", label: "It looks like a scam" },
  { reason: "wrong_info", label: "Some details are wrong" },
  { reason: "duplicate", label: "It's a duplicate" },
  { reason: "other", label: "Something else" },
]

/** Received -> Looking into it -> Done. Closed shows as done, greyed. */
export const STATUS_STEPS: { status: FeedbackStatus; label: string }[] = [
  { status: "received", label: "Received" },
  { status: "looking", label: "Looking into it" },
  { status: "done", label: "Done" },
]

export function statusLabel(s: FeedbackStatus): string {
  return s === "closed" ? "Closed" : STATUS_STEPS.find((x) => x.status === s)?.label ?? "Received"
}

export function statusStep(s: FeedbackStatus): number {
  return s === "received" ? 1 : s === "looking" ? 2 : 3
}

function token(): string | null {
  try {
    return localStorage.getItem("accessToken")
  } catch {
    return null
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  const t = token()
  if (t) headers.Authorization = `Bearer ${t}`
  let payload: BodyInit | undefined
  if (body instanceof FormData) payload = body
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json"
    payload = JSON.stringify(body)
  }
  const res = await fetch(`${API_BASE_URL}/api${path}`, { method, headers, body: payload })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) {
    throw Object.assign(new Error(json?.message || "Something went wrong. Try again."), { status: res.status, code: json?.code })
  }
  return json.data as T
}

/** What the browser can tell us without asking: page, device, screen. */
export function feedbackContext(page?: string | null) {
  if (typeof window === "undefined") return {}
  return {
    page: page && page.startsWith("/") ? page : null,
    device: navigator.userAgent.slice(0, 300),
    appVersion: process.env.NEXT_PUBLIC_APP_VERSION || null,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
  }
}

export function sendFeedback(input: {
  type: FeedbackType
  message: string
  reason?: ReportReason | null
  listing?: { contentType: ListingKind; contentId: string } | null
  page?: string | null
  screenshot?: File | null
}) {
  const context = feedbackContext(input.page)
  if (input.screenshot) {
    const form = new FormData()
    form.set("type", input.type)
    form.set("message", input.message)
    if (input.reason) form.set("reason", input.reason)
    if (input.listing) form.set("listing", JSON.stringify(input.listing))
    form.set("context", JSON.stringify(context))
    form.set("screenshot", input.screenshot)
    return request<{ thread: FeedbackThread; screenshotFailed?: boolean }>("POST", "/feedback", form)
  }
  return request<{ thread: FeedbackThread; screenshotFailed?: boolean }>("POST", "/feedback", {
    type: input.type,
    message: input.message,
    reason: input.reason || undefined,
    listing: input.listing || undefined,
    context,
  })
}

export function getMyFeedback() {
  return request<{ threads: FeedbackSummary[] }>("GET", "/feedback/mine")
}

export function getFeedbackThread(id: string) {
  return request<{ thread: FeedbackThread }>("GET", `/feedback/${encodeURIComponent(id)}`)
}

export function replyToFeedback(id: string, text: string) {
  return request<{ thread: FeedbackThread }>("POST", `/feedback/${encodeURIComponent(id)}/messages`, { text })
}

/** Link to the report form for a listing, coming back to where the person was. */
export function reportListingHref(contentType: ListingKind, contentId: string, from?: string) {
  const q = new URLSearchParams({ type: "listing_report", listing: `${contentType}:${contentId}` })
  if (from) q.set("from", from)
  return `/feedback/new?${q.toString()}`
}
