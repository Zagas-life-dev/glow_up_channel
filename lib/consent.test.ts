// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CONSENT_KEY, getConsent, hasAnalyticsConsent, needsConsentAnswer, onConsentChange, setConsent, statsAllowed } from "./consent"

const setGpc = (on: boolean) => Object.defineProperty(navigator, "globalPrivacyControl", { value: on, configurable: true })

describe("consent (#48)", () => {
  beforeEach(() => {
    localStorage.clear()
    setGpc(false)
  })
  afterEach(() => setGpc(false))

  it("asks first; stats are on until turned off", () => {
    expect(getConsent()).toBeNull()
    expect(needsConsentAnswer()).toBe(true)
    expect(hasAnalyticsConsent()).toBe(false)
    expect(statsAllowed()).toBe(true)
  })

  it("remembers analytics and stats separately", () => {
    setConsent("granted")
    expect(hasAnalyticsConsent()).toBe(true)
    expect(statsAllowed()).toBe(true)
    setConsent("granted", "denied")
    expect(statsAllowed()).toBe(false)
    // Changing analytics later keeps the stats answer.
    setConsent("denied")
    expect(hasAnalyticsConsent()).toBe(false)
    expect(statsAllowed()).toBe(false)
    expect(JSON.parse(localStorage.getItem(CONSENT_KEY)!)).toMatchObject({ analytics: "denied", stats: "denied", v: 1 })
  })

  it("treats Global Privacy Control as no, without asking", () => {
    setGpc(true)
    expect(getConsent()).toBe("denied")
    expect(needsConsentAnswer()).toBe(false)
    // An explicit yes in settings still wins.
    setConsent("granted")
    expect(hasAnalyticsConsent()).toBe(true)
  })

  it("tells listeners about changes", () => {
    const cb = vi.fn()
    const off = onConsentChange(cb)
    setConsent("granted")
    expect(cb).toHaveBeenLastCalledWith("granted")
    off()
    setConsent("denied")
    expect(cb).toHaveBeenCalledTimes(1)
  })
})
