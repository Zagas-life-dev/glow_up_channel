// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import { SESSION_IDLE_MS, landingSource, nextSession } from "./traffic"

const CHROME = "Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36"
const SITE = "https://up.test"

describe("landingSource", () => {
  it("campaign tags win", () => {
    expect(landingSource(`${SITE}/?utm_source=Newsletter&utm_medium=email&src=share`, "https://google.com/", CHROME)).toEqual({ source: "newsletter", medium: "email" })
    expect(landingSource(`${SITE}/?utm_source=ig_ads`, "", CHROME)).toEqual({ source: "ig_ads", medium: "campaign" })
  })

  it("share links name the app they were opened in", () => {
    expect(landingSource(`${SITE}/jobs/1?src=share`, "", `${CHROME} Instagram 312`)).toEqual({ source: "instagram", medium: "share" })
    expect(landingSource(`${SITE}/jobs/1?src=share`, "https://t.co/abc", CHROME)).toEqual({ source: "x", medium: "share" })
    expect(landingSource(`${SITE}/jobs/1?src=share`, "", CHROME)).toEqual({ source: "link", medium: "share" })
  })

  it("pushes and emails", () => {
    expect(landingSource(`${SITE}/?src=push`, "", CHROME)).toEqual({ source: "push", medium: "push" })
    expect(landingSource(`${SITE}/?src=digest`, "", CHROME)).toEqual({ source: "digest", medium: "email" })
  })

  it("referrers: search, social, email apps, other sites", () => {
    expect(landingSource(`${SITE}/`, "https://www.google.com.ng/", CHROME)).toEqual({ source: "google", medium: "search" })
    expect(landingSource(`${SITE}/`, "https://l.facebook.com/", CHROME)).toEqual({ source: "facebook", medium: "social" })
    expect(landingSource(`${SITE}/`, "android-app://com.google.android.gm/", CHROME)).toEqual({ source: "gmail", medium: "email" })
    expect(landingSource(`${SITE}/`, "https://www.myschool.edu.ng/news", CHROME)).toEqual({ source: "myschool.edu.ng", medium: "referral" })
  })

  it("internal, in-app and direct", () => {
    expect(landingSource(`${SITE}/jobs?src=story`, `${SITE}/`, CHROME)).toBeNull()
    expect(landingSource(`${SITE}/`, "", `${CHROME} [FB_IAB/FB4A;FBAV/450.0]`)).toEqual({ source: "facebook", medium: "social" })
    expect(landingSource(`${SITE}/`, "", CHROME)).toBeNull()
  })
})

describe("nextSession", () => {
  beforeEach(() => localStorage.clear())

  it("keeps one session while active and counts pages", () => {
    const a = nextSession(1000, { source: "google", medium: "search" })
    const b = nextSession(2000, null)
    expect(b.sid).toBe(a.sid)
    expect(b.seq).toBe(2)
    expect(b.source).toBe("google")
  })

  it("starts again after 30 idle minutes, as direct", () => {
    const a = nextSession(1000, { source: "google", medium: "search" })
    const b = nextSession(1000 + SESSION_IDLE_MS + 1, null)
    expect(b.sid).not.toBe(a.sid)
    expect(b).toMatchObject({ seq: 1, source: "direct", medium: "direct" })
  })

  it("starts again when a new source arrives", () => {
    const a = nextSession(1000, { source: "google", medium: "search" })
    const b = nextSession(2000, { source: "whatsapp", medium: "share" })
    expect(b.sid).not.toBe(a.sid)
    expect(nextSession(3000, { source: "whatsapp", medium: "share" }).sid).toBe(b.sid)
  })
})

describe("trackPageView", () => {
  it("reports a page once when called again straight away", async () => {
    localStorage.clear()
    const { trackPageView } = await import("./traffic")
    trackPageView("/a")
    trackPageView("/a")
    trackPageView("/b")
    expect(JSON.parse(localStorage.getItem("up_traffic")!).seq).toBe(2)
  })
})
