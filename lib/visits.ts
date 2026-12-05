"use client"

/**
 * Visit count on this device (a visit = a browser session), and how many
 * listings the reader has saved or applied to here. The notification and install
 * prompts use both: they start on the 2nd visit, and their wording says what the
 * reader gets ("you have 3 saved, never miss one closing").
 */

const VISITS_KEY = "up-visit-count"
const SESSION_KEY = "up-visit-counted"
const VALUE_KEY = "up-value-count"

/** Count this visit once per session; returns the visit number (1 = first). */
export function countVisit(): number {
  if (typeof window === "undefined") return 0
  try {
    let n = parseInt(localStorage.getItem(VISITS_KEY) || "0", 10) || 0
    if (!sessionStorage.getItem(SESSION_KEY)) {
      n += 1
      localStorage.setItem(VISITS_KEY, String(n))
      sessionStorage.setItem(SESSION_KEY, "1")
    }
    return n
  } catch {
    return 1
  }
}

export function visitCount(): number {
  if (typeof window === "undefined") return 0
  try {
    return parseInt(localStorage.getItem(VISITS_KEY) || "0", 10) || 0
  } catch {
    return 0
  }
}

/** One more save/apply on this device (lib/push-ask markValueMoment). */
export function addValue(): void {
  try {
    localStorage.setItem(VALUE_KEY, String(valueCount() + 1))
  } catch {
    /* ignore */
  }
}

export function valueCount(): number {
  if (typeof window === "undefined") return 0
  try {
    return parseInt(localStorage.getItem(VALUE_KEY) || "0", 10) || 0
  } catch {
    return 0
  }
}

/** Wording for the notification ask, by what the reader has done. */
export function pushAskCopy(saved: number, signedIn: boolean): { title: string; body: string } {
  if (saved > 0) {
    return {
      title: "Never miss a deadline",
      body: `You have ${saved} saved or applied. Turn on alerts and UP reminds you 4 days and 1 day before each one closes.`,
    }
  }
  if (!signedIn) {
    return {
      title: "Hey, make UP work for you",
      body: "Turn on alerts: one a day at most, with the best opportunity closing soon in your country.",
    }
  }
  return {
    title: "Hey, make it a better experience",
    body: "Turn on alerts for new matches and deadline reminders. You choose what you get in Settings.",
  }
}
