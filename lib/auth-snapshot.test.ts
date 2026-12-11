// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import { accessTokenFresh, readAuthSnapshot } from "./auth-context"

describe("readAuthSnapshot", () => {
  beforeEach(() => window.localStorage.clear())

  it("returns the remembered person when fresh", () => {
    const now = Date.now()
    window.localStorage.setItem("up-auth-snapshot", JSON.stringify({ user: { _id: "u1", email: "a@b.c" }, profile: { onboardingCompleted: true }, savedAt: now - 1000 }))
    expect(readAuthSnapshot(now)).toEqual({ user: { _id: "u1", email: "a@b.c" }, profile: { onboardingCompleted: true } })
  })

  it("ignores a snapshot older than a week, a broken one, or none", () => {
    const now = Date.now()
    window.localStorage.setItem("up-auth-snapshot", JSON.stringify({ user: { _id: "u1" }, savedAt: now - 8 * 24 * 3600 * 1000 }))
    expect(readAuthSnapshot(now)).toBeNull()
    window.localStorage.setItem("up-auth-snapshot", "{not json")
    expect(readAuthSnapshot(now)).toBeNull()
    window.localStorage.setItem("up-auth-snapshot", JSON.stringify({ user: {}, savedAt: now }))
    expect(readAuthSnapshot(now)).toBeNull()
    window.localStorage.removeItem("up-auth-snapshot")
    expect(readAuthSnapshot(now)).toBeNull()
  })
})

describe("accessTokenFresh", () => {
  const jwt = (exp: number) => `x.${btoa(JSON.stringify({ exp })).replace(/=+$/, "")}.y`
  it("only a token with more than a minute left counts", () => {
    const now = Date.now()
    expect(accessTokenFresh(jwt(Math.floor(now / 1000) + 3600), now)).toBe(true)
    expect(accessTokenFresh(jwt(Math.floor(now / 1000) + 30), now)).toBe(false)
    expect(accessTokenFresh(jwt(Math.floor(now / 1000) - 10), now)).toBe(false)
    expect(accessTokenFresh("garbage", now)).toBe(false)
    expect(accessTokenFresh(null, now)).toBe(false)
  })
})
