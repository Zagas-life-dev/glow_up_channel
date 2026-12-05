import { describe, expect, it } from "vitest"
import { previewTitle, safePath } from "./share-preview"

describe("share preview", () => {
  it("puts the sharer's first name in front", () => {
    expect(previewTitle("Kachi", "Junior Analyst")).toBe("Kachi shared this with you: Junior Analyst")
    expect(previewTitle(null, "Junior Analyst")).toBe("Junior Analyst")
    expect(previewTitle("Kachi", null)).toBe("Kachi shared this with you: UP")
  })

  it("only sends people to paths on this site", () => {
    expect(safePath("/jobs/1?tab=x")).toBe("/jobs/1?tab=x")
    expect(safePath("//evil.test")).toBe("/")
    expect(safePath("https://evil.test")).toBe("/")
    expect(safePath("/\\evil.test")).toBe("/")
    expect(safePath(null)).toBe("/")
  })
})
