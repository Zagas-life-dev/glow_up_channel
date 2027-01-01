/** The feeds on the home page, in the order the feed row lists them. */
export type FeedId = "all" | "opportunities" | "jobs" | "events" | "resources"

export const FEEDS: { id: FeedId; label: string }[] = [
  { id: "all", label: "For You" },
  { id: "events", label: "Events" },
  { id: "opportunities", label: "Opportunities" },
  { id: "jobs", label: "Jobs" },
  { id: "resources", label: "Resources" },
]

/**
 * What the feed row offers: every feed but the one on screen. Opening a feed takes
 * it out of the row and puts back the one you left. The order never changes, so
 * each feed stays where the reader last saw it.
 */
export function otherFeeds(active: FeedId): { id: FeedId; label: string }[] {
  return FEEDS.filter((feed) => feed.id !== active)
}

/** With no stories to shrink, how far the feed scrolls before the bar counts as small. */
const SMALL_AT = 24

/**
 * How far the stories have shrunk, from 0 (open) to 1 (only the bubble), at this scroll
 * depth. They lose exactly as many pixels as the feed has moved, so the feed's top edge
 * stays against the bar at any speed, both ways.
 * `height` is the open stories' height; `openedAt` the depth the bubble was tapped at, or null.
 */
export function storiesShrink(y: number, height: number, openedAt: number | null): number {
  const moved = openedAt === null ? y : Math.min(y, Math.abs(y - openedAt))
  if (height <= 0) return moved > SMALL_AT ? 1 : 0
  return Math.min(1, Math.max(0, moved / height))
}
