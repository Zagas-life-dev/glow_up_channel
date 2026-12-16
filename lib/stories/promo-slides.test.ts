/** Extreme promotions slot into regular stories, taking turns with Work with us: one slide after every 4–5 listing slides. */
import { expect, it } from "vitest"
import { gapBefore, promoGap, REPEAT_GAP, WORK_WITH_US_SLIDE, withPromoSlides } from "@/lib/stories/promo-slides"
import type { Story, StoryItem } from "@/lib/stories/api"

const item = (id: string): StoryItem => ({
  id, type: "opportunity", title: id, org: null, place: null, image: null, blurb: null,
  closes: null, closesLabel: null, url: `/opportunities/${id}`, applyUrl: null, carry: 0,
})
const story = (id: string, kind: Story["kind"], ids: string[]): Story => ({
  id, kind, categoryId: null, title: id, subtitle: null, reason: null, urgent: false, seen: false, seenIds: [], items: ids.map(item),
})
const ids = (s: Story) => s.items.map((i) => (i.cta ? "WWU" : i.promoted ? `*${i.id}` : i.id))
const slot = (i: StoryItem) => !!(i.promoted || i.cta)

it("puts one slot slide inside each full story, after the 4th or 5th slide, taking turns promo / Work with us", () => {
  const row = [
    story("featured", "featured", ["p1", "p2"]),
    story("digest", "digest", ["a", "b", "c", "d", "e"]),
    story("tech", "category", ["f", "g", "h", "i", "j"]),
    story("jobs", "category", ["k", "l", "m", "n", "o"]),
  ]
  for (const day of ["Mon", "Tue", "Wed", "Thu"]) {
    const out = withPromoSlides(row, day)
    expect(out[0]).toBe(row[0]) // the featured story itself is untouched
    // One slot slide per full story, 4–5 listing slides apart, counted across the row.
    let since = 0
    for (const s of out.slice(1)) {
      expect(s.items.length).toBe(6)
      for (const i of s.items) {
        if (slot(i)) { expect([4, 5]).toContain(since); since = 0 } else since++
      }
    }
    expect(out[1].items.find(slot)!.id).toBe("p1")
    expect(out[2].items.find(slot)!.cta).toBe(WORK_WITH_US_SLIDE.cta)
    expect(out[3].items.find(slot)!.id).toBe("p2")
  }
})

it("the Work with us slide is never marked promoted", () => {
  const out = withPromoSlides([story("featured", "featured", ["p1"]), story("a", "category", ["a", "b", "c", "d", "e"]), story("b", "category", ["f", "g", "h", "i", "j"])], "Mon")
  const wwu = out[2].items.find((i) => i.cta)!
  expect(wwu.promoted).toBeUndefined()
  expect(wwu.url).toBe("/work-with-us")
  expect(wwu.image).toMatch(/^https:\/\/images\.unsplash\.com\//)
  expect(wwu.imageCredit).toMatch(/Unsplash$/)
})

it("short stories share the count; same row and day, same result", () => {
  const row = [story("featured", "featured", ["p1"]), story("a", "category", ["a", "b"]), story("b", "category", ["c", "d", "e"])]
  const out = withPromoSlides(row, "Mon")
  expect(ids(out[1])).toEqual(["a", "b"])
  expect(ids(out[2]).filter((x) => x.startsWith("*"))).toEqual(["*p1"])
  expect(withPromoSlides(row, "Mon")).toEqual(out)
  expect([4, 5]).toContain(promoGap("x"))
})

it("with no live promotion, Work with us fills the slots: after 4–5 slides, then every 10", () => {
  const letters = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
  const row = ["a", "b", "c", "d", "e"].map((p) => story(p, "category", letters(p, 5)))
  const out = withPromoSlides(row, "Mon")
  const gaps: number[] = []
  let since = 0
  for (const s of out) for (const i of s.items) {
    if (i.promoted) throw new Error("no promos here")
    if (i.cta) { gaps.push(since); since = 0 } else since++
  }
  expect([4, 5]).toContain(gaps[0])
  expect(gaps.length).toBeGreaterThanOrEqual(2)
  expect(gaps.slice(1).every((g) => g === REPEAT_GAP)).toBe(true)
})

it("skips a story that already holds the promoted listing", () => {
  const row = [story("featured", "featured", ["p1"]), story("a", "category", ["a", "p1", "c", "d", "e"])]
  expect(withPromoSlides(row, "Mon")[1].items.filter((i) => i.promoted)).toEqual([])
})

it("once every promo and its Work with us turn have shown, a repeat waits 10 listing slides", () => {
  const letters = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
  const row = [
    story("featured", "featured", ["p1"]),
    ...["a", "b", "c", "d", "e", "f"].map((p) => story(p, "category", letters(p, 5))),
  ]
  const out = withPromoSlides(row, "Mon")
  // Flatten listing slides across the row; record how many came before each slot slide.
  const gaps: number[] = []
  const order: string[] = []
  let since = 0
  for (const s of out.slice(1)) for (const i of s.items) {
    if (slot(i)) { gaps.push(since); order.push(i.cta ? "WWU" : i.id); since = 0 } else since++
  }
  expect(order.slice(0, 4)).toEqual(["p1", "WWU", "p1", "WWU"])
  expect([4, 5]).toContain(gaps[0]) // p1: normal pace
  expect([4, 5]).toContain(gaps[1]) // Work with us: normal pace
  expect(gaps.slice(2).every((g) => g === REPEAT_GAP)).toBe(true) // repeats
  expect(gapBefore(1, 2, "Mon")).toBeLessThan(REPEAT_GAP)
})

it("each Work with us slide gets the next photo", () => {
  const letters = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
  const row = ["a", "b", "c", "d", "e", "f", "g"].map((p) => story(p, "category", letters(p, 5)))
  const shown = withPromoSlides(row, "Mon").flatMap((s) => s.items.filter((i) => i.cta))
  expect(shown.length).toBeGreaterThanOrEqual(2)
  expect(shown[0].image).not.toBe(shown[1].image)
  expect(new Set(shown.map((i) => i.id)).size).toBe(shown.length)
})

it("Work with us slides take their words from the shared list, and vary", async () => {
  const { WORK_WITH_US_COPY } = await import("@/lib/work-with-us-media")
  const letters = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
  const row = ["a", "b", "c", "d", "e", "f", "g"].map((p) => story(p, "category", letters(p, 5)))
  const shown = withPromoSlides(row, "Mon").flatMap((s) => s.items.filter((i) => i.cta))
  for (const s of shown) expect(WORK_WITH_US_COPY.some((c) => c.title === s.title && c.body === s.blurb)).toBe(true)
  expect(new Set(shown.map((s) => s.title)).size).toBeGreaterThan(1)
})
