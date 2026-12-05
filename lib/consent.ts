/**
 * Privacy choices (tracking list #44, #48).
 *
 *   analytics  Session recordings, heatmaps and product analytics by PostHog and
 *              Microsoft Clarity. Off until the visitor says yes (cookie notice).
 *   stats      UP's own usage statistics (pages, taps, searches; lib/traffic.ts),
 *              kept on our servers. On by default (legitimate interests); can be
 *              turned off in cookie settings.
 *
 * A browser sending Global Privacy Control is treated as having said no to
 * analytics, and is not shown the notice.
 */

export type ConsentChoice = "granted" | "denied"
export const CONSENT_KEY = "up_consent"
export const CONSENT_EVENT = "up:consent"

type Stored = { analytics: ConsentChoice; stats?: ConsentChoice; at: number; v: 1 }

function read(): Stored | null {
  if (typeof window === "undefined") return null
  try {
    const v = JSON.parse(localStorage.getItem(CONSENT_KEY) || "null") as Stored | null
    return v && (v.analytics === "granted" || v.analytics === "denied") ? v : null
  } catch {
    return null
  }
}

/** The browser's Global Privacy Control signal. */
export function globalPrivacyControl(): boolean {
  return typeof navigator !== "undefined" && (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
}

/** The analytics answer, or null when not asked yet (GPC counts as "denied"). */
export function getConsent(): ConsentChoice | null {
  const v = read()
  if (v) return v.analytics
  return globalPrivacyControl() ? "denied" : null
}

export const hasAnalyticsConsent = () => getConsent() === "granted"

/** UP's own usage statistics: on unless turned off. */
export const statsAllowed = () => read()?.stats !== "denied"

/** Whether the cookie notice should be shown. */
export const needsConsentAnswer = () => getConsent() === null

export function setConsent(choice: ConsentChoice, stats?: ConsentChoice): void {
  const prev = read()
  try {
    localStorage.setItem(
      CONSENT_KEY,
      JSON.stringify({ analytics: choice, stats: stats ?? prev?.stats ?? "granted", at: Date.now(), v: 1 } satisfies Stored),
    )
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
