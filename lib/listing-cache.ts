/**
 * Cache keys for the listing detail pages.
 *
 * /opportunities/[id], /jobs/[id], /events/[id] and /resources/[id] are ISR pages
 * (5 min) whose server fetch is also cached 5 min, and the client no longer
 * refetches the listing on load. Without an explicit refresh an edit could stay
 * invisible on the public page for a long while (a quiet listing only
 * regenerates when someone visits after the window, and that visit still gets
 * the old copy). Saves call /api/revalidate-listing, which expires both layers.
 */

/** Listing kind (as the app names it) -> URL segment and backend path. */
export const LISTING_SEGMENTS = {
  opportunity: "opportunities",
  job: "jobs",
  event: "events",
  resource: "resources",
} as const

export type ListingKind = keyof typeof LISTING_SEGMENTS
export type ListingSegment = (typeof LISTING_SEGMENTS)[ListingKind]

export function isListingKind(v: unknown): v is ListingKind {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(LISTING_SEGMENTS, v)
}

export function isListingId(v: unknown): v is string {
  return typeof v === "string" && /^[a-f\d]{24}$/i.test(v)
}

/** Data-cache tag on the server fetch of one listing. */
export function listingCacheTag(segment: string, id: string): string {
  return `listing:${segment}:${id}`
}
