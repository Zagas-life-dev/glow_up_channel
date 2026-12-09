/** Extreme promotions slot into regular stories: one slide after every 4–5 listing slides. */
import { expect, it } from "vitest"
import { gapBefore, promoGap, REPEAT_GAP, withPromoSlides } from "@/lib/stories/promo-slides"
import type { Story, StoryItem } from "@/lib/stories/api"

const item = (id: string): StoryItem => ({
  id, type: "opportunity", title: id, org: null, place: null, image: null, blurb: null,
  closes: null, closesLabel: null, url: `/opportunities/${id}`, applyUrl: null, carry: 0,
})
const story = (id: string, kind: Story["kind"], ids: string[]): Story => ({
  id, kind, categoryId: null, title: id, subtitle: null, reason: null, urgent: false, seen: false, seenIds: [], items: ids.map(item),
})
const ids = (s: Story) => s.items.map((i) => (i.promoted ? `*${i.id}` : i.id))

it("puts one promo slide inside each full story, after the 4th or 5th slide", () => {
  const row = [
    story("featured", "featured", ["p1", "p2"]),
    story("digest", "digest", ["a", "b", "c", "d", "e"]),
    story("tech", "category", ["f", "g", "h", "i", "j"]),
  ]
  for (const day of ["Mon", "Tue", "Wed", "Thu"]) {
    const out = withPromoSlides(row, day)
    expect(out[0]).toBe(row[0]) // the featured story itself is untouched
    for (const s of out.slice(1)) {
      const at = s.items.findIndex((i) => i.promoted)
      expect(s.items.length).toBe(6)
      expect([4, 5]).toContain(at)
    }
    // Promos take turns.
    expect(out[1].items.find((i) => i.promoted)!.id).toBe("p1")
    expect(out[2].items.find((i) => i.promoted)!.id).toBe("p2")
  }
})

it("short stories share the count; nothing without a live promo; same row and day, same result", () => {
  const row = [story("featured", "featured", ["p1"]), story("a", "category", ["a", "b"]), story("b", "category", ["c", "d", "e"])]
  const out = withPromoSlides(row, "Mon")
  expect(ids(out[1])).toEqual(["a", "b"])
  expect(ids(out[2]).filter((x) => x.startsWith("*"))).toEqual(["*p1"])
  expect(withPromoSlides(row, "Mon")).toEqual(out)
  const none = [story("a", "category", ["a", "b", "c", "d", "e"])]
  expect(withPromoSlides(none, "Mon")).toBe(none)
  expect([4, 5]).toContain(promoGap("x"))
})

it("skips a story that already holds the promoted listing", () => {
  const row = [story("featured", "featured", ["p1"]), story("a", "category", ["a", "p1", "c", "d", "e"])]
  expect(withPromoSlides(row, "Mon")[1].items.filter((i) => i.promoted)).toEqual([])
})

it("once every promo has shown, a repeat waits 10 listing slides", () => {
  const letters = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
  const row = [
    story("featured", "featured", ["p1"]),
    story("a", "category", letters("a", 5)),
    story("b", "category", letters("b", 5)),
    story("c", "category", letters("c", 5)),
    story("d", "category", letters("d", 5)),
  ]
  const out = withPromoSlides(row, "Mon")
  // Flatten listing slides across the row; record how many came before each promo.
  const gaps: number[] = []
  let since = 0
  for (const s of out.slice(1)) for (const i of s.items) {
    if (i.promoted) { gaps.push(since); since = 0 } else since++
  }
  expect([4, 5]).toContain(gaps[0]) // first showing: normal pace
  expect(gaps.slice(1).every((g) => g === REPEAT_GAP)).toBe(true) // repeats of p1
  expect(gaps.length).toBeGreaterThanOrEqual(2)
  expect(gapBefore(1, 2, "Mon")).toBeLessThan(REPEAT_GAP) // second distinct promo keeps the 4–5 pace
})
