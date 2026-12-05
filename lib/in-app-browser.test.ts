import { describe, expect, it } from "vitest"
import { androidIntentUrl, carryUrl, inAppBrowserOf, isVisitorId } from "./in-app-browser"

const VID = "00201a10-24fd-48b2-92ba-721cee450e3d"

describe("in-app browsers", () => {
  it("knows the apps that keep their own cookies", () => {
    expect(inAppBrowserOf("Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 312.0.0")).toBe("instagram")
    expect(inAppBrowserOf("Mozilla/5.0 (Linux; Android 14) [FB_IAB/FB4A;FBAV/450.0]")).toBe("facebook")
    expect(inAppBrowserOf("Mozilla/5.0 (Linux; Android 13) musical_ly_2023")).toBe("tiktok")
    expect(inAppBrowserOf("Mozilla/5.0 (iPhone) Snapchat/12.0")).toBe("snapchat")
  })

  it("leaves real browsers and apps that use them alone", () => {
    expect(inAppBrowserOf("Mozilla/5.0 (iPhone) Version/17.0 Mobile Safari/604.1")).toBeNull()
    expect(inAppBrowserOf("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36")).toBeNull()
    expect(inAppBrowserOf("Mozilla/5.0 (iPhone) Mobile/15E148 WhatsApp")).toBeNull()
    expect(inAppBrowserOf(undefined)).toBeNull()
  })

  it("carries the visitor id and share code, drops src", () => {
    const out = new URL(carryUrl("https://up.test/jobs/1?src=share&tab=x", { visitorId: VID, shareCode: "Abcdef1234" }))
    expect(out.searchParams.get("v")).toBe(VID)
    expect(out.searchParams.get("s")).toBe("Abcdef1234")
    expect(out.searchParams.get("tab")).toBe("x")
    expect(out.searchParams.get("src")).toBeNull()
  })

  it("never carries junk", () => {
    const out = new URL(carryUrl("https://up.test/", { visitorId: "<x>", shareCode: "a b" }))
    expect(out.search).toBe("")
    expect(isVisitorId(VID)).toBe(true)
  })

  it("builds a Chrome intent with a fallback", () => {
    const i = androidIntentUrl("https://up.test/jobs/1?v=1")
    expect(i.startsWith("intent://up.test/jobs/1?v=1#Intent;scheme=https;package=com.android.chrome;")).toBe(true)
    expect(i).toContain(`S.browser_fallback_url=${encodeURIComponent("https://up.test/jobs/1?v=1")}`)
  })
})
