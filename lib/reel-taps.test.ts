import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const sent = vi.hoisted(() => [] as unknown[][])
vi.mock("@/lib/traffic", () => ({ trackReel: (...args: unknown[]) => sent.push(args) }))

import { DOUBLE_TAP_MS, gridSquare, noteReelClick, onWords } from "./reel-taps"

const reel = { left: 0, top: 100, right: 400, bottom: 900 }

describe("where a tap landed", () => {
  it("finds the square of the heat map, and never leaves the grid", () => {
    expect(gridSquare(0, 100, reel)).toEqual({ row: 0, col: 0 })
    expect(gridSquare(200, 500, reel)).toEqual({ row: 4, col: 2 })
    expect(gridSquare(400, 900, reel)).toEqual({ row: 7, col: 4 })
    expect(gridSquare(-5, 2000, reel)).toEqual({ row: 7, col: 0 })
  })
  it("tells the words from the space beside them, and ignores lines cut off", () => {
    const lines = [
      { left: 20, top: 700, right: 200, bottom: 725 },
      { left: 20, top: 750, right: 200, bottom: 775 },
    ]
    const frame = { left: 20, top: 700, right: 320, bottom: 728 }
    expect(onWords(100, 710, lines, frame)).toBe(true)
    expect(onWords(205, 710, lines, frame)).toBe(true)
    expect(onWords(300, 710, lines, frame)).toBe(false)
    expect(onWords(100, 760, lines, frame)).toBe(false)
  })
})

describe("one tap or two", () => {
  let link: HTMLElement
  let minute = 0
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] })
    // The fake clock starts at zero again: begin each test a minute after the last one.
    vi.advanceTimersByTime((minute += 60_000))
    sent.length = 0
    document.body.innerHTML = '<article data-reel-card><a data-reel-open href="/jobs/1"></a><button>Like</button></article>'
    link = document.querySelector("a")!
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  })
  afterEach(() => {
    vi.runAllTimers()
    vi.useRealTimers()
  })
  const click = (x: number, y: number, target: Element = link, detail = 1) =>
    noteReelClick({ isTrusted: true, button: 0, detail, target, clientX: x, clientY: y } as unknown as MouseEvent)
  const down = (x: number, y: number) => window.dispatchEvent(new MouseEvent("pointerdown", { clientX: x, clientY: y }))
  const said = () => sent.map(([action, info]) => `${action}:${(info as { zone: string }).zone}`)

  it("counts a single tap once it is sure no second one follows", () => {
    click(100, 100)
    expect(sent).toEqual([])
    vi.advanceTimersByTime(DOUBLE_TAP_MS + 1)
    expect(said()).toEqual(["open:picture"])
  })
  it("counts a quick second tap as one double tap and not as an open", () => {
    click(100, 100)
    vi.advanceTimersByTime(150)
    down(110, 104)
    click(110, 104)
    vi.advanceTimersByTime(2000)
    expect(said()).toEqual(["double:picture"])
  })
  it("a second tap that is slow or far away is not a double tap", () => {
    click(100, 100)
    vi.advanceTimersByTime(DOUBLE_TAP_MS + 50)
    down(100, 100)
    expect(said()).toEqual(["open:picture"])
    click(100, 100)
    vi.advanceTimersByTime(100)
    down(300, 500)
    vi.advanceTimersByTime(DOUBLE_TAP_MS)
    expect(said()).toEqual(["open:picture", "open:picture"])
  })
  it("leaves out the like button, and names the keyboard", () => {
    click(100, 100, document.querySelector("button")!)
    click(0, 0, link, 0)
    vi.advanceTimersByTime(1000)
    expect(said()).toEqual(["open:key"])
  })
})
