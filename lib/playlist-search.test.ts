import { describe, expect, it } from "vitest"
import type { Playlist } from "@/contexts/playlist-context"
import { pickedForYou, playlistCategoryRows, searchShelf, topCategoriesFor } from "./playlist-search"

function list(id: string, name: string, extra: Partial<Playlist> = {}): Playlist {
  return {
    _id: id,
    name,
    description: "",
    hashtags: [],
    isPublic: true,
    items: [],
    createdBy: { _id: "u", email: "u@example.com" },
    collaborators: [],
    createdAt: "",
    updatedAt: "",
    itemCount: 0,
    ...extra,
  } as Playlist
}

describe("searchShelf", () => {
  const shelf = [
    list("a", "Design jobs"),
    list("b", "Fully funded scholarships abroad"),
    list("c", "Dev roles", { items: [{ title: "Python developer at Paystack" } as Playlist["items"][number]] }),
  ]

  it("forgives typos", () => {
    expect(searchShelf(shelf, "scholarhsips").map((p) => p._id)).toEqual(["b"])
  })

  it("finds a list by the listings inside it", () => {
    expect(searchShelf(shelf, "python").map((p) => p._id)).toContain("c")
  })

  it("keeps the shelf when the box is empty", () => {
    expect(searchShelf(shelf, "  ")).toBe(shelf)
  })
})

describe("personal picks", () => {
  it("ranks lists by the reader's strongest categories", () => {
    const lists = [list("x", "X", { categories: ["arts"] }), list("y", "Y", { categories: ["tech"] }), list("z", "Z")]
    expect(pickedForYou(lists, ["tech", "arts"]).map((p) => p._id)).toEqual(["y", "x"])
    expect(pickedForYou(lists, [])).toEqual([])
  })

  it("reads categories from tag weights", () => {
    expect(topCategoriesFor(new Map())).toEqual([])
    expect(topCategoriesFor(null)).toEqual([])
  })

  it("lists only categories with playlists, biggest first", () => {
    const rows = playlistCategoryRows({ tech: 2, scholarships: 5, nope: 3 })
    expect(rows.map((r) => r.category.id)).toEqual(["scholarships", "tech"])
  })
})
