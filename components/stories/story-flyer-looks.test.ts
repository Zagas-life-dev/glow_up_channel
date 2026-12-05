import { describe, expect, it } from "vitest"
import { FLYER_LOOKS, flyerCredit, pickFlyerLooks } from "./story-flyer-looks"

const items = (n: number, withImage = true) =>
  Array.from({ length: n }, (_, i) => ({ id: `listing-${i}`, image: withImage ? `https://cdn.example.com/${i}.jpg` : null }))

describe("pickFlyerLooks", () => {
  it("is stable for the same story and day", () => {
    expect(pickFlyerLooks(items(5), "expiring:Sat Dec 05 2026")).toEqual(pickFlyerLooks(items(5), "expiring:Sat Dec 05 2026"))
  })

  it("never shows the same look twice in a row", () => {
    for (let day = 0; day < 200; day++) {
      const looks = pickFlyerLooks(items(5), `digest:${day}`)
      for (let i = 1; i < looks.length; i++) expect(looks[i]).not.toBe(looks[i - 1])
    }
  })

  it("uses every look across days", () => {
    const seen = new Set<string>()
    for (let day = 0; day < 100; day++) pickFlyerLooks(items(5), `digest:${day}`).forEach((l) => l && seen.add(l))
    expect([...seen].sort()).toEqual([...FLYER_LOOKS].sort())
  })

  it("gives no look to a slide without a flyer", () => {
    const mixed = [...items(1), ...items(1, false).map((i) => ({ ...i, id: "no-image" })), ...items(1)]
    expect(pickFlyerLooks(mixed, "x")[1]).toBeNull()
  })
})

describe("flyerCredit", () => {
  it("credits the listing's own site before the image host", () => {
    expect(flyerCredit("https://res.cloudinary.com/a.png", "https://www.tix.africa/discover/x")).toBe("tix.africa")
    expect(flyerCredit("https://img.evbuc.com/a.jpg", null)).toBe("img.evbuc.com")
  })
})
