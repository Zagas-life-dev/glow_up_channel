import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { getPublicPlaylist, getSeoPlaylist } from "@/lib/content-metadata"

/** The playlist page's first HTML waits on this fetch, so it must be bounded and safe. */
describe("getPublicPlaylist", () => {
  const ok = (playlist: Record<string, unknown>) =>
    new Response(JSON.stringify({ success: true, data: { playlist } }), { status: 200 })

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://api.test/")
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it("returns the full public copy, so the page can render items from it", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok({ _id: "p1", name: "Lagos jobs", isPublic: true, items: [{ _id: "i1" }], createdBy: { _id: "u1" } }))
    vi.stubGlobal("fetch", fetchMock)
    const p = await getPublicPlaylist("p1")
    expect(p?.items).toEqual([{ _id: "i1" }])
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/api/playlists/p1")
  })

  it("bounds the fetch with a timeout signal and keeps the revalidate cache", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok({ name: "x" }))
    vi.stubGlobal("fetch", fetchMock)
    await getPublicPlaylist("p2")
    const init = fetchMock.mock.calls[0][1]
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(init.next).toEqual({ revalidate: 300 })
  })

  it("gives null for a private list, an error status or a failed/aborted fetch", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok({ name: "Mine", isPublic: false })))
    expect(await getPublicPlaylist("p3")).toBeNull()
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 403 })))
    expect(await getPublicPlaylist("p4")).toBeNull()
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError")))
    expect(await getSeoPlaylist("p5")).toBeNull()
  })
})
