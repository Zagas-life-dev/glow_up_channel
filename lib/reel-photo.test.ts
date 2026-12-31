import { describe, expect, it } from "vitest"
import { createReelPhotoPicker, photoCategories } from "@/lib/reel-photo"

const listing = (over: Partial<Parameters<typeof photoCategories>[0]>) => ({ _id: "1", title: "Untitled", type: "opportunity", ...over })

describe("the photo for a listing with none of its own", () => {
  it("pictures what the listing is", () => {
    expect(photoCategories(listing({ title: "Mastercard Scholarship 2027" }))[0]).toBe("scholarship")
    expect(photoCategories(listing({ title: "Staff Nurse", type: "job" }))[0]).toBe("health")
    expect(photoCategories(listing({ title: "Something", type: "event" }))).toEqual(["conference"])
  })

  it("does not read a field into part of another word", () => {
    expect(photoCategories(listing({ title: "Paid placement", type: "job" }))).toEqual(["job"])
  })

  it("never gives neighbours the same photo", () => {
    const pick = createReelPhotoPicker()
    const urls = Array.from({ length: 12 }, (_, i) => pick(listing({ _id: `job-${i}`, title: "Cleaner", type: "job" })).url)
    expect(new Set(urls).size).toBe(12)
  })

  it("keeps the photos already shown when more of the feed loads", () => {
    const items = Array.from({ length: 30 }, (_, i) => listing({ _id: `x${i}`, title: "Grant" }))
    const short = createReelPhotoPicker()
    const long = createReelPhotoPicker()
    expect(items.slice(0, 15).map((i) => short(i).url)).toEqual(items.map((i) => long(i).url).slice(0, 15))
  })
})
