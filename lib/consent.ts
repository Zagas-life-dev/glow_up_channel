/**
 * Consent for non-essential tracking (tracking list #44, #48).
 *
 * Session replays and heatmaps (PostHog, Microsoft Clarity) only run once the
 * visitor has said yes. Until they have answered, the answer is "no". The cookie
 * notice (#48) is what asks; this file only remembers the answer.
 */

export type ConsentChoice = "granted" | "denied"
export const CONSENT_KEY = "up_consent"
export const CONSENT_EVENT = "up:consent"

type Stored = { analytics: ConsentChoice; at: number; v: 1 }

export function getConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null
  try {
    const v = JSON.parse(localStorage.getItem(CONSENT_KEY) || "null") as Stored | null
    return v?.analytics === "granted" || v?.analytics === "denied" ? v.analytics : null
  } catch {
    return null
  }
}

export const hasAnalyticsConsent = () => getConsent() === "granted"

export function setConsent(choice: ConsentChoice): void {
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics: choice, at: Date.now(), v: 1 } satisfies Stored))
  } catch {
    // storage blocked: asked again next visit
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: choice }))
}

/** Calls back with the answer now and whenever it changes (also from another tab). */
export function onConsentChange(cb: (choice: ConsentChoice | null) => void): () => void {
  const fire = () => cb(getConsent())
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONSENT_KEY) fire()
  }
  window.addEventListener(CONSENT_EVENT, fire)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(CONSENT_EVENT, fire)
    window.removeEventListener("storage", onStorage)
  }
}
