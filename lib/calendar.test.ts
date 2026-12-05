import { describe, expect, it } from "vitest"
import { googleCalendarUrl, icsContent } from "./calendar"

const deadline = { title: "Deadline: Chevening, 2027", url: "https://www.glowupchannel.com/opportunities/abc", start: "2026-12-12T23:59:00Z", allDay: true }

describe("calendar", () => {
  it("Google link: all-day on the deadline's date", () => {
    const u = new URL(googleCalendarUrl(deadline)!)
    expect(u.host).toBe("calendar.google.com")
    expect(u.searchParams.get("dates")).toBe("20261212/20261213")
    expect(u.searchParams.get("details")).toContain(deadline.url)
  })

  it("ics: all-day with alarms 3 days and 1 day before, text escaped", () => {
    const ics = icsContent(deadline, new Date("2026-12-05T10:00:00Z"))!
    expect(ics).toContain("DTSTART;VALUE=DATE:20261212")
    expect(ics).toContain("DTEND;VALUE=DATE:20261213")
    expect(ics).toContain("TRIGGER:-P3D")
    expect(ics).toContain("TRIGGER:-P1D")
    expect(ics).toContain("SUMMARY:Deadline: Chevening\\, 2027")
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true)
  })

  it("timed event: end defaults to 2 hours after start", () => {
    const ics = icsContent({ title: "Meetup", url: "https://x/e/1", start: "2026-12-20T15:00:00Z" })!
    expect(ics).toContain("DTSTART:20261220T150000Z")
    expect(ics).toContain("DTEND:20261220T170000Z")
  })

  it("bad date: no link, no file", () => {
    expect(googleCalendarUrl({ ...deadline, start: "nope" })).toBeNull()
    expect(icsContent({ ...deadline, start: "nope" })).toBeNull()
  })
})
