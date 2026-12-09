import { describe, expect, it } from "vitest"
import { getCategory } from "@/lib/categories"
import { fieldShelves, resourceKind, resourcePrice, resourceSource, samplesByCategory } from "./browse"

describe("fieldShelves", () => {
  it("keeps field categories with resources, biggest first", () => {
    const rows = fieldShelves({ resources: { total: 9, categories: { tech: 2, finance: 5, students: 7, arts: 0 } } })
    // "students" is a people category, not a field.
    expect(rows.map((r) => r.category.id)).toEqual(["finance", "tech"])
    expect(fieldShelves(null)).toEqual([])
  })
})

describe("samplesByCategory", () => {
  it("takes titles of resources tagged into each category", () => {
    const tech = getCategory("tech")!
    const tag = tech.tags[0]
    const samples = samplesByCategory(
      [
        { _id: "1", title: "Python for beginners", canonicalTags: [tag] },
        { _id: "2", title: "Budgeting 101", canonicalTags: [] },
        { _id: "3", title: "Git crash course", canonicalTags: [tag] },
        { _id: "4", title: "Docker", canonicalTags: [tag] },
      ],
      [tech],
    )
    expect(samples.get("tech")?.titles).toEqual(["Python for beginners", "Git crash course"])
    // None carries a picture, so the shelf gets its field's stock photo.
    expect(samples.get("tech")?.cover).toMatch(/^https:\/\//)
  })

  it("never gives two shelves the same photo", () => {
    const fields = ["tech", "data-ai", "engineering", "business", "marketing", "finance"].map((id) => getCategory(id)!)
    const same = { url: "https://images.unsplash.com/photo-same", credit: "A / Unsplash" }
    const items = fields.map((f, i) => ({ _id: String(i), title: f.id, canonicalTags: [f.tags[0]], stockImage: same }))
    const covers = [...samplesByCategory(items, fields).values()].map((s) => s.cover)
    expect(covers.every(Boolean)).toBe(true)
    expect(new Set(covers).size).toBe(covers.length)
    expect(covers.filter((c) => c === same.url)).toHaveLength(1)
  })
})

describe("labels", () => {
  it("reads the kind and price", () => {
    expect(resourceKind({ _id: "a", resourceType: "e_book" })).toBe("E book")
    expect(resourceKind({ _id: "a", category: "Course" })).toBe("Course")
    expect(resourceKind({ _id: "a" })).toBeNull()
    expect(resourceKind({ _id: "a", resourceType: "link" })).toBeNull()
    expect(resourceKind({ _id: "a", resourceType: "link", category: "Guide" })).toBe("Guide")
    expect(resourcePrice({ _id: "a", pricing: { isPaid: true } })).toBe("paid")
    // isPaid defaults to false on upload, so a Selar link still means paid.
    expect(resourcePrice({ _id: "a", pricing: { isPaid: false }, paymentLink: "https://fisayo.selar.com/x" })).toBe("paid")
    expect(resourcePrice({ _id: "a", paymentLink: "https://mainstack.com/p/1" })).toBe("paid")
    expect(resourcePrice({ _id: "a", paymentLink: "https://nileonline.com.ng/c" })).toBeNull()
    expect(resourcePrice({ _id: "a", fileUrl: "https://res.cloudinary.com/x.pdf" })).toBe("free")
    expect(resourceSource({ _id: "a", paymentLink: "https://fisayo.selar.com/x" })).toBe("Selar")
    expect(resourceSource({ _id: "a", paymentLink: "https://www.nileonline.com.ng/c" })).toBe("nileonline.com.ng")
  })
})

describe("covers", () => {
  it("fills every empty slot with a stock photo of the field, the same one each time", async () => {
    const { coverFor, stockCover } = await import("./browse")
    const tech = getCategory("tech")!
    const item = { _id: "r1", canonicalTags: [tech.tags[0]] }
    const first = coverFor(item)
    expect(first?.url).toMatch(/^https:\/\//)
    expect(coverFor(item)?.url).toBe(first?.url)
    expect(first?.credit).toBeTruthy()
    // Its own picture always wins.
    expect(coverFor({ ...item, image: "https://x.test/flyer.png" })?.url).toBe("https://x.test/flyer.png")
    // A field the library has no topic for still gets a general photo.
    expect(stockCover("sports", "s")?.url).toMatch(/^https:\/\//)
  })
})
