/**
 * "Seen" for a listing: card impressions since seen tracking began (2 Dec 2026),
 * plus what it had been seen before that, which is at least the clicks it got
 * before then (`seenBeforeTracking`, backfilled once). Floored at clicks, since
 * nobody clicks a card they never saw.
 *
 * Before this, seen was max(impressions, clicks): for any listing older than the
 * tracking, its weeks of earlier clicks beat the new impressions, so seen just
 * showed the click count. The backend's rule is utils/listingSeen.js.
 */
export function seenOf(metrics?: { impressionCount?: number; viewCount?: number; seenBeforeTracking?: number } | null): number {
  const m = metrics || {}
  return Math.max((m.impressionCount || 0) + (m.seenBeforeTracking || 0), m.viewCount || 0)
}
