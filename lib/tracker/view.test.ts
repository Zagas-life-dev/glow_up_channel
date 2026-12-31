import { describe, expect, it } from "vitest"
import { EMPTY_BUCKETS, type TrackerEntry } from "./types"
import {
  bucketFor,
  calendarItemOf,
  closingSoon,
  closingText,
  daysLeft,
  journeyOf,
  questionOrder,
  searchEntries,
  trackerDays,
  trackerStats,
  withStatus,
} from "./view"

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

describe("questionOrder", () => {
  it("asks about what still has time first, and what has closed last", () => {
    const list = [entry("gone", { deadline: inDays(-2) }), entry("undated"), entry("later", { deadline: inDays(9) }), entry("today", { deadline: inDays(0) })]
    expect(questionOrder(list, NOW).map((e) => e._id)).toEqual(["today", "later", "undated", "gone"])
  })
})

describe("closingText", () => {
  it("counts days", () => {
    expect([null, inDays(-1), inDays(0), inDays(1), inDays(5)].map((d) => closingText(d, NOW))).toEqual([
      "No closing date",
      "Closed",
      "Last day",
      "1 day left",
      "5 days left",
    ])
  })
})

describe("withStatus", () => {
  it("moves the entry, keeps the rest, and puts it back on undo", () => {
    const before = { ...EMPTY_BUCKETS, needs_answer: [entry("a", { deadline: inDays(3) }), entry("b", { deadline: inDays(5) })] }
    const sent = withStatus(before, "a", "submitted", NOW.getTime())
    expect(sent.needs_answer.map((e) => e._id)).toEqual(["b"])
    expect(sent.submitted[0]).toMatchObject({ _id: "a", status: "submitted", bucket: "submitted" })
    expect(before.needs_answer).toHaveLength(2)
    const undone = withStatus(sent, "a", "pending", NOW.getTime())
    expect(undone.needs_answer.map((e) => e._id)).toEqual(["a", "b"])
    expect(undone.submitted).toEqual([])
  })
  it("follows the backend's rule for something sent after its deadline", () => {
    expect(bucketFor("submitted", inDays(-1), NOW.getTime())).toBe("awaiting_answer")
    expect(bucketFor("submitted", null, NOW.getTime())).toBe("submitted")
    expect(bucketFor("not_for_me", null, NOW.getTime())).toBe("closed")
  })
})

describe("trackerDays", () => {
  it("groups by closing day and leaves finished ones out", () => {
    const { days, undated, past } = trackerDays(
      [
        entry("b", { deadline: inDays(2) }),
        entry("a", { deadline: inDays(0) }),
        entry("b2", { deadline: inDays(2), bucket: "submitted", status: "submitted" }),
        entry("none"),
        entry("sentUndated", { bucket: "submitted", status: "submitted" }),
        entry("missed", { deadline: inDays(-3) }),
        entry("done", { deadline: inDays(1), bucket: "closed", status: "accepted" }),
      ],
      NOW,
    )
    expect(days.map((d) => [d.key, d.entries.map((e) => e._id)])).toEqual([
      [20261208, ["a"]],
      [20261210, ["b", "b2"]],
    ])
    expect(undated.map((e) => e._id)).toEqual(["none"])
    expect(past.map((e) => e._id)).toEqual(["missed"])
  })
})

describe("calendarItemOf", () => {
  it("names a deadline as one, and an event as itself", () => {
    const job = calendarItemOf(entry("j", { contentType: "job", contentTitle: "Nurse", deadline: inDays(2) }), "https://up.test")
    expect(job).toMatchObject({ title: "Deadline: Nurse", url: "https://up.test/jobs/j", allDay: true })
    expect(calendarItemOf(entry("e", { contentType: "event", contentTitle: "Expo", deadline: inDays(2) }), "")?.title).toBe("Expo")
    expect(calendarItemOf(entry("x"), "")).toBeNull()
  })
})
