// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import { SURVEYS, SURVEY_GAP_MS, canAsk, noteAsked } from "./surveys"
import { getConsent, hasAnalyticsConsent, setConsent } from "./consent"
import { inReplaySample, keyPage } from "./analytics/replay"

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe("micro-surveys (#45)", () => {
  it("asks at most once every two days, never the same thing twice", () => {
    const t = 1_000_000_000_000
    expect(canAsk("guest_applied", "a", t)).toBe(true)
    noteAsked("guest_applied", "a", t)
    expect(canAsk("apply_ease", "b", t + 1000)).toBe(false)
    expect(canAsk("apply_ease", "b", t + SURVEY_GAP_MS)).toBe(true)
    expect(canAsk("guest_applied", "a", t + 10 * SURVEY_GAP_MS)).toBe(false)
  })

  it("answers match the backend's list", () => {
    expect(SURVEYS.apply_ease.options.map((o) => o.id)).toEqual(["easy", "ok", "hard"])
    expect(SURVEYS.apply_blocker.options.map((o) => o.id)).toEqual(["long_form", "documents", "time", "other"])
    expect(SURVEYS.guest_applied.options.map((o) => o.id)).toEqual(["yes", "not_yet", "couldnt"])
  })
})

describe("consent (#44, #48)", () => {
  it("is no until the visitor says yes", () => {
    expect(getConsent()).toBeNull()
    expect(hasAnalyticsConsent()).toBe(false)
    setConsent("granted")
    expect(hasAnalyticsConsent()).toBe(true)
    setConsent("denied")
    expect(hasAnalyticsConsent()).toBe(false)
  })
})

describe("replays on key pages (#44)", () => {
  it("records only where people find, apply, sign up and pay", () => {
    expect(keyPage("/")).toBe("Home feed")
    expect(keyPage("/jobs/64f1a2b3c4d5e6f708091a2b")).toBe("Listing detail")
    expect(keyPage("/opportunities/")).toBe("Listings")
    expect(keyPage("/work-with-us")).toBe("Work with us")
    expect(keyPage("/signup")).toBe("Sign-up and sign-in")
    expect(keyPage("/dashboard/admin/analytics")).toBeNull()
    expect(keyPage("/profile/abc")).toBeNull()
    expect(keyPage("/settings")).toBeNull()
  })

  it("decides the sample once per session", () => {
    expect(inReplaySample(() => 0.01)).toBe(true)
    expect(inReplaySample(() => 0.99)).toBe(true) // already decided
    sessionStorage.clear()
    expect(inReplaySample(() => 0.99)).toBe(false)
  })
})
