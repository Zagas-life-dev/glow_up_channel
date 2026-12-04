import { beforeEach, describe, expect, it } from "vitest"
import { guestApplyArm } from "./guest-apply-test"

describe("guest-apply arm", () => {
  beforeEach(() => window.localStorage.clear())

  it("is over: every guest gets the sign-in wall, whatever arm they drew before", () => {
    expect(guestApplyArm(() => 0.9)).toBe("wall")
    window.localStorage.setItem("up-guest-apply-arm", "open")
    expect(guestApplyArm()).toBe("wall")
  })
})
