"use client"

/** Staff desk for Talk to UP. Backend: latest-glowup-channel/src/routes/adminFeedback.js */

import { withAttachments, type DraftAttachment, type FeedbackStatus, type FeedbackType, type FeedbackThread } from "@/lib/feedback"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080"

export type DeskFilter = "open" | FeedbackStatus

export type DeskSummary = Omit<FeedbackThread, "messages" | "unread"> & {
  unread: boolean
  userUnread: boolean
  preview: { from: "user" | "staff"; text: string } | null
}

export type DeskThread = Omit<FeedbackThread, "messages" | "unread"> & {
  unread: boolean
  userUnread: boolean
  sender: { _id: string; name: string; email: string | null }
  context: { page?: string | null; device?: string | null; appVersion?: string | null; viewport?: string | null }
  messages: (FeedbackThread["messages"][number] & { staffName: string | null })[]
  statusLog: { status: FeedbackStatus; at: string; by: string }[]
  listingHidden?: { at: string } | null
}

export type DeskCounts = Record<FeedbackStatus | "open" | "unread", number>

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  try {
    const t = localStorage.getItem("accessToken")
    if (t) headers.Authorization = `Bearer ${t}`
  } catch {
    // storage blocked
  }
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json"
  const res = await fetch(`${API_BASE_URL}/api/admin/feedback${path}`, { method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) throw Object.assign(new Error(json?.message || "Request failed"), { status: res.status })
  return json.data as T
}

export function getDesk(status: DeskFilter, type: FeedbackType | null, before?: string) {
  const q = new URLSearchParams({ status })
  if (type) q.set("type", type)
  if (before) q.set("before", before)
  return request<{ threads: DeskSummary[]; counts: DeskCounts }>("GET", `?${q.toString()}`)
}

export function getDeskThread(id: string) {
  return request<{ thread: DeskThread }>("GET", `/${encodeURIComponent(id)}`)
}

export function replyFromDesk(id: string, text: string, status?: FeedbackStatus | null, attachments: DraftAttachment[] = []) {
  const body = withAttachments({ text, status: status || undefined }, attachments)
  return request<{ thread: DeskThread; imagesFailed?: boolean }>("POST", `/${encodeURIComponent(id)}/messages`, body)
}

export function setDeskStatus(id: string, status: FeedbackStatus) {
  return request<{ thread: DeskThread }>("PATCH", `/${encodeURIComponent(id)}`, { status })
}

export function hideReportedListing(id: string) {
  return request<{ thread: DeskThread }>("POST", `/${encodeURIComponent(id)}/hide-listing`)
}

/** Admins and super admins only. */
export function deleteDeskThreads(ids: string[]) {
  return request<{ deleted: number }>("POST", "/delete", { ids })
}
