import { describe, expect, it } from "vitest"

import { COMMUNITY_ADDON_ID, buildOrder, promotionRunDays, type SubmissionPayload } from "./config"
import { parsePayload } from "./server/payload"

const contact = { name: "Ada", email: "ada@example.com", phone: "08031234567", organisation: "" }

function promo(bundleId: string, community = false): SubmissionPayload {
  return {
    kind: "promotion",
    entries: [{ title: "Tech4Her", description: "A scholarship for women in tech.", link: "https://x.org", startDate: "2027-01-10" }],
    duration: "standard",
    bundleId,
    promotions: community ? [{ id: COMMUNITY_ADDON_ID, quantity: 1 }] : [],
    revenueShare: null,
    contact,
  }
}

describe("Distribution pricing (Dec 2026)", () => {
  it("charges ₦25,000 + VAT for Distribute 7 days", () => {
    expect(buildOrder(promo("distribute-7")).total).toBe(25000 + 1875)
  })

  it("charges ₦75,000 + VAT for Distribute 30 days", () => {
    expect(buildOrder(promo("distribute-30")).total).toBe(75000 + 5625)
  })

  it("adds the Community add-on at the duration's price", () => {
    expect(buildOrder(promo("distribute-7", true)).total).toBe(Math.round(35000 * 1.075))
    expect(buildOrder(promo("distribute-30", true)).total).toBe(Math.round(105000 * 1.075))
  })

  it("no longer sells the old packages", () => {
    expect("error" in parsePayload(promo("bundle-boost"))).toBe(true)
    expect(buildOrder(promo("bundle-campaign")).total).toBe(0)
  })

  it("keeps the add-on through server parsing, and drops anything else", () => {
    const raw = { ...promo("distribute-30", true), promotions: [{ id: COMMUNITY_ADDON_ID }, { id: "social-video" }] }
    const parsed = parsePayload(raw)
    expect("payload" in parsed && parsed.payload.promotions).toEqual([{ id: COMMUNITY_ADDON_ID, quantity: 1 }])
  })

  it("runs the platform placement for the package length; old orders still resolve", () => {
    expect(promotionRunDays([{ id: "distribute-7", quantity: 1 }, { id: COMMUNITY_ADDON_ID, quantity: 1 }])).toBe(7)
    expect(promotionRunDays([{ id: "bundle-boost", quantity: 1 }])).toBe(14)
  })
})
