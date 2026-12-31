import { describe, expect, it } from "vitest"
import {
  NO_WORDS,
  buildShelves,
  daysLeft,
  matchWords,
  pickWord,
  readyMade,
  searchListings,
  sortListings,
  spread,
  stillOpen,
  wordOptions,
  type Listing,
  type Words,
} from "@/lib/feed-shelves"

const NOW = Date.parse("2026-12-31T10:00:00.000Z")
const DAY = 24 * 60 * 60 * 1000

function job(id: string, tags: string[], over: Record<string, unknown> = {}): Listing {
  return { _id: id, title: `Job ${id}`, type: "job", company: `Company ${id}`, canonicalTags: tags, metrics: { viewCount: 0 }, ...over }
}

describe("dates", () => {
  it("keeps a listing open through the whole of its last day", () => {
    const today = job("a", [], { dates: { applicationDeadline: "2026-12-31T00:00:00.000Z" } })
    const yesterday = job("b", [], { dates: { applicationDeadline: "2026-12-30T00:00:00.000Z" } })
    expect(stillOpen(today, NOW)).toBe(true)
    expect(daysLeft(today, NOW)).toBe(0)
    expect(stillOpen(yesterday, NOW)).toBe(false)
  })

  it("keeps a listing with no date", () => {
    expect(stillOpen(job("a", []), NOW)).toBe(true)
    expect(daysLeft(job("a", []), NOW)).toBeNull()
  })

  it("keeps an event that has started but not finished", () => {
    const event: Listing = {
      _id: "e",
      title: "Expo",
      type: "event",
      dates: { startDate: new Date(NOW - 2 * DAY).toISOString(), endDate: new Date(NOW + DAY).toISOString() },
    }
    expect(stillOpen(event, NOW)).toBe(true)
  })
})

describe("spread", () => {
  it("keeps one organiser's listings apart and loses none", () => {
    const items = [
      job("1", [], { company: "A" }),
      job("2", [], { company: "A" }),
      job("3", [], { company: "B" }),
      job("4", [], { company: "C" }),
    ]
    const out = spread(items, 1)
    expect(out.map((item) => item._id)).toEqual(["1", "3", "2", "4"])
  })

  it("still shows everything when there is only one organiser", () => {
    expect(spread([job("1", [], { company: "A" }), job("2", [], { company: "A" })])).toHaveLength(2)
  })
})

describe("buildShelves", () => {
  it("puts the most seen first, in exact order", () => {
    const items = Array.from({ length: 6 }, (_, i) => job(String(i), [], { metrics: { viewCount: i * 10 } }))
    const { shelves } = buildShelves("jobs", items, NOW)
    expect(shelves[0].id).toBe("top")
    expect(shelves[0].items.map((item) => item._id)).toEqual(["5", "4", "3", "2", "1", "0"])
  })

  it("leaves out a shelf with fewer than three listings", () => {
    const { shelves } = buildShelves("jobs", [job("1", []), job("2", [])], NOW)
    expect(shelves).toEqual([])
  })

  it("holds nothing for an empty feed", () => {
    expect(buildShelves("events", [], NOW)).toEqual({ lead: [], sponsored: [], shelves: [] })
  })
})

describe("sentence with blanks", () => {
  it("lets everything through until a blank is filled", () => {
    const items = [job("1", []), job("2", [])]
    expect(matchWords(items, NO_WORDS)).toHaveLength(2)
    expect(wordOptions("jobs", items, NO_WORDS, 0)[0]).toEqual({ id: "", label: "all jobs", count: 2 })
  })

  describe("filters from the top down", () => {
    const items = [
      job("1", ["work:remote", "level:student", "industry:technology"]),
      job("2", ["work:remote", "community:women", "industry:finance"]),
      job("3", ["type:internship", "level:student", "industry:finance"]),
    ]
    const counts = (words: Words, blank: number) => Object.fromEntries(wordOptions("jobs", items, words, blank).map((o) => [o.id, o.count]))

    it("never narrows a blank by the ones after it", () => {
      expect(counts(["", "women", "tech"], 0)).toEqual(counts(NO_WORDS, 0))
      expect(counts(["", "", "tech"], 1)).toEqual(counts(NO_WORDS, 1))
    })

    it("narrows a blank by the ones before it", () => {
      expect(counts(["internships", "", ""], 2)).toEqual({ "": 1, finance: 1 })
      expect(counts(["remote", "women", ""], 2)).toEqual({ "": 1, finance: 1 })
    })

    it("keeps a later pick that still has listings and clears one that does not", () => {
      expect(pickWord(items, ["remote", "", "finance"], 0, "internships")).toEqual(["internships", "", "finance"])
      expect(pickWord(items, ["remote", "women", "finance"], 0, "internships")).toEqual(["internships", "", "finance"])
      expect(pickWord(items, ["remote", "", "tech"], 0, "internships")).toEqual(["internships", "", ""])
    })
  })

  it("offers no ready-made sentence without listings behind it", () => {
    expect(readyMade("jobs", [job("1", [])])).toEqual([])
  })
})

describe("typed search", () => {
  const items = [job("1", [], { title: "Accountant at a bank" }), job("2", [], { title: "Driver" })]

  it("fixes a typo and says so", () => {
    const found = searchListings(items, "acountant")
    expect(found.items.map((item) => item._id)).toEqual(["1"])
    expect(found.corrected).toBe("accountant")
  })

  it("returns everything for an empty box", () => {
    expect(searchListings(items, "  ").items).toHaveLength(2)
  })
})

it("sorts by newest and by closest date", () => {
  const items = [
    job("old", [], { publishedAt: "2026-12-01T00:00:00.000Z", dates: { applicationDeadline: "2027-01-02T00:00:00.000Z" } }),
    job("new", [], { publishedAt: "2026-12-20T00:00:00.000Z", dates: { applicationDeadline: "2027-02-02T00:00:00.000Z" } }),
  ]
  expect(sortListings(items, "new")[0]._id).toBe("new")
  expect(sortListings(items, "soon")[0]._id).toBe("old")
})
