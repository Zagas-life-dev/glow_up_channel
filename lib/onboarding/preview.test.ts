import { describe, expect, it } from "vitest"

import { GENERAL_SKILLS, suggestSkills, type OnboardingPreview } from "@/lib/onboarding/preview"
import { TAG_BY_ID } from "@/lib/nlp/taxonomy"
import { formatPhoneForDisplay } from "@/lib/geo/dial-codes"

const preview = (skills: { id: string; count: number }[], industries = ["industry:technology"]): OnboardingPreview => ({
  total: 10,
  byKind: { job: 5, opportunity: 5, event: 0 },
  skills,
  samples: [],
  industries,
})

describe("skill suggestions", () => {
  it("leads with the skills live listings in the picked field ask for, most asked first", () => {
    const result = suggestSkills({
      preview: preview([
        { id: "skill:sql", count: 40 },
        { id: "skill:python", count: 12 },
      ]),
      answers: { industrySectors: ["Technology"] },
    })
    expect(result[0]).toEqual({ id: "skill:sql", source: "listings", count: 40 })
    expect(result[1].id).toBe("skill:python")
    // Then the field's own skills, before anything general.
    expect(result[2].source).toBe("field")
    expect(TAG_BY_ID.get(result[2].id)?.parent).toBe("industry:technology")
  })

  it("fills with general skills only when the field runs out", () => {
    const result = suggestSkills({ preview: preview([], ["industry:law"]), answers: {} })
    expect(result[0]).toEqual({ id: "skill:legal-drafting", source: "field", count: undefined })
    expect(result.slice(1).every((s) => s.source === "general")).toBe(true)
  })

  it("works offline from the answers alone, and never repeats a picked skill", () => {
    const result = suggestSkills({
      preview: null,
      answers: { industrySectors: ["Creative Arts & Media"] },
      exclude: [TAG_BY_ID.get("skill:graphic-design")!.label],
    })
    expect(result[0].source).toBe("field")
    expect(result.map((s) => s.id)).not.toContain("skill:graphic-design")
    expect(result.some((s) => s.id === "skill:video")).toBe(true)
  })

  it("only lists real skill tags", () => {
    for (const id of GENERAL_SKILLS) expect(TAG_BY_ID.get(id)?.facet).toBe("skill")
  })
})

describe("phone display", () => {
  it("groups digits the way the country writes them, dropping the trunk zero", () => {
    expect(formatPhoneForDisplay("+234", "08012345678", "801 234 5678")).toBe("+234 801 234 5678")
    expect(formatPhoneForDisplay("+254", "712123456", "712 123456")).toBe("+254 712 123456")
  })

  it("falls back to threes when the length does not fit the example", () => {
    expect(formatPhoneForDisplay("+234", "80123456", "801 234 5678")).toBe("+234 801 234 56")
  })
})
