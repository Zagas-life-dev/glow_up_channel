import { describe, expect, it } from "vitest"
import { otherFeeds, storiesShrink } from "@/lib/home-feeds"

const labels = (id: Parameters<typeof otherFeeds>[0]) => otherFeeds(id).map((feed) => feed.label)

describe("the feed row", () => {
  it("lists the four other feeds on For You, and not For You itself", () => {
    expect(labels("all")).toEqual(["Events", "Opportunities", "Jobs", "Resources"])
  })

  it("swaps the feed you go to for the one you left", () => {
    expect(labels("events")).toEqual(["For You", "Opportunities", "Jobs", "Resources"])
    expect(labels("resources")).not.toContain("Resources")
  })
})

describe("the stories bar", () => {
  it("shrinks pixel for pixel with the scroll, and grows back the same way", () => {
    expect([0, 30, 60, 120, 900].map((y) => storiesShrink(y, 120, null))).toEqual([0, 0.25, 0.5, 1, 1])
    // iPhones bounce past the top.
    expect(storiesShrink(-40, 120, null)).toBe(0)
  })

  it("copes with no stories at all", () => {
    expect(storiesShrink(0, 0, null)).toBe(0)
    expect(storiesShrink(200, 0, null)).toBe(1)
  })

  it("stays open after the bubble is tapped, until the reader scrolls on", () => {
    expect(storiesShrink(2000, 120, 2000)).toBe(0)
    expect(storiesShrink(2060, 120, 2000)).toBe(0.5)
    expect(storiesShrink(2120, 120, 2000)).toBe(1)
    // Tapped just below the top: the top always wins.
    expect(storiesShrink(0, 120, 130)).toBe(0)
  })
})
