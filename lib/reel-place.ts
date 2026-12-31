"use client"

/**
 * Where the reader stopped in For You, kept on this device, so coming back carries on
 * from the same reel: after another feed, another page, another app, or the phone
 * closing UP in the background.
 *
 * It is kept for an hour. After that, or when the reader reloads on purpose, For You
 * opens fresh: a new shuffle, with what they have not seen first. The shuffle's seed is
 * kept along with the place, because the server needs it to find the next page.
 */

import { setContentCache } from "@/lib/content-cache-session"
import { adoptFeedSessionSeed, getFeedSessionSeed } from "@/lib/feed-session-seed"
import { clearPageStateCache } from "@/lib/page-state-session"

/** Away longer than this and For You opens fresh. */
export const KEEP_PLACE_MS = 60 * 60 * 1000

const KEY = "up:for-you-place"
const MAX_ITEMS = 100
/** Anything saved before this belongs to an earlier load of the app. */
const LOADED_AT = Date.now()

export type ReelPlace = {
  owner: string
  country: string | null
  /** The reel on screen, by its key, then the ones to try if it is gone; empty at the top. */
  reel: string[]
  items: { _id: string }[]
  lastId: string | null
}
type Stored = ReelPlace & { at: number; seed: number | null }

export const stillKept = (at: unknown, now = Date.now()) => typeof at === "number" && now - at < KEEP_PLACE_MS

/** Pull to refresh or F5. A tab the browser threw away and brought back is not one. */
function reloadedOnPurpose(): boolean {
  try {
    const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined
    return entry?.type === "reload" && !(document as Document & { wasDiscarded?: boolean }).wasDiscarded
  } catch {
    return false
  }
}

export function savePlace(place: ReelPlace): void {
  try {
    const stored: Stored = { ...place, items: place.items.slice(-MAX_ITEMS), at: Date.now(), seed: getFeedSessionSeed() }
    localStorage.setItem(KEY, JSON.stringify(stored))
  } catch {
    // Full or blocked: the place lasts only as long as the page does.
  }
}

/** The place this reader left, ready to carry on from. Null means open fresh. */
export function resumePlace(owner: string | null, country: string | null): ReelPlace | null {
  if (!owner) return null
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null") as Stored | null
    if (!stored || stored.owner !== owner || stored.country !== country || !stored.items?.length || !stillKept(stored.at)) return null
    if (stored.at < LOADED_AT && reloadedOnPurpose()) return null
    if (stored.seed !== null) adoptFeedSessionSeed(stored.seed)
    setContentCache("unified_auth", { items: stored.items, lastId: stored.lastId, owner })
    return stored
  } catch {
    return null
  }
}

/** Forget the place and every saved feed, so the next open is a new shuffle. */
export function startFresh(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing kept, then.
  }
  clearPageStateCache()
}
