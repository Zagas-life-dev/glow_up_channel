import { describe, expect, it } from "vitest"
import { EMPTY_BUCKETS, type TrackerEntry } from "./types"
import { closingSoon, daysLeft, journeyOf, searchEntries, trackerStats } from "./view"

function entry(id: string, extra: Partial<TrackerEntry> = {}): TrackerEntry {
  return {
    _id: id,
    contentType: "opportunity",
    contentId: id,
    status: "pending",
    bucket: "needs_answer",
    clickedAt: "",
    lastClickedAt: "",
    returnedAt: null,
    awayMs: null,
    answeredAt: null,
    reason: null,
    issue: null,
    issueNote: null,
    reminderAt: null,
    clickCount: 1,
    contentTitle: "Untitled",
    contentCategory: null,
    contentProvider: null,
    contentUrl: null,
    deadline: null,
    ...extra,
  }
}

const NOW = new Date(2026, 11, 8, 12)
const inDays = (n: number) => new Date(2026, 11, 8 + n, 18).toISOString()

describe("journeyOf", () => {
  it("places each status on the four steps", () => {
    expect(journeyOf(entry("a"))).toEqual({ step: 1, ended: false })
    expect(journeyOf(entry("a", { status: "started" })).step).toBe(2)
    expect(journeyOf(entry("a", { status: "submitted" })).step).toBe(3)
    expect(journeyOf(entry("a", { status: "accepted" })).step).toBe(4)
    expect(journeyOf(entry("a", { status: "not_for_me" }))).toEqual({ step: 1, ended: true })
  })
})

describe("closingSoon", () => {
  it("keeps open, actionable entries closing within a week, soonest first", () => {
    const buckets = {
      ...EMPTY_BUCKETS,
      needs_answer: [entry("late", { deadline: inDays(6) }), entry("gone", { deadline: inDays(-1) })],
      unfinished: [entry("soon", { bucket: "unfinished", deadline: inDays(1) }), entry("far", { deadline: inDays(20) })],
      submitted: [entry("sent", { bucket: "submitted", deadline: inDays(2) })],
    }
    expect(closingSoon(buckets, 7, NOW).map((e) => e._id)).toEqual(["soon", "late"])
    expect(daysLeft(inDays(0), NOW)).toBe(0)
  })
})

describe("trackerStats", () => {
  it("counts sent, waiting, accepted and unanswered", () => {
    const stats = trackerStats({
      ...EMPTY_BUCKETS,
      needs_answer: [entry("n")],
      submitted: [entry("s", { status: "submitted", bucket: "submitted" })],
      closed: [entry("c", { status: "accepted", bucket: "closed" })],
    })
    expect(stats).toEqual({ sent: 2, waiting: 1, accepted: 1, needs: 1, total: 3 })
  })
})

describe("searchEntries", () => {
  const list = [
    entry("a", { contentTitle: "Chevening Scholarship 2027" }),
    entry("b", { contentTitle: "Frontend developer", contentProvider: "Paystack" }),
  ]
  it("forgives typos and matches the organisation", () => {
    expect(searchEntries(list, "scholarhsip").map((e) => e._id)).toEqual(["a"])
    expect(searchEntries(list, "paystack").map((e) => e._id)).toEqual(["b"])
    expect(searchEntries(list, "")).toBe(list)
  })
})
