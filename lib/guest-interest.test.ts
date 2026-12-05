import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GUEST_NUDGE_EVENT, GUEST_SEEN_NUDGE, recordGuestSeen } from "./guest-interest"

describe("recordGuestSeen", () => {
  let fired: CustomEvent[] = []
  const onNudge = (e: Event) => fired.push(e as CustomEvent)

  beforeEach(() => {
    localStorage.clear()
    fired = []
    window.addEventListener(GUEST_NUDGE_EVENT, onNudge)
  })
  afterEach(() => window.removeEventListener(GUEST_NUDGE_EVENT, onNudge))

  it("nudges once, on the 5th different listing", () => {
    for (let i = 1; i < GUEST_SEEN_NUDGE; i++) recordGuestSeen(`opportunity:${i}`)
    expect(fired).toHaveLength(0)
    recordGuestSeen(`opportunity:${GUEST_SEEN_NUDGE}`)
    expect(fired).toHaveLength(1)
    expect(fired[0].detail).toMatchObject({ reason: "seen", count: GUEST_SEEN_NUDGE })
    recordGuestSeen("opportunity:99")
    expect(fired).toHaveLength(1)
  })

  it("counts a repeat listing once", () => {
    for (let i = 0; i < 10; i++) recordGuestSeen("job:same")
    expect(fired).toHaveLength(0)
  })

  it("never nudges a signed-in member", () => {
    localStorage.setItem("accessToken", "x")
    for (let i = 0; i < 10; i++) recordGuestSeen(`event:${i}`)
    expect(fired).toHaveLength(0)
  })

  it("starts fresh each day and drops old days", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-04T12:00:00Z"))
    for (let i = 0; i < 4; i++) recordGuestSeen(`opportunity:${i}`)
    vi.setSystemTime(new Date("2026-12-05T12:00:00Z"))
    recordGuestSeen("opportunity:new")
    expect(fired).toHaveLength(0)
    expect(localStorage.getItem("up:guest-seen:2026-12-04")).toBeNull()
    vi.useRealTimers()
  })
})
