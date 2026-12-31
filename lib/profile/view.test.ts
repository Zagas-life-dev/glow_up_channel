import { describe, expect, it } from "vitest"
import { openAsks, typedAnswer, PROFILE_ASKS } from "./asks"
import { asListings, closingFirst, nameOf, type ProfileData } from "./view"
import { wrapWords } from "./card-image"

const profile = { _id: "1", email: "ada.private@example.test", firstName: null, lastName: null, bio: null, headline: null, profileImage: null, website: null, phoneNumber: null, work: null, education: null, isPrivate: false, role: "opportunity_seeker", createdAt: "2026-01-01", onboarding: null } as ProfileData
const item = (contentId: string, contentType = "job") => ({ contentId, contentType, title: contentId }) as never

describe("the profile page", () => {
  it("never shows someone else the start of an email address", () => {
    expect(nameOf(profile, true)).toBe("ada.private")
    expect(nameOf(profile, false)).toBe("UP member")
  })

  it("asks only what is missing, and not what was skipped", () => {
    expect(openAsks(profile)).toHaveLength(PROFILE_ASKS.length)
    expect(openAsks({ ...profile, firstName: "Ada" }, ["skills"]).map((ask) => ask.id)).not.toEqual(expect.arrayContaining(["firstName"]))
    expect(openAsks(profile, ["skills"]).map((ask) => ask.id)).not.toContain("skills")
  })

  it("takes a phone number only when it could be one", () => {
    const phone = PROFILE_ASKS.find((ask) => ask.id === "phoneNumber")!
    expect(typedAnswer(phone, "0801 234 5678")).toBe("08012345678")
    expect(typedAnswer(phone, "hello")).toBeNull()
  })

  it("puts what closes soonest first, drops gifts and repeats, and marks what is not in the feeds", () => {
    const found = new Map([
      ["late", { _id: "late", type: "job", title: "late", deadline: "2027-03-01" }],
      ["soon", { _id: "soon", type: "job", title: "soon", deadline: "2027-01-05" }],
    ]) as never
    const out = closingFirst(asListings([item("gone"), item("late"), item("soon"), item("soon"), item("g", "gift")], found))
    expect(out.map((listing) => listing._id)).toEqual(["soon", "late", "gone"])
    expect(out[2].partial).toBe(true)
  })

  it("fits long names on the card picture", () => {
    expect(wrapWords("one two three four", 2, (line) => line.length <= 8)).toEqual(["one two", "three f…"].map((l, i) => (i ? expect.stringMatching(/…$/) : l)))
  })
})
