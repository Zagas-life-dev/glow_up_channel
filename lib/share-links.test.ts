import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "sonner"

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }))
import { channelHref, createShareLink, isShareCode, mintShareCode, shareOrCopy } from "@/lib/share-links"
import { getOrCreateAnonId } from "@/lib/anon-id"

const fetchMock = vi.fn(() => Promise.resolve(new Response("{}")))

beforeEach(() => {
  fetchMock.mockClear()
  vi.stubGlobal("fetch", fetchMock)
  localStorage.clear()
  document.cookie = "up_vid=; path=/; max-age=0"
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const sentBody = (i = 0) => JSON.parse((fetchMock.mock.calls[i] as unknown as [string, RequestInit])[1].body as string)

describe("mintShareCode", () => {
  it("makes 10-character base62 codes that do not repeat", () => {
    const codes = new Set(Array.from({ length: 500 }, mintShareCode))
    expect(codes.size).toBe(500)
    for (const c of codes) expect(isShareCode(c) && c.length === 10).toBe(true)
  })
})

describe("createShareLink", () => {
  it("adds a fresh code, drops an old code and src, and registers it", () => {
    const url = new URL(createShareLink({ path: "/jobs/42?s=OldCode123&src=share&tab=info", contentType: "job", contentId: "42", channel: "copy" }))
    expect(url.pathname).toBe("/jobs/42")
    expect(url.searchParams.get("tab")).toBe("info")
    expect(url.searchParams.get("src")).toBeNull()
    const code = url.searchParams.get("s")
    expect(code).not.toBe("OldCode123")
    expect(isShareCode(code)).toBe(true)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [endpoint, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(endpoint).toBe("http://backend.test/api/share-links")
    expect(init.keepalive).toBe(true)
    expect(sentBody()).toEqual({ code, contentType: "job", contentId: "42", channel: "copy" })
  })

  it("gives each channel its own code", () => {
    const wa = channelHref("whatsapp", { path: "/jobs/42", contentType: "job", contentId: "42", text: "Hi" })
    const x = channelHref("x", { path: "/jobs/42", contentType: "job", contentId: "42" })
    expect(wa.startsWith("https://wa.me/?text=")).toBe(true)
    expect(x.startsWith("https://x.com/intent/post")).toBe(true)
    expect(sentBody(0).channel).toBe("whatsapp")
    expect(sentBody(1).channel).toBe("x")
    expect(sentBody(0).code).not.toBe(sentBody(1).code)
  })
})

describe("shareOrCopy", () => {
  it("uses the share sheet when there is one, without waiting on the network first", async () => {
    const share = vi.fn(() => Promise.resolve())
    vi.stubGlobal("navigator", { ...navigator, share })
    const used = await shareOrCopy({ path: "/events/7", contentType: "event", contentId: "7", title: "Party" })
    expect(used).toBe("native")
    expect(sentBody().channel).toBe("native")
    expect((share.mock.calls[0] as unknown as [ShareData])[0].url).toContain("/events/7?s=")
  })

  it("returns null when the share sheet is dismissed", async () => {
    const writeText = vi.fn(() => Promise.resolve())
    const abort = Object.assign(new Error("Share canceled"), { name: "AbortError" })
    vi.stubGlobal("navigator", { clipboard: { writeText }, share: vi.fn(() => Promise.reject(abort)) })
    expect(await shareOrCopy({ path: "/events/7", contentType: "event", contentId: "7" })).toBeNull()
    expect(writeText).not.toHaveBeenCalled()
  })

  it("copies the link when the share sheet cannot open", async () => {
    const writeText = vi.fn(() => Promise.resolve())
    const refused = Object.assign(new Error("Permission denied"), { name: "NotAllowedError" })
    vi.stubGlobal("navigator", { clipboard: { writeText }, share: vi.fn(() => Promise.reject(refused)) })
    expect(await shareOrCopy({ path: "/events/7", contentType: "event", contentId: "7" })).toBe("copy")
    expect(writeText).toHaveBeenCalledOnce()
  })

  it("copies when there is no share sheet", async () => {
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal("navigator", { clipboard: { writeText } })
    expect(await shareOrCopy({ path: "/events/7", contentType: "event", contentId: "7" })).toBe("copy")
    expect(sentBody().channel).toBe("copy")
  })
})

describe("copy fallbacks", () => {
  it("uses the old select-and-copy when the clipboard API is refused (in-app browsers)", async () => {
    const writeText = vi.fn(() => Promise.reject(new Error("denied")))
    vi.stubGlobal("navigator", { clipboard: { writeText } })
    const execCommand = vi.fn(() => true)
    Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true })
    expect(await shareOrCopy({ path: "/events/7", contentType: "event", contentId: "7" })).toBe("copy")
    expect(execCommand).toHaveBeenCalledWith("copy")
  })

  it("shows the link to copy by hand when nothing can copy, still with its share code", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn(() => Promise.reject(new Error("denied"))) } })
    Object.defineProperty(document, "execCommand", { value: vi.fn(() => false), configurable: true })
    expect(await shareOrCopy({ path: "/events/7", contentType: "event", contentId: "7" })).toBeNull()
    expect(sentBody().channel).toBe("copy")
    const [title, opts] = vi.mocked(toast).mock.calls.at(-1) as unknown as [string, { description: string }]
    expect(title).toMatch(/copy this link/i)
    expect(opts.description).toContain("/events/7?s=")
  })
})

describe("anon id", () => {
  it("adopts the middleware's cookie when localStorage is empty", () => {
    document.cookie = "up_vid=cookie-id; path=/"
    expect(getOrCreateAnonId()).toBe("cookie-id")
    expect(localStorage.getItem("glowup-anon-id")).toBe("cookie-id")
  })

  it("keeps an older localStorage id and copies it to the cookie", () => {
    localStorage.setItem("glowup-anon-id", "old-id")
    document.cookie = "up_vid=new-id; path=/"
    expect(getOrCreateAnonId()).toBe("old-id")
    expect(document.cookie).toContain("up_vid=old-id")
  })
})
