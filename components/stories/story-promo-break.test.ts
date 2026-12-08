import { expect, it } from "vitest"
import { nextPromoGap } from "@/components/stories/story-promo-break"

it("pops a promo after 3, 4 or 5 slides", () => {
  expect(nextPromoGap(() => 0)).toBe(3)
  expect(nextPromoGap(() => 0.5)).toBe(4)
  expect(nextPromoGap(() => 0.999)).toBe(5)
})
