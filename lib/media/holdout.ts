"use client"

/**
 * The media holdout (backend: services/mediaHoldoutService.js).
 *
 * For 14 days from 6 Dec 2026 a fixed 10% of members, picked by a hash of their
 * account id (guests by visitor id), see no flyers, stock photos or videos:
 * text-only Story slides, plain feed cards, no flyer hero on listing pages.
 * Admin > Analytics > Stories compares their retention with everyone else's.
 * The hash and dates must match the backend exactly.
 */

import { useAuth } from "@/lib/auth-context"
import { getOrCreateAnonId } from "@/lib/anon-id"

const HOLDOUT_PCT = 10
const START = Date.parse("2026-12-06T00:00:00Z")
const END = START + 14 * 24 * 60 * 60 * 1000

/** FNV-1a, 32-bit; same as the backend's. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function inMediaHoldout(id: string | null | undefined): boolean {
  return !!id && hash(`media-holdout:${id}`) % 100 < HOLDOUT_PCT
}

export function mediaHoldoutRunning(now = Date.now()): boolean {
  return now >= START && now < END
}

/** Hide flyers, photos and videos for this viewer right now? */
export function useMediaHidden(): boolean {
  const { user } = useAuth()
  if (!mediaHoldoutRunning()) return false
  let id: string | null = user?._id ?? null
  if (!id && typeof window !== "undefined") {
    try {
      id = getOrCreateAnonId()
    } catch {
      id = null
    }
  }
  return inMediaHoldout(id)
}
