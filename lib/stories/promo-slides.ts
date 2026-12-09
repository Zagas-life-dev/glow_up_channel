/**
 * Extreme promotions inside regular stories: one promoted slide after every 4–5
 * listing slides, counted across the row in viewing order, so a full story of 5
 * gets one and short stories share the count. The promos take turns through the
 * featured story's items; never inside the featured story itself, and never in a
 * story that already holds that listing.
 *
 * Each promo shows once at the 4–5 pace. Once every promo has had its turn and
 * the next one would be a repeat, wait REPEAT_GAP listing slides instead.
 *
 * Deterministic for a given row and day (the gap comes from a hash, not a coin),
 * so reopening a story at slide N after visiting a listing lands on the same slide.
 */

import type { Story, StoryItem } from "@/lib/stories/api"

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** 4 or 5 listing slides before the next promoted one. */
export function promoGap(seed: string): number {
  return 4 + (hash(seed) % 2)
}

/** Listing slides between a promo and the repeat of one already shown. */
export const REPEAT_GAP = 10

/** Slides to wait before promo number `turn` (0-based) in a pool of `size`. */
export function gapBefore(turn: number, size: number, day: string): number {
  return turn >= size ? REPEAT_GAP : promoGap(`${day}:${turn}`)
}

export function withPromoSlides(stories: Story[], day: string = new Date().toDateString()): Story[] {
  const pool = stories.find((s) => s.kind === "featured")?.items ?? []
  if (pool.length === 0) return stories
  let turn = 0
  let since = 0
  let gap = gapBefore(0, pool.length, day)
  return stories.map((story) => {
    if (story.kind === "featured") return story
    const items: StoryItem[] = []
    let inserted = false
    for (const item of story.items) {
      items.push(item)
      if (item.promoted) continue
      since++
      if (since < gap || inserted) continue
      const promo = pool[turn % pool.length]
      if (story.items.some((i) => i.id === promo.id)) continue
      items.push({ ...promo, promoted: true })
      inserted = true
      turn++
      since = 0
      gap = gapBefore(turn, pool.length, day)
    }
    return inserted ? { ...story, items } : story
  })
}
