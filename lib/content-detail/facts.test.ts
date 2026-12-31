import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { eventFacts, jobFacts, opportunityFacts, resourceFacts } from "./facts"

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-12-31T09:00:00Z"))
})
afterEach(() => vi.useRealTimers())

describe("fact boxes", () => {
  it("says when it closes, what it is worth and where it is open", () => {
    expect(
      opportunityFacts({
        dates: { applicationDeadline: "2026-12-31T00:00:00.000Z" },
        financial: { amount: 100000, currency: "EUR" },
        location: { isRemote: true, remoteCountries: ["NG", "KE", "GH"] },
      }).map((f) => [f.label, f.hot ?? false]),
    ).toEqual([["Closes", true], ["Worth", false], ["Open in", false]])
  })

  it("gives the box of a missing amount to the kind, never a guess", () => {
    expect(opportunityFacts({ type: "grant", dates: {}, financial: { isPaid: false }, location: { country: "Nigeria" } })).toEqual([
      { label: "Closes", value: "No date given" },
      { label: "Kind", value: "Grant" },
      { label: "Open in", value: "Nigeria" },
    ])
  })

  it("counts down only when it is near", () => {
    const at = (date: string) => jobFacts({ dates: { applicationDeadline: date } })[0]
    // The last minute of the day in UTC is already tomorrow in Lagos.
    expect(at("2026-12-31T23:59:59.000Z")).toEqual({ label: "Closes", value: "Today", hot: true })
    expect(at("2027-01-01T00:00:00.000Z")).toEqual({ label: "Closes", value: "Tomorrow", hot: true })
    expect(at("2027-01-10T00:00:00.000Z")).toEqual({ label: "Closes", value: "In 10 days", hot: false })
    expect(at("2027-02-20T00:00:00.000Z")).toEqual({ label: "Closes", value: "20 Feb", hot: false })
    expect(at("2027-11-20T00:00:00.000Z")).toEqual({ label: "Closes", value: "20 Nov 2027", hot: false })
    expect(at("2026-12-30T00:00:00.000Z")).toEqual({ label: "Closed", value: "30 Dec" })
  })

  it("names the job type in words and the town", () => {
    expect(jobFacts({ dates: {}, jobType: "graduate-trainee", location: { country: "Nigeria", city: "Lagos" } }).slice(1)).toEqual([
      { label: "Type", value: "Graduate trainee" },
      { label: "Where", value: "Lagos" },
    ])
  })

  it("shows an event's day", () => {
    expect(eventFacts({ dates: { startDate: "2027-01-09T10:00:00.000Z" }, location: { isRemote: true } })).toEqual([
      { label: "Date", value: "Sat 9 Jan", hot: false },
      { label: "Ticket", value: "Free", hot: false },
      { label: "Where", value: "Online" },
    ])
  })

  it("shows a resource's length", () => {
    expect(resourceFacts({ hasFile: true, pageCount: 138, category: "guide" }, "On UP")).toEqual([
      { label: "Price", value: "Free", hot: true },
      { label: "Length", value: "138 pages" },
      { label: "Kind", value: "Guide" },
    ])
  })
})
