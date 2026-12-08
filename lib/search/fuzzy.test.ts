import { describe, expect, it } from "vitest"

import { categoriesForFeed } from "@/lib/categories"
import {
  editDistance,
  listingSimilarity,
  loadLiveVocabulary,
  rankByRelevance,
  relevance,
  searchCategories,
  understandQuery,
} from "@/lib/search/fuzzy"

describe("editDistance", () => {
  it("counts a swap of two letters as one edit", () => {
    expect(editDistance("scholarhsip", "scholarship")).toBe(1)
    expect(editDistance("lagso", "lagos")).toBe(1)
  })
  it("gives up past the limit", () => {
    expect(editDistance("abc", "xyzxyz", 2)).toBe(3)
  })
})

describe("understandQuery", () => {
  it("fixes common misspellings against the taxonomy", () => {
    expect(understandQuery("scholarhsip").corrected).toBe("scholarship")
    expect(understandQuery("internshp").corrected).toBe("internship")
    expect(understandQuery("enterpreneurship").corrected).toBe("entrepreneurship")
  })

  it("leaves real words alone", () => {
    const q = understandQuery("marketing jobs")
    expect(q.corrected).toBeNull()
    expect(q.terms.map((t) => t.word)).toEqual(["marketing", "jobs"])
  })

  it("corrects towards live title words, so a misspelt event name still finds it", () => {
    loadLiveVocabulary([["lagos", 40], ["afrofest", 3], ["hackathon", 6]])
    expect(understandQuery("afrofets lagso").corrected).toBe("afrofest lagos")
  })

  it("sends every word as a group of alternatives, keeping the typed word", () => {
    const q = understandQuery("scholarhsip")
    const group = q.apiSearch.split("|")
    expect(group).toContain("scholarship")
    expect(group).toContain("scholarhsip")
  })

  it("adds similar words", () => {
    const q = understandQuery("vacancy")
    expect(q.apiSearch.split("|")).toContain("job")
  })

  it("drops stopwords but keeps a query made only of them", () => {
    expect(understandQuery("jobs for the youth").terms.map((t) => t.word)).toEqual(["jobs", "youth"])
    expect(understandQuery("the").terms.length).toBe(1)
  })
})

describe("relevance", () => {
  const items = [
    { _id: "1", title: "Data analyst intern", description: "Excel", createdAt: "2026-12-01" },
    { _id: "2", title: "Chevening Scholarship 2027", description: "Fully funded masters", createdAt: "2026-11-01" },
    { _id: "3", title: "Marketing lead", description: "We also offer a scholarship for staff", createdAt: "2026-12-05" },
  ]

  it("puts the title match first even when it is older", () => {
    const ranked = rankByRelevance(items, understandQuery("chevening scholarhsip"))
    expect(ranked[0]._id).toBe("2")
  })

  it("scores an exact title near the top", () => {
    expect(relevance(items[1], understandQuery("Chevening Scholarship 2027"))).toBeGreaterThanOrEqual(90)
  })
})

describe("searchCategories", () => {
  const rows = categoriesForFeed("all", null)

  it("finds a category by label, keyword or typo", () => {
    expect(searchCategories(rows, "tech")[0].category.id).toBe("tech")
    expect(searchCategories(rows, "coding")[0].category.id).toBe("tech")
    expect(searchCategories(rows, "enterprenur")[0].category.id).toBe("entrepreneurship")
    expect(searchCategories(rows, "career")[0].category.id).toBe("career-development")
  })

  it("returns everything for an empty box", () => {
    expect(searchCategories(rows, "  ").length).toBe(rows.length)
  })
})

describe("categoriesForFeed", () => {
  it("hides empty categories and sorts by count within a group", () => {
    const rows = categoriesForFeed("resources", {
      resources: { total: 3, categories: { business: 2, tech: 1 } },
    })
    expect(rows.map((r) => r.category.id)).toEqual(["business", "tech"])
  })
})

describe("listingSimilarity", () => {
  it("rates listings sharing industry and skill tags above unrelated ones", () => {
    const a = { title: "Python developer", canonicalTags: ["industry:technology", "skill:python", "type:job"] }
    const b = { title: "Backend Python engineer", canonicalTags: ["industry:technology", "skill:python"] }
    const c = { title: "Nurse", canonicalTags: ["industry:health", "type:job"] }
    expect(listingSimilarity(a, b)).toBeGreaterThan(listingSimilarity(a, c))
  })
})
