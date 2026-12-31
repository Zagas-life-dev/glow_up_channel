import { describe, expect, it } from "vitest"
import { dragAxis, dragStep, opensOnRelease, slideLeft } from "./use-reel-swipe"

describe("the slide between reels", () => {
  it("starts where the reel is and settles without passing it", () => {
    expect(slideLeft(-700, 0, 0)).toBe(-700)
    let last = -700
    for (let ms = 16; ms <= 800; ms += 16) {
      const left = slideLeft(-700, 0, ms)
      expect(left).toBeGreaterThan(last)
      expect(left).toBeLessThan(0)
      last = left
    }
    expect(Math.abs(slideLeft(-700, 0, 800))).toBeLessThan(0.5)
  })

  it("is part way at a tenth of a second: a slide, not a swap", () => {
    const left = Math.abs(slideLeft(-700, 0, 100))
    expect(left).toBeGreaterThan(200)
    expect(left).toBeLessThan(650)
  })
})

describe("letting go of a drag", () => {
  it("moves one reel on a flick or a fifth of the screen", () => {
    expect(dragStep(40, 0.8, 700)).toBe(1)
    expect(dragStep(-40, -0.8, 700)).toBe(-1)
    expect(dragStep(200, 0, 700)).toBe(1)
  })

  it("stays on a small slow drag, or one flicked back", () => {
    expect(dragStep(60, 0.1, 700)).toBe(0)
    expect(dragStep(200, -0.8, 700)).toBe(0)
  })
})

describe("swiping a reel to the left", () => {
  it("tells sideways from up and down, and waits until it can", () => {
    expect(dragAxis(-3, 2)).toBeNull()
    expect(dragAxis(-20, 4)).toBe("side")
    expect(dragAxis(-20, 19)).toBe("feed")
    expect(dragAxis(2, -30)).toBe("feed")
  })

  it("opens on a flick to the left or a third of the way over", () => {
    expect(opensOnRelease(40, 0.8, 375)).toBe(true)
    expect(opensOnRelease(130, 0, 375)).toBe(true)
  })

  it("springs back on a small slow drag, or one flicked back", () => {
    expect(opensOnRelease(60, 0.1, 375)).toBe(false)
    expect(opensOnRelease(300, -0.8, 375)).toBe(false)
    expect(opensOnRelease(0, 0.8, 375)).toBe(false)
  })
})
