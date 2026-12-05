import { afterEach, describe, expect, it, vi } from "vitest"
import { NextRequest, type NextFetchEvent } from "next/server"
import { middleware } from "@/middleware"

const event = () => ({ waitUntil: vi.fn() }) as unknown as NextFetchEvent & { waitUntil: ReturnType<typeof vi.fn> }

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("middleware share links", () => {
  it("strips the code, adds src=share and keeps the first code", async () => {
    const res = await middleware(new NextRequest("https://up.test/jobs/1?s=Abcdef1234&tab=x"), event())
    expect(res.status).toBe(307)
    const to = new URL(res.headers.get("location")!)
    expect(to.pathname).toBe("/jobs/1")
    expect(to.searchParams.get("s")).toBeNull()
    expect(to.searchParams.get("src")).toBe("share")
    expect(to.searchParams.get("tab")).toBe("x")
    expect(res.cookies.get("up_ref")?.value).toBe("Abcdef1234")
    expect(res.cookies.get("up_vid")?.value).toMatch(/^[0-9a-f-]{36}$/)
  })

  it("does not replace an earlier share code", async () => {
    const req = new NextRequest("https://up.test/jobs/1?s=Second9999", { headers: { cookie: "up_ref=First11111; up_vid=v1" } })
    const res = await middleware(req, event())
    expect(res.cookies.get("up_ref")).toBeUndefined()
    expect(res.cookies.get("up_vid")).toBeUndefined()
  })

  it("drops a malformed code without crediting it", async () => {
    const res = await middleware(new NextRequest("https://up.test/jobs/1?s=<script>"), event())
    expect(new URL(res.headers.get("location")!).search).toBe("")
    expect(res.cookies.get("up_ref")).toBeUndefined()
  })

  it("logs the open in the background when configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://backend.test")
    vi.stubEnv("SHARE_CLICK_SECRET", "sekret")
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}")))
    vi.stubGlobal("fetch", fetchMock)
    const ev = event()
    const req = new NextRequest("https://up.test/events/9?s=Abcdef1234", {
      headers: { cookie: "up_vid=v1", "user-agent": "UA", "x-vercel-ip-country": "NG", "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    })
    await middleware(req, ev)
    expect(ev.waitUntil).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("http://backend.test/api/share-links/click")
    expect((init.headers as Record<string, string>)["X-Share-Secret"]).toBe("sekret")
    expect(JSON.parse(init.body as string)).toMatchObject({
      code: "Abcdef1234", visitorId: "v1", returning: true, country: "NG", ip: "1.2.3.4", path: "/events/9",
    })
  })

  it("gives a first-time visitor an id on an ordinary page", async () => {
    const res = await middleware(new NextRequest("https://up.test/"), event())
    expect(res.status).toBe(200)
    expect(res.cookies.get("up_vid")?.value).toBeTruthy()
    expect(res.cookies.get("up_new")?.value).toBe("1")
  })

  it("a returning visitor is not marked new", async () => {
    const res = await middleware(new NextRequest("https://up.test/", { headers: { cookie: "up_vid=v1" } }), event())
    expect(res.cookies.get("up_new")).toBeUndefined()
  })
})

describe("middleware link previews", () => {
  it("shows preview apps a personalised card instead of redirecting", async () => {
    const req = new NextRequest("https://up.test/jobs/1?s=Abcdef1234&tab=x", { headers: { "user-agent": "WhatsApp/2.23.20.0 A" } })
    const res = await middleware(req, event())
    expect(res.status).toBe(200)
    const to = new URL(res.headers.get("x-middleware-rewrite")!)
    expect(to.pathname).toBe("/share-preview")
    expect(to.searchParams.get("code")).toBe("Abcdef1234")
    expect(to.searchParams.get("to")).toBe("/jobs/1?tab=x")
    expect(res.cookies.get("up_ref")).toBeUndefined()
    expect(res.cookies.get("up_vid")).toBeUndefined()
  })

  it("knows preview apps from browsers", async () => {
    const { isPreviewBot } = await import("@/middleware")
    expect(isPreviewBot("facebookexternalhit/1.1")).toBe(true)
    expect(isPreviewBot("Twitterbot/1.0")).toBe(true)
    expect(isPreviewBot("TelegramBot (like TwitterBot)")).toBe(true)
    expect(isPreviewBot("Mozilla/5.0 (iPhone) Mobile Safari WhatsApp")).toBe(false)
    expect(isPreviewBot(null)).toBe(false)
  })
})

describe("middleware visitor carried from an in-app browser", () => {
  const VID = "00201a10-24fd-48b2-92ba-721cee450e3d"

  it("adopts the carried id and strips it", async () => {
    const res = await middleware(new NextRequest(`https://up.test/jobs/1?v=${VID}&tab=x`), event())
    expect(res.status).toBe(307)
    expect(new URL(res.headers.get("location")!).search).toBe("?tab=x")
    expect(res.cookies.get("up_vid")?.value).toBe(VID)
    expect(res.cookies.get("up_new")).toBeUndefined()
  })

  it("keeps this browser's own id when it has one", async () => {
    const req = new NextRequest(`https://up.test/?v=${VID}`, { headers: { cookie: "up_vid=mine" } })
    const res = await middleware(req, event())
    expect(res.cookies.get("up_vid")).toBeUndefined()
  })

  it("ignores a malformed id but still cleans the address", async () => {
    const res = await middleware(new NextRequest("https://up.test/?v=<x>"), event())
    expect(new URL(res.headers.get("location")!).search).toBe("")
    expect(res.cookies.get("up_vid")).toBeUndefined()
  })

  it("uses the carried id for a share link and credits the share", async () => {
    const res = await middleware(new NextRequest(`https://up.test/jobs/1?s=Abcdef1234&v=${VID}`), event())
    const to = new URL(res.headers.get("location")!)
    expect(to.searchParams.get("v")).toBeNull()
    expect(to.searchParams.get("src")).toBe("share")
    expect(res.cookies.get("up_vid")?.value).toBe(VID)
    expect(res.cookies.get("up_ref")?.value).toBe("Abcdef1234")
  })
})
