import { beforeEach, describe, expect, it } from "vitest"
import { markKnownVisitor, visitorStateFor } from "@/lib/visitor-state"

const clear = () => {
  for (const name of ["up_known", "up_new", "up_vid"]) document.cookie = `${name}=; path=/; max-age=0`
}

beforeEach(clear)

describe("visitorStateFor", () => {
  it("signed in is a member, whatever the cookies say", () => {
    document.cookie = "up_new=1; path=/"
    expect(visitorStateFor(true)).toBe("member")
  })

  it("first visit this session is new", () => {
    document.cookie = "up_new=1; path=/"
    expect(visitorStateFor(false)).toBe("new")
  })

  it("been before, never signed in, is returning", () => {
    document.cookie = "up_vid=abc12345; path=/"
    expect(visitorStateFor(false)).toBe("returning")
  })

  it("signed in here before and signed out now is known, even on a new session", () => {
    markKnownVisitor()
    document.cookie = "up_new=1; path=/"
    expect(visitorStateFor(false)).toBe("known")
    expect(document.cookie).toContain("up_known=1")
  })
})
