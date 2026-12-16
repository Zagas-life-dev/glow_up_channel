/**
 * A way for a control to say "I did respond" when the response is something the
 * dead-click watcher in lib/traffic cannot see: a native share sheet on Android
 * opens over the page without blurring it or touching the DOM, so a Share tap
 * that worked was reported as "did nothing".
 *
 * Kept in its own module so the share code does not pull in the whole tracker.
 */
let respondedAt = 0

/** Call when the tap opened something outside the page (a share sheet). */
export function noteTapResponse(now = Date.now()): void {
  respondedAt = now
}

/** True when a control has reported a response at or after `since`. */
export function tapRespondedSince(since: number): boolean {
  return respondedAt >= since
}
