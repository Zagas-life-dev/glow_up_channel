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
 *
 * The slots take turns between a promotion and UP's own "Work with us" slide
 * (promo, Work with us, promo, ...). With no live promotion every slot is Work
 * with us: the first after 4–5 slides, then every REPEAT_GAP.
 */

import type { Story, StoryItem } from "@/lib/stories/api"
import { workWithUsCopy, workWithUsPhoto } from "@/lib/work-with-us-media"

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

/**
 * The "Work with us" slide: a call to action for organizations, not a listing.
 * Each showing takes the next photo (lib/work-with-us-media); this base copy has none.
 */
export const WORK_WITH_US_SLIDE: StoryItem = {
  id: "cta:work-with-us",
  cta: "work-with-us",
  type: "opportunity",
  title: "Got an opportunity, event, job or resource?",
  org: "UP",
  place: null,
  image: null,
  blurb: "List it on UP and put it in front of 10,000+ ambitious young Africans.",
  closes: null,
  closesLabel: null,
  url: "/work-with-us",
  applyUrl: null,
  carry: 0,
}

export function withPromoSlides(stories: Story[], day: string = new Date().toDateString()): Story[] {
  const promos = stories.find((s) => s.kind === "featured")?.items ?? []
  // Promotions alternate with Work with us; with none, it is Work with us alone.
  const pool: StoryItem[] = promos.length
    ? promos.flatMap((p) => [p, WORK_WITH_US_SLIDE])
    : [WORK_WITH_US_SLIDE]
  let turn = 0
  let since = 0
  let ctaShown = 0
  let gap = gapBefore(0, pool.length, day)
  return stories.map((story) => {
    if (story.kind === "featured") return story
    const items: StoryItem[] = []
    let inserted = false
    for (const item of story.items) {
      items.push(item)
      if (item.promoted || item.cta) continue
      since++
      if (since < gap || inserted) continue
      const promo = pool[turn % pool.length]
      if (story.items.some((i) => i.id === promo.id)) continue
      if (promo.cta) {
        // A different photo each time it shows, and a distinct id so two in a row never share one.
        const photo = workWithUsPhoto(ctaShown)
        const copy = workWithUsCopy(ctaShown, day)
        items.push({
          ...promo,
          id: `${promo.id}:${ctaShown}`,
          title: copy.title,
          blurb: copy.body,
          image: photo.url,
          imageCredit: photo.credit,
        })
        ctaShown++
      } else {
        items.push({ ...promo, promoted: true })
      }
      inserted = true
      turn++
      since = 0
      gap = gapBefore(turn, pool.length, day)
    }
    return inserted ? { ...story, items } : story
  })
}
