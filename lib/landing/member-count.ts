/**
 * The live member count on the landing page.
 *
 * It starts 500 under the real total and climbs by one a second until it gets there,
 * then holds, and moves again when somebody really joins. So the number on screen is
 * never more than the number of members UP has.
 */

export const HEAD_START = 500

/** When this visit started counting, and from what. */
export type Climb = { from: number; at: number }

export function newClimb(total: number, now: number): Climb {
  return { from: Math.max(0, total - HEAD_START), at: now }
}

export function countNow(total: number, climb: Climb, now: number): number {
  return Math.min(total, climb.from + Math.max(0, Math.floor((now - climb.at) / 1000)))
}

/** Said in words, for screen readers and for when the count cannot be loaded: 19,186 is "19,000+". */
export function roundedMembers(total: number): string {
  return `${(Math.floor(total / 1000) * 1000).toLocaleString("en-US")}+`
}
