import { afterEach, describe, expect, it, vi } from "vitest"

import {
  containingPlaylistMeta,
  fetchContainingPlaylists,
  findHighlightItem,
  membershipSignature,
  mineFromContext,
  playlistItemLink,
  playlistRowDomId,
  type ContainingPlaylist,
} from "./listing-playlists"

const row = (over: Partial<ContainingPlaylist> = {}): ContainingPlaylist => ({
  _id: "p1",
  name: "Jobs",
  isPublic: true,
  coverImage: null,
  itemCount: 12,
  types: ["job"],
  position: 3,
  itemId: "e3",
  mine: true,
  ownerName: null,
  ...over,
})

describe("playlistItemLink", () => {
  it("opens the playlist at the listing", () => {
    expect(playlistItemLink("abc", "L1")).toBe("/playlists/abc?item=L1")
  })

  it("escapes odd ids", () => {
    expect(playlistItemLink("a/b", "x y")).toBe("/playlists/a%2Fb?item=x%20y")
  })

  it("row dom ids are stable", () => {
    expect(playlistRowDomId("e3")).toBe("playlist-item-e3")
  })
})

describe("findHighlightItem", () => {
  const items = [
    { _id: "e1", contentId: "L1" },
    { _id: "e2", contentId: "L2" },
  ]

  it("matches on the listing id", () => {
    expect(findHighlightItem(items, "L2")?._id).toBe("e2")
  })

  it("falls back to the entry id", () => {
    expect(findHighlightItem(items, "e1")?._id).toBe("e1")
  })

  it("returns null for a missing or empty param", () => {
    expect(findHighlightItem(items, "nope")).toBeNull()
    expect(findHighlightItem(items, "")).toBeNull()
    expect(findHighlightItem(items, null)).toBeNull()
  })
})

describe("containingPlaylistMeta", () => {
  it("own public list: just the position", () => {
    expect(containingPlaylistMeta(row())).toBe("#3 of 12")
  })

  it("own private list says so", () => {
    expect(containingPlaylistMeta(row({ isPublic: false }))).toBe("Private · #3 of 12")
  })

  it("someone else's list names them", () => {
    expect(containingPlaylistMeta(row({ mine: false, ownerName: "Ada" }))).toBe("by Ada · #3 of 12")
  })

  it("no position: item count instead", () => {
    expect(containingPlaylistMeta(row({ position: null, itemCount: 1 }))).toBe("1 item")
  })
})

describe("mineFromContext + membershipSignature", () => {
  const lists = [
    { _id: "b", name: "B", isPublic: false, items: [{ _id: "x", contentId: "L9", contentType: "job" }, { _id: "y", contentId: "L1", contentType: "job" }] },
    { _id: "a", name: "A", isPublic: true, items: [{ _id: "z", contentId: "L1", contentType: "event" }] },
    { _id: "c", name: "C", isPublic: true, items: [{ _id: "w", contentId: "L2", contentType: "job" }] },
    // The same list from /shared as well as /my: listed once.
    { _id: "a", name: "A", isPublic: true, items: [{ _id: "z", contentId: "L1", contentType: "event" }] },
  ]

  it("finds own lists holding the listing with its position", () => {
    const out = mineFromContext(lists, "L1")
    expect(out.map((p) => [p._id, p.position, p.itemId])).toEqual([
      ["b", 2, "y"],
      ["a", 1, "z"],
    ])
    expect(out.every((p) => p.mine)).toBe(true)
  })

  it("signature is sorted and changes when membership changes", () => {
    expect(membershipSignature(lists, "L1")).toBe("a,a,b")
    expect(membershipSignature(lists.slice(0, 1), "L1")).toBe("b")
    expect(membershipSignature(lists, "L404")).toBe("")
  })
})

describe("fetchContainingPlaylists", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  it("calls the endpoint with the token and normalises the answer", async () => {
    window.localStorage.setItem("accessToken", "tok")
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, data: { mine: [row()] } })))
    vi.stubGlobal("fetch", fetchMock)
    const out = await fetchContainingPlaylists("job", "L1")
    expect(out.mine).toHaveLength(1)
    expect(out.public).toEqual([])
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("http://backend.test/api/playlists/containing/job/L1")
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok")
  })

  it("throws on a failed request so the caller can fall back", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })))
    await expect(fetchContainingPlaylists("job", "L1")).rejects.toThrow()
  })
})
