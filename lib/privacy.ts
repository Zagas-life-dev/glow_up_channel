/**
 * "Delete my tracking data" (tracking list #48). Asks the backend to delete
 * every tracking row tied to this browser's visitor id (and, signed in, the
 * account and its other browsers), then forgets the ids kept in this browser so
 * nothing new is linked to the old ones. Saves, playlists and the account stay.
 */

import { posthogInstance, dropQueue } from "@/lib/analytics/posthog"
import { clearAnonId, getOrCreateAnonId } from "@/lib/anon-id"
import { REF_COOKIE, deleteCookie } from "@/lib/attribution-cookies"

const API = process.env.NEXT_PUBLIC_BACKEND_URL

/** Tracking ids and records kept in this browser. Not settings, not sign-in. */
export const LOCAL_TRACKING_KEYS = ["up_traffic", "up_out", "up_survey", "up_vid_linked"]
export const SESSION_TRACKING_KEYS = ["up_traffic_prev", "up:apply-return"]

export function forgetLocalTracking(): void {
  for (const k of LOCAL_TRACKING_KEYS) {
    try {
      localStorage.removeItem(k)
    } catch {
      // ignore
    }
  }
  for (const k of SESSION_TRACKING_KEYS) {
    try {
      sessionStorage.removeItem(k)
    } catch {
      // ignore
    }
  }
  deleteCookie(REF_COOKIE)
  clearAnonId()
}

/** Returns the number of rows deleted on our servers, or null if the request failed. */
export async function deleteMyTrackingData(): Promise<number | null> {
  if (!API) return null
  const visitorId = getOrCreateAnonId()
  let token: string | null = null
  try {
    token = localStorage.getItem("accessToken")
  } catch {
    // ignore
  }
  let total: number | null = null
  try {
    const r = await fetch(`${API}/api/privacy/delete-tracking`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ visitorId }),
    })
    if (!r.ok) return null
    const json = (await r.json()) as { data?: { total?: number } }
    total = json?.data?.total ?? 0
  } catch {
    return null
  }
  dropQueue()
  const ph = posthogInstance()
  if (ph) await ph.then((p) => p.reset(true)).catch(() => undefined)
  forgetLocalTracking()
  // A fresh id for whatever happens next, unlinked from the old one.
  const fresh = getOrCreateAnonId()
  if (ph) await ph.then((p) => p.register({ up_vid: fresh })).catch(() => undefined)
  return total
}
