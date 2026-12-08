/**
 * Read-only views over the tracker for the tracker page: where each entry is on
 * its way, what closes soon, the headline numbers, and a typo-tolerant search
 * (lib/search/fuzzy, the same engine as the search page).
 */

import { relevance, understandQuery, type UnderstoodQuery } from "@/lib/search/fuzzy"
import { BUCKET_ORDER, type TrackerBuckets, type TrackerEntry } from "./types"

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
