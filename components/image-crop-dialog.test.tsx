/**
 * The cropper sizes the photo to its frame (not the photo's own pixels) and zoom
 * grows it. Regression: the frame was measured before the dialog mounted, so the
 * width stayed 0, a big photo spilled past the screen and zoom did nothing.
 */

import { afterEach, beforeAll, expect, it, vi } from "vitest"
import { act } from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { ImageCropDialog } from "@/components/image-crop-dialog"

const FRAME_W = 600

beforeAll(() => {
  // jsdom has no layout: every element reports a 600px-wide box.
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => FRAME_W })
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver
  URL.createObjectURL = vi.fn(() => "blob:photo")
  URL.revokeObjectURL = vi.fn()
})

afterEach(cleanup)

function photo() {
  return document.querySelector("img") as HTMLImageElement
}

it("fits a big photo to the frame, and zoom makes it bigger", async () => {
  const file = new File(["x"], "big.jpg", { type: "image/jpeg" })
  render(<ImageCropDialog file={file} onCancel={() => {}} onDone={() => {}} />)

  const img = photo()
  Object.defineProperty(img, "naturalWidth", { value: 4000 })
  Object.defineProperty(img, "naturalHeight", { value: 3000 })
  await act(async () => {
    fireEvent.load(img)
  })

  // 4000x3000 covering a 600x337.5 frame: width 600, not 4000.
  expect(parseFloat(photo().style.width)).toBeCloseTo(600, 0)
  expect(photo().style.opacity).toBe("1")

  await act(async () => {
    fireEvent.change(screen.getByLabelText("Zoom"), { target: { value: "2" } })
  })
  expect(parseFloat(photo().style.width)).toBeCloseTo(1200, 0)

  // Zooming keeps the middle in the middle: offset is -(1200-600)/2.
  expect(photo().style.transform).toContain("translate(-300px")
})
