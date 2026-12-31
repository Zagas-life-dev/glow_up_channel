/**
 * Read-only views over the tracker for the tracker page: where each entry is on
 * its way, what closes soon, the headline numbers, and a typo-tolerant search
 * (lib/search/fuzzy, the same engine as the search page).
 */

import { relevance, understandQuery, type UnderstoodQuery } from "@/lib/search/fuzzy"
import type { CalendarItem } from "@/lib/calendar"
import { BUCKET_ORDER, hrefFor, type TrackerBucket, type TrackerBuckets, type TrackerEntry, type TrackerStatus } from "./types"

/** The four steps of an application, as the tracker can know them. */
export const JOURNEY = ["Opened", "Started", "Sent", "Heard back"] as const

/**
 * How far along an entry is: 1–4 on JOURNEY, and whether it ended early (ruled
 * out, couldn't apply). Built only from what the person told us.
 */
export function journeyOf(entry: TrackerEntry): { step: number; ended: boolean } {
  switch (entry.status) {
    case "accepted":
    case "declined":
    case "no_response":
      return { step: 4, ended: false }
    case "submitted":
    case "used":
      return { step: 3, ended: false }
    case "started":
      return { step: 2, ended: false }
    case "not_for_me":
    case "not_useful":
    case "other":
      return { step: 1, ended: true }
    default:
      return { step: 1, ended: false }
  }
}

/** Whole days from today to the deadline; negative once passed, null if none. */
export function daysLeft(deadline: string | null, now = new Date()): number | null {
  if (!deadline) return null
  const date = new Date(deadline)
  if (isNaN(date.getTime())) return null
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

/** Still-open entries the person can act on, closing within `days`, soonest first. */
export function closingSoon(buckets: TrackerBuckets, days = 7, now = new Date()): TrackerEntry[] {
  return [...buckets.needs_answer, ...buckets.unfinished]
    .map((entry) => ({ entry, left: daysLeft(entry.deadline, now) }))
    .filter((row): row is { entry: TrackerEntry; left: number } => row.left !== null && row.left >= 0 && row.left <= days)
    .sort((a, b) => a.left - b.left)
    .map((row) => row.entry)
}

export type TrackerStats = { sent: number; waiting: number; accepted: number; needs: number; total: number }

export function trackerStats(buckets: TrackerBuckets): TrackerStats {
  const all = BUCKET_ORDER.flatMap((bucket) => buckets[bucket])
  return {
    sent: all.filter((e) => journeyOf(e).step >= 3).length,
    waiting: buckets.submitted.length + buckets.awaiting_answer.length,
    accepted: all.filter((e) => e.status === "accepted").length,
    needs: buckets.needs_answer.length,
    total: all.length,
  }
}

/** An entry read as a listing for the relevance scorer. */
function asRankable(entry: TrackerEntry): Record<string, unknown> {
  return {
    title: entry.contentTitle ?? "",
    company: entry.contentProvider ?? "",
    category: entry.contentCategory ?? "",
  }
}

/**
 * Entries matching a search, best first; ties keep their order. Typos and
 * similar words count ("scholarhsip" finds "Scholarship"), and so does the
 * organisation.
 */
export function searchEntries(entries: TrackerEntry[], query: string | UnderstoodQuery): TrackerEntry[] {
  const understood = typeof query === "string" ? understandQuery(query) : query
  if (understood.terms.length === 0) return entries
  return entries
    .map((entry, index) => ({ entry, index, score: relevance(asRankable(entry), understood) }))
    .filter((row) => row.score >= 25)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((row) => row.entry)
}

/** "3 days left", the way the shelves say it. */
export function closingText(deadline: string | null, now = new Date()): string {
  const left = daysLeft(deadline, now)
  if (left === null) return "No closing date"
  if (left < 0) return "Closed"
  if (left === 0) return "Last day"
  if (left < 61) return `${left} ${left === 1 ? "day" : "days"} left`
  return `Until ${new Date(deadline as string).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
}

export const closesSoon = (deadline: string | null, now = new Date()) => {
  const left = daysLeft(deadline, now)
  return left !== null && left >= 0 && left <= 3
}

/** The order questions are asked in: what still has time first, then undated, then what has closed. */
export function questionOrder(entries: TrackerEntry[], now = new Date()): TrackerEntry[] {
  const place = (entry: TrackerEntry) => {
    const left = daysLeft(entry.deadline, now)
    if (left === null) return 1e6
    return left >= 0 ? left : 2e6 - left
  }
  return [...entries].sort((a, b) => place(a) - place(b))
}

/** Which group a status belongs to. Mirrors ApplicationTracker.bucketFor on the backend. */
export function bucketFor(status: TrackerStatus, deadline: string | null, now = Date.now()): TrackerBucket {
  if (status === "pending") return "needs_answer"
  if (status === "started") return "unfinished"
  if (status === "submitted") return deadline && Date.parse(deadline) < now ? "awaiting_answer" : "submitted"
  return "closed"
}

/** The tracker with one entry given a new status, so the page moves at once. */
export function withStatus(buckets: TrackerBuckets, entryId: string, status: TrackerStatus, now = Date.now()): TrackerBuckets {
  const entry = BUCKET_ORDER.flatMap((bucket) => buckets[bucket]).find((row) => row._id === entryId)
  if (!entry) return buckets
  const bucket = bucketFor(status, entry.deadline, now)
  const next = Object.fromEntries(BUCKET_ORDER.map((id) => [id, buckets[id].filter((row) => row._id !== entryId)])) as TrackerBuckets
  const moved = { ...entry, status, bucket }
  // Answers read newest first; everything else by when it closes.
  next[bucket] =
    bucket === "closed"
      ? [moved, ...next.closed]
      : [...next[bucket], moved].sort((a, b) => (Date.parse(a.deadline ?? "") || Infinity) - (Date.parse(b.deadline ?? "") || Infinity))
  return next
}

/** A day on the reader's own calendar, as one number: 20261231. */
export const dayKey = (date: Date) => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()

export type TrackerDays = {
  /** Days something closes, soonest first. */
  days: { key: number; date: Date; entries: TrackerEntry[] }[]
  /** Still waiting on the person, with no date to put them on. */
  undated: TrackerEntry[]
  /** Never answered, and closed since. */
  past: TrackerEntry[]
}

/** Everything not finished, on the day it closes. */
export function trackerDays(entries: TrackerEntry[], now = new Date()): TrackerDays {
  const open = entries.filter((entry) => entry.bucket !== "closed" && entry.bucket !== "awaiting_answer")
  const byDay = new Map<number, { key: number; date: Date; entries: TrackerEntry[] }>()
  const out: TrackerDays = { days: [], undated: [], past: [] }
  for (const entry of open) {
    const left = daysLeft(entry.deadline, now)
    if (left === null) {
      if (entry.bucket !== "submitted") out.undated.push(entry)
      continue
    }
    if (left < 0) {
      out.past.push(entry)
      continue
    }
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + left)
    const key = dayKey(date)
    const day = byDay.get(key) ?? { key, date, entries: [] }
    day.entries.push(entry)
    byDay.set(key, day)
  }
  out.days = [...byDay.values()].sort((a, b) => a.key - b.key)
  out.past.reverse()
  return out
}

/** What goes into the person's own calendar, or null when there is no day to put it on. */
export function calendarItemOf(entry: TrackerEntry, siteUrl: string): CalendarItem | null {
  if (!entry.deadline || Number.isNaN(Date.parse(entry.deadline))) return null
  const title = entry.contentTitle || "Untitled listing"
  return {
    // An event's date here is the last day to register, or the day itself when it has none.
    title: entry.contentType === "event" ? title : `Deadline: ${title}`,
    url: `${siteUrl}${hrefFor(entry)}`,
    start: entry.deadline,
    allDay: true,
    details: entry.contentProvider ?? undefined,
  }
}
