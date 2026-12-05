"use client"

/**
 * Guest interest: when a signed-out visitor has seen GUEST_SEEN_NUDGE listings
 * in a day (each card on screen 1s+, the same rule as "seen"), nudge them to
 * sign up. Engaging (like, save, share...) still nudges straight away through
 * promptGuestSignUp: engagement is the stronger signal. Only a nudge: nothing
 * is blocked, it can be dismissed, and it shows once a session.
 */

/** Listings a guest sees before the sign-up nudge. */
export const GUEST_SEEN_NUDGE = 5
export const GUEST_NUDGE_EVENT = "glowup-guest-engaged"

const PREFIX = "up:guest-seen:"

function signedIn(): boolean {
  try {
    return !!localStorage.getItem("accessToken")
  } catch {
    return false
  }
}

/** Called by the seen tracker for each listing that counts as seen. */
export function recordGuestSeen(key: string) {
  if (typeof window === "undefined" || signedIn()) return
  const day = new Date().toISOString().slice(0, 10)
  let seen: string[] = []
  try {
    seen = JSON.parse(localStorage.getItem(PREFIX + day) || "[]")
    if (seen.includes(key)) return
    seen = [...seen, key].slice(-50)
    localStorage.setItem(PREFIX + day, JSON.stringify(seen))
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(PREFIX) && k !== PREFIX + day) localStorage.removeItem(k)
    }
  } catch {
    return // storage blocked: no counter, no nudge
  }
  if (seen.length === GUEST_SEEN_NUDGE) {
    window.dispatchEvent(new CustomEvent(GUEST_NUDGE_EVENT, { detail: { reason: "seen", count: seen.length } }))
  }
}
