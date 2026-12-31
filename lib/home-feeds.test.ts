import { describe, expect, it } from "vitest"
import { STORIES_CLOSE_AT, STORIES_REOPEN_SLACK, otherFeeds, storiesOpenAt } from "@/lib/home-feeds"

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
  it("is open at the top and shrinks once the feed scrolls", () => {
    expect(storiesOpenAt(0, null)).toBe(true)
    expect(storiesOpenAt(STORIES_CLOSE_AT + 1, null)).toBe(false)
  })

  it("stays open after the bubble is tapped, until the reader scrolls on", () => {
    expect(storiesOpenAt(2000, 2000)).toBe(true)
    expect(storiesOpenAt(2000 + STORIES_REOPEN_SLACK + 1, 2000)).toBe(false)
  })
})
