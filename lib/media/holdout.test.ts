import { describe, expect, it } from "vitest"
import { inMediaHoldout } from "./holdout"

// Reference values from the backend (src/services/mediaHoldoutService.js). If these
// drift, the app and the analytics disagree about who is in the no-media group.
describe("media holdout", () => {
  it("puts the same ids in the holdout as the backend", () => {
    expect(inMediaHoldout("holdout-probe-9")).toBe(true)
    expect(inMediaHoldout("holdout-probe-11")).toBe(true)
    expect(inMediaHoldout("6b144531a459cc364d5c2510")).toBe(false)
    expect(inMediaHoldout("e60c435a-ab67-4d87-a80f-63a091d53ba0")).toBe(false)
  })

  it("holds out about 10%", () => {
    let n = 0
    for (let i = 0; i < 10000; i++) if (inMediaHoldout(`user${i}`)) n++
    expect(n).toBe(987)
  })
})
