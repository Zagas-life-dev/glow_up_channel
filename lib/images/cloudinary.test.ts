import { describe, expect, it } from "vitest"
import { sizedImage } from "./cloudinary"

const base = "https://res.cloudinary.com/dd7fbnago/image/upload/"

describe("sizedImage", () => {
  it("asks Cloudinary for a resized, compressed copy", () => {
    expect(sizedImage(`${base}v1797276554/glowup-channel/playlist-covers/abc.jpg`, 200)).toBe(
      `${base}f_auto,q_auto,c_limit,w_400/v1797276554/glowup-channel/playlist-covers/abc.jpg`,
    )
  })

  it("leaves a URL that already has a transformation alone", () => {
    const url = `${base}c_scale,h_120,f_png,q_auto/v1/brand/logo.png`
    expect(sizedImage(url, 200)).toBe(url)
  })

  it("leaves other hosts, raw files and empty values alone", () => {
    expect(sizedImage("https://example.com/a.jpg", 200)).toBe("https://example.com/a.jpg")
    const raw = "https://res.cloudinary.com/dd7fbnago/raw/upload/v1/a.pdf"
    expect(sizedImage(raw, 200)).toBe(raw)
    expect(sizedImage(null, 200)).toBe("")
  })
})
