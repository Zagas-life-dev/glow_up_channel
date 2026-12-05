import { describe, expect, it } from "vitest"

import { growthTakeaways, type GrowthChannel } from "./growth"

const ch = (channel: string, newVisitors: number, signups: number, d7Rate: number | null = null, d7Eligible = 0): GrowthChannel => ({
  channel,
  newVisitors,
  signups,
  signupRate: newVisitors ? signups / newVisitors : null,
  signupShare: signups / 100,
  d7Rate,
  d7Eligible,
})

describe("growth takeaways", () => {
  it("names the biggest, the best converting and the stickiest channel", () => {
    expect(growthTakeaways([ch("Search", 1000, 50, 0.2, 40), ch("Shared link", 200, 30, 0.45, 25), ch("Before tracking", 0, 20)])).toEqual([
      "Search brings the most sign-ups (50, 50% of all).",
      "Shared link turns visitors into sign-ups best: 15% of new visitors sign up.",
      "People from Shared link stay best: 45% come back in their second week.",
    ])
  })

  it("does not compare rates on tiny channels", () => {
    expect(growthTakeaways([ch("Search", 500, 10), ch("Email", 3, 3)])).toEqual(["Search brings the most sign-ups (10, 10% of all)."])
  })

  it("says nothing with no data", () => {
    expect(growthTakeaways([])).toEqual([])
  })
})
