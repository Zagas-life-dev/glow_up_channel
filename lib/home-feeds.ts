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

/** How far the feed scrolls before the stories shrink into the bubble. */
export const STORIES_CLOSE_AT = 24
/** After the bubble is tapped mid-feed, how far to scroll before they shrink again. */
export const STORIES_REOPEN_SLACK = 60

/**
 * Whether the stories bar is open at this scroll depth.
 * `openedAt` is the depth the bubble was tapped at, or null.
 */
export function storiesOpenAt(y: number, openedAt: number | null): boolean {
  if (y <= STORIES_CLOSE_AT) return true
  return openedAt !== null && Math.abs(y - openedAt) < STORIES_REOPEN_SLACK
}
