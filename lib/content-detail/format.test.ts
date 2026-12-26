import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { closingLine, splitPoints, whoCanApply } from "@/lib/content-detail/format"

describe("closingLine", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-26T14:00:00Z"))
  })
  afterEach(() => vi.useRealTimers())

  it("counts the days to a date-only deadline", () => {
    expect(closingLine("2026-12-31T00:00:00.000Z")).toEqual({ text: "Closes in 5 days, on Dec 31, 2026", urgent: false })
  })

  it("is urgent in the last three days", () => {
    expect(closingLine("2026-12-29T00:00:00.000Z")).toEqual({ text: "Closes in 3 days, on Dec 29, 2026", urgent: true })
    expect(closingLine("2026-12-27T00:00:00.000Z")).toEqual({ text: "Closes tomorrow, Dec 27, 2026", urgent: true })
  })

  it("does not call a listing closed on its closing day", () => {
    // Stored as midnight at the start of the day, so its timestamp is already past.
    expect(closingLine("2026-12-26T00:00:00.000Z")).toEqual({ text: "Closes today, Dec 26, 2026", urgent: true })
    expect(closingLine("2026-12-25T00:00:00.000Z")).toEqual({ text: "Closed Dec 25, 2026", urgent: false })
  })

  it("shows only the date when it is far off", () => {
    expect(closingLine("2027-06-01T00:00:00.000Z")?.text).toBe("Closes Jun 1, 2027")
  })

  it("takes other wording for events", () => {
    expect(closingLine("2026-12-28T00:00:00.000Z", { open: "Starts", closed: "Started" })?.text).toBe("Starts in 2 days, on Dec 28, 2026")
  })

  it("has nothing to say without a usable date", () => {
    expect(closingLine(null)).toBeNull()
    expect(closingLine("soon")).toBeNull()
  })
})

describe("splitPoints", () => {
  it("splits text that is already a list", () => {
    expect(splitPoints("- Be Nigerian\n- Be under 30")).toEqual(["Be Nigerian", "Be under 30"])
    expect(splitPoints("Be Nigerian | Be under 30")).toEqual(["Be Nigerian", "Be under 30"])
  })

  it("leaves prose, long lines and long lists alone", () => {
    expect(splitPoints("Open to Nigerians under 30 who live in Lagos.")).toBeNull()
    expect(splitPoints(`Short line\n${"x".repeat(161)}`)).toBeNull()
    expect(splitPoints("a\nb\nc\nd\ne\nf\ng")).toBeNull()
    expect(splitPoints(undefined)).toBeNull()
  })
})

describe("whoCanApply", () => {
  it("reads the structured requirements first", () => {
    const points = whoCanApply({
      eligibility: "one | two",
      requirements: { educationLevel: "undergraduate", ageRange: "16-25", skills: [], experience: null },
    })
    expect(points).toEqual([
      { label: "Education", text: "Undergraduate" },
      { label: "Age", text: "16-25" },
    ])
  })

  it("falls back to eligibility text that is a list, and never guesses from prose", () => {
    expect(whoCanApply({ requirements: { other: "Be Nigerian | Be under 30" } })).toEqual([
      { text: "Be Nigerian" },
      { text: "Be under 30" },
    ])
    expect(whoCanApply({ eligibility: "Anyone who meets the rules on the site." })).toEqual([])
    expect(whoCanApply(null)).toEqual([])
  })
})
