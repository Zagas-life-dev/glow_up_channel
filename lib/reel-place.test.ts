import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { getFeedSessionSeed } from "./feed-session-seed"
import { KEEP_PLACE_MS, resumePlace, savePlace, startFresh } from "./reel-place"

const place = { owner: "me", country: null, reel: ["b"], items: [{ _id: "a" }, { _id: "b" }], lastId: "b" }

describe("carrying on in For You", () => {
  // Faked timers left on would keep the test run from ending.
  afterEach(() => vi.useRealTimers())
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it("comes back to the same reel and the same shuffle, even after the app was closed", () => {
    const seed = getFeedSessionSeed()
    savePlace(place)
    sessionStorage.clear()
    expect(resumePlace("me", null)).toMatchObject({ reel: ["b"], lastId: "b", items: place.items })
    expect(getFeedSessionSeed()).toBe(seed)
  })

  it("is only for the same person and country", () => {
    savePlace(place)
    expect(resumePlace("someone else", null)).toBeNull()
    expect(resumePlace("me", "Ghana")).toBeNull()
    expect(resumePlace(null, null)).toBeNull()
  })

  it("opens fresh, with a new shuffle, after an hour away", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const seed = getFeedSessionSeed()
    savePlace(place)
    vi.setSystemTime(Date.now() + KEEP_PLACE_MS + 1)
    expect(resumePlace("me", null)).toBeNull()
    startFresh()
    expect(getFeedSessionSeed()).not.toBe(seed)
  })
})
