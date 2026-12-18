"use client"

/**
 * When the install and notification prompts may open by themselves.
 *
 * Product call (Oct 2026): ask, and if the reader says "Later", ask again the
 * next day, then the next day, then every other day, until they install or
 * turn notifications on. Nothing turns it off for good; "Later" only snoozes.
 * At most once per visit either way (lib/interruptions.ts).
 *
 * The keys are new, so every earlier dismissal is forgotten and everyone is
 * asked again from the start.
 */

export type CadencedPrompt = "install" | "push"

const DAY_MS = 24 * 60 * 60 * 1000
const UNTIL_KEY = (name: CadencedPrompt) => `up-prompt-snooze-until-v3-${name}`
const COUNT_KEY = (name: CadencedPrompt) => `up-prompt-snooze-count-v3-${name}`

/** Days to wait after the 1st, 2nd, 3rd ... "Later": 1, 1, then 2 from then on. */
export function snoozeDays(laterCount: number): number {
  return laterCount <= 2 ? 1 : 2
}

/** Whether the prompt may open now. True when storage is blocked: one ask per visit still applies. */
export function isPromptDue(name: CadencedPrompt, now = Date.now()): boolean {
  try {
    const until = parseInt(localStorage.getItem(UNTIL_KEY(name)) ?? "0", 10) || 0
    return now >= until
  } catch {
    return true
  }
}

/** "Later": snooze until the next ask (next day, next day, then every other day). */
export function snoozePrompt(name: CadencedPrompt, now = Date.now()): void {
  try {
    const count = (parseInt(localStorage.getItem(COUNT_KEY(name)) ?? "0", 10) || 0) + 1
    localStorage.setItem(COUNT_KEY(name), String(count))
    localStorage.setItem(UNTIL_KEY(name), String(now + snoozeDays(count) * DAY_MS))
  } catch {
    /* storage blocked: the visit's own dismissal still applies */
  }
}

/* ── Push, by notifications (Kachi, 18 Dec 2026) ─────────────────────────────
 * For signed-in readers the push ask waits for notifications, not days: after
 * the 1st "Later" it asks again once 5 more in-app notifications have come in,
 * after the 2nd once 7 more have, then 9, 11 ... (2 more each time). Guests get
 * no in-app notifications, so they keep the day cadence above.
 */

const NOTES_SINCE_KEY = "up-prompt-push-notes-since-v1"
export const PUSH_NOTES_EVENT = "up:push-notes-since"

/** Notifications to wait for after the Nth "Later": 5, 7, 9 ... */
export function pushNotesNeeded(laterCount: number): number {
  return laterCount <= 0 ? 0 : 3 + 2 * laterCount
}

function readInt(key: string): number {
  try {
    return parseInt(localStorage.getItem(key) ?? "0", 10) || 0
  } catch {
    return 0
  }
}

/** Times "Later" was tapped on the push ask (shared with the day cadence). */
export function pushLaterCount(): number {
  return readInt(COUNT_KEY("push"))
}

/** New in-app notifications seen since the last "Later". */
export function pushNotesSince(): number {
  return readInt(NOTES_SINCE_KEY)
}

/** Called by the bell's poll when the unread count goes up. */
export function notePushNotifications(added: number): void {
  if (!(added > 0)) return
  try {
    localStorage.setItem(NOTES_SINCE_KEY, String(pushNotesSince() + added))
    window.dispatchEvent(new Event(PUSH_NOTES_EVENT))
  } catch {
    /* storage blocked */
  }
}

/** Signed in: never said "Later", or enough notifications have come in since. */
export function isPushAskDueByNotes(): boolean {
  const later = pushLaterCount()
  return later === 0 || pushNotesSince() >= pushNotesNeeded(later)
}

/** "Later" on the push ask, signed in: count up, and start counting notifications again. */
export function snoozePushByNotes(): void {
  snoozePrompt("push")
  try {
    localStorage.setItem(NOTES_SINCE_KEY, "0")
  } catch {
    /* storage blocked */
  }
}
