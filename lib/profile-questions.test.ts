import { beforeEach, describe, expect, it } from "vitest"
import { PROFILE_QUESTIONS, askedToday, markAsked, nextQuestion, profileStrength } from "./profile-questions"

describe("profile questions", () => {
  beforeEach(() => localStorage.clear())

  it("asks the first unanswered one, in order", () => {
    expect(nextQuestion({ country: "Nigeria" })?.id).toBe("field")
    expect(nextQuestion({ country: "Nigeria", fieldOfStudy: "Law" })?.id).toBe("level")
    expect(nextQuestion({ country: "Nigeria", fieldOfStudy: "Law" }, ["level"])?.id).toBe("skill")
  })

  it("nothing when all are answered or there is no profile", () => {
    const full = { country: "NG", fieldOfStudy: "Law", educationLevel: "Graduate", skills: ["Excel"], aspirations: ["x"], phoneNumber: "+234", heardFrom: { source: "tiktok" } }
    expect(nextQuestion(full as never)).toBeNull()
    expect(profileStrength(full as never)).toBe(100)
    expect(nextQuestion(null)).toBeNull()
  })

  it("strength grows with answers", () => {
    expect(profileStrength({ country: "NG" })).toBe(Math.round((1 / (PROFILE_QUESTIONS.length + 1)) * 100))
    expect(profileStrength({ country: "NG", fieldOfStudy: "Law" })).toBeGreaterThan(profileStrength({ country: "NG" }))
  })

  it("one a day", () => {
    expect(askedToday()).toBe(false)
    markAsked()
    expect(askedToday()).toBe(true)
  })

  it("answers become the right PATCH fields", () => {
    const by = (id: string) => PROFILE_QUESTIONS.find((q) => q.id === id)!
    expect(by("skill").toFields("Excel")).toEqual({ skills: ["Excel"] })
    expect(by("phone").toFields("+234 801-234 5678")).toEqual({ phoneNumber: "+2348012345678" })
    expect(by("heard").toFields("tiktok")).toEqual({ heardFrom: { source: "tiktok" } })
  })
})
