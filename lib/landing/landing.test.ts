import { describe, expect, it, vi } from "vitest"

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }))

import type { Listing } from "@/lib/feed-shelves"
import { buildLanding, matches } from "./build"
import { HEAD_START, countNow, newClimb, roundedMembers } from "./member-count"
import { BLANKS, fill, indexOf, optionsFor, parsePick, type Pick3 } from "./words"

const NOW = Date.parse("2026-12-31T18:00:00Z")
const make = (id: string, over: Partial<Listing> = {}): Listing => ({
  _id: id,
  title: `Listing ${id}`,
  type: "opportunity",
  canonicalTags: ["type:scholarship", "level:student"],
  countries: ["Nigeria"],
  anywhere: false,
  dates: { applicationDeadline: "2027-01-08T00:00:00.000Z" },
  metrics: { viewCount: 1 },
  ...over,
})

describe("member count", () => {
  it("starts 500 under, climbs one a second, and never passes the real total", () => {
    const climb = newClimb(19186, NOW)
    expect(countNow(19186, climb, NOW)).toBe(19186 - HEAD_START)
    expect(countNow(19186, climb, NOW + 1000)).toBe(18687)
    expect(countNow(19186, climb, NOW + 500_000)).toBe(19186)
    expect(countNow(19186, climb, NOW + 9_000_000)).toBe(19186)
  })
  it("moves on when somebody joins, and copes with a small or shrinking total", () => {
    const climb = newClimb(19186, NOW)
    expect(countNow(19190, climb, NOW + 9_000_000)).toBe(19190)
    expect(countNow(100, climb, NOW)).toBe(100)
    expect(newClimb(300, NOW).from).toBe(0)
    expect(countNow(19186, climb, NOW - 5000)).toBe(18686)
  })
  it("is said in round thousands, rounded down", () => {
    expect(roundedMembers(19186)).toBe("19,000+")
  })
})

describe("the sentence", () => {
  const items = [
    make("a"),
    make("b", { dates: { applicationDeadline: "2026-12-31T00:00:00.000Z" } }),
    make("c", { type: "job", canonicalTags: ["type:job", "level:entry"], countries: ["Kenya"] }),
    make("d", { countries: [], anywhere: true }),
    make("e", { type: "event", canonicalTags: ["type:event"], dates: { startDate: "2026-12-31T20:00:00.000Z" } }),
    make("f", { type: "resource", canonicalTags: ["type:scholarship"], dates: undefined, countries: [], anywhere: true }),
    make("g", { type: "resource", canonicalTags: [], dates: undefined, isPremium: true, countries: [], anywhere: true }),
  ]
  const data = buildLanding(items, 19186, NOW)

  it("counts every sentence exactly as filtering would", () => {
    for (let what = 0; what < BLANKS[0].length; what++)
      for (let who = 0; who < BLANKS[1].length; who++)
        for (let where = 0; where < BLANKS[2].length; where++) {
          const pick: Pick3 = [what, who, where]
          expect(data.counts[indexOf(pick)]).toBe(items.filter((item) => matches(item, pick)).length)
        }
  })
  it("says what closes today, and never counts an event as closing", () => {
    expect(data.closing[indexOf([0, 0, 0])]).toBe(1)
    expect(data.closing[indexOf([7, 0, 0])]).toBe(0)
  })
  it("keeps paid guides out of 'free guides'", () => {
    expect(data.counts[indexOf([8, 0, 0])]).toBe(1)
  })
  it("filters from the top down", () => {
    // Kenya picked does not shrink the choices of what.
    expect(optionsFor(data.counts, [1, 0, 2], 0).find((row) => row.label === "jobs")?.count).toBe(1)
    expect(optionsFor(data.counts, [2, 0, 0], 2).map((row) => row.label)).toEqual(["anywhere", "in Kenya"])
  })
  it("clears a later word that would leave nothing", () => {
    expect(fill(data.counts, [1, 1, 1], 0, 2)).toEqual([2, 0, 0])
  })
  it("reads a sentence from a link and refuses anything else", () => {
    expect(parsePick("1.2.0")).toEqual([1, 2, 0])
    for (const bad of [null, "", "1.2", "9.0.0", "-1.0.0", "1.2.0.0", "a.b.c"]) expect(parsePick(bad)).toBeNull()
  })
  it("falls back to this week on a quiet day", () => {
    expect(data.soon.when).toBe("this week")
  })
})
