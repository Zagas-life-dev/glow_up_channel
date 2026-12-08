import { afterEach, describe, expect, it } from "vitest"
import { HOME_SESSION_ATTR, HOME_SESSION_SCRIPT, HOME_SESSION_STYLE } from "@/lib/home-session"

const run = () => new Function(HOME_SESSION_SCRIPT)()

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute(HOME_SESSION_ATTR)
})

describe("home session script", () => {
  it("marks a browser that holds a session, so the landing stays hidden for members", () => {
    localStorage.setItem("accessToken", "t")
    run()
    expect(document.documentElement.hasAttribute(HOME_SESSION_ATTR)).toBe(true)
  })

  it("leaves a signed-out visitor's landing visible", () => {
    run()
    expect(document.documentElement.hasAttribute(HOME_SESSION_ATTR)).toBe(false)
  })

  it("hides only the landing wrapper", () => {
    expect(HOME_SESSION_STYLE).toBe(`html[${HOME_SESSION_ATTR}] .home-landing{display:none}`)
  })
})
