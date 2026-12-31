import { describe, expect, it } from "vitest"
import type { Playlist } from "@/contexts/playlist-context"
import { buildListShelves, closingLabel, listWordOptions, listsOn, readyLists, sortLists } from "@/lib/playlist-shelves"

function list(id: string, over: Partial<Playlist> = {}): Playlist {
  return {
    _id: id,
    name: `List ${id}`,
    categories: [],
    items: [],
    itemCount: 8,
    saveCount: 0,
    isPublic: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    createdBy: { _id: "up", firstName: "UP" },
    ...over,
  } as unknown as Playlist
}
const items = (...ids: string[]) => ids.map((contentId) => ({ contentId, contentType: "job" })) as unknown as Playlist["items"]
const NONE = { closing: new Set<string>(), mine: [] }

describe("closing this week", () => {
  const closing = new Set(["a", "b"])
  it("counts, and says when only part of the list was looked at", () => {
    expect(closingLabel(list("1", { items: items("a"), itemCount: 1 }), closing)).toBe("1 closes this week")
    expect(closingLabel(list("1", { items: items("a", "b", "c"), itemCount: 3 }), closing)).toBe("2 close this week")
    expect(closingLabel(list("1", { items: items("a", "c"), itemCount: 12 }), closing)).toBe("1+ close this week")
    expect(closingLabel(list("1", { items: items("c") }), closing)).toBeNull()
    expect(closingLabel(list("1", { items: items("a") }), null)).toBeNull()
  })
  it("puts the list with most closing first, and needs two", () => {
    const three = new Set(["a", "b", "c"])
    const lists = [list("one", { items: items("a") }), list("two", { items: items("a", "b") }), list("three", { items: items("a", "b", "c") })]
    expect(listsOn(lists, "soon", { closing: three, mine: [] }).map((l) => l._id)).toEqual(["three", "two"])
  })
})

describe("shelves", () => {
  it("leaves out a shelf with under three lists, and ranks by saves", () => {
    const lists = [1, 2, 3, 4].map((n) => list(String(n), { saveCount: n, categories: n < 3 ? ["remote"] : ["students"] }))
    const shelves = buildListShelves(lists, NONE)
    expect(shelves.map((shelf) => shelf.id)).toEqual(["top"])
    expect(shelves[0].lists.map((l) => l._id)).toEqual(["4", "3", "2", "1"])
  })
  it("shows fresh lists before ones already on a shelf above, and drops none", () => {
    const top = Array.from({ length: 10 }, (_, i) => list(`top${i}`, { saveCount: 50 - i, categories: ["remote"] }))
    const shelves = buildListShelves([...top, list("fresh", { categories: ["remote"] })], NONE)
    const remote = shelves.find((shelf) => shelf.id === "remote")
    expect(remote?.lists[0]._id).toBe("fresh")
    expect(remote?.total).toBe(11)
  })
  it("keeps UP's own lists off the people shelf", () => {
    const lists = [list("up"), list("spaced", { createdBy: { _id: "up", firstName: "UP " } as Playlist["createdBy"] }), list("ada", { createdBy: { _id: "x", firstName: "Ada" } as Playlist["createdBy"] })]
    expect(listsOn(lists, "people", NONE).map((l) => l._id)).toEqual(["ada"])
  })
})

it("sorts by saves without touching the original", () => {
  const lists = [list("a", { saveCount: 1 }), list("b", { saveCount: 9 })]
  expect(sortLists(lists, "saved").map((l) => l._id)).toEqual(["b", "a"])
  expect(lists[0]._id).toBe("a")
})

describe("the search sentence", () => {
  const lists = [
    ...[1, 2, 3].map((n) => list(`s${n}`, { categories: ["scholarships", "students"] })),
    list("i", { categories: ["internships", "tech"] }),
  ]
  it("lets a blank narrow those after it and never those before it", () => {
    const what = listWordOptions(lists, ["scholarships", "students", ""], 0)
    expect(what.map((o) => [o.id, o.count])).toEqual([["", 4], ["scholarships", 3], ["internships", 1]])
    expect(listWordOptions(lists, ["scholarships", "", ""], 2).map((o) => o.id)).toEqual([""])
  })
  it("offers only sentences with several lists", () => {
    expect(readyLists(lists)).toEqual([{ words: ["scholarships", "students", ""], label: "scholarships for students", count: 3 }])
  })
})
