/**
 * How people handle a For You reel: where they tap to open a listing, whether they
 * double tap the way TikTok likes a video, and whether they swipe.
 *
 * The whole reel is one link, so the browser cannot say if a finger landed on the
 * picture or on the words: the position is checked against the words themselves.
 *
 * The first tap already opens the listing. The second tap of a double tap can land on
 * the page that is coming in, so it is listened for on the window, and every tap waits
 * that long before it is counted. A double tap is then never mistaken for a plain open.
 *
 * Counted per browser per day (reel_days on our servers). Nothing says which listing.
 */

import { trackReel } from "@/lib/traffic"

export type ReelZone = "picture" | "title" | "text" | "button"

/** The second tap of a double tap comes within this long (what Android uses)... */
export const DOUBLE_TAP_MS = 300
/** ...and this close to the first. */
export const DOUBLE_TAP_PX = 60
/** The heat map's grid: this many squares across and down a reel. */
export const REEL_GRID = { across: 5, down: 8 } as const
/** A thumb is wide: this close to the words is on the words. */
const NEAR_PX = 8

type Box = { left: number; top: number; right: number; bottom: number }

/** The square of the grid a point falls in, as "down,across" counted from the top left. */
export function gridSquare(x: number, y: number, reel: Box): { row: number; col: number } {
  const at = (value: number, from: number, to: number, squares: number) =>
    Math.max(0, Math.min(squares - 1, Math.floor(((value - from) / Math.max(1, to - from)) * squares)))
  return { row: at(y, reel.top, reel.bottom, REEL_GRID.down), col: at(x, reel.left, reel.right, REEL_GRID.across) }
}

/** Is the point on (or right beside) one of these lines of words? `frame` is the visible part: clamped lines are not there. */
export function onWords(x: number, y: number, lines: Box[], frame: Box): boolean {
  return lines.some((line) => {
    const bottom = Math.min(line.bottom, frame.bottom)
    if (bottom <= line.top) return false
    return x >= line.left - NEAR_PX && x <= line.right + NEAR_PX && y >= line.top - NEAR_PX && y <= bottom + NEAR_PX
  })
}

function hits(el: Element | null, x: number, y: number): boolean {
  if (!el) return false
  const range = document.createRange()
  range.selectNodeContents(el)
  return onWords(x, y, Array.from(range.getClientRects()), el.getBoundingClientRect())
}

/** What of the reel a tap landed on. */
export function zoneAt(reel: Element, target: Element, x: number, y: number): ReelZone {
  const words = reel.querySelector("[data-reel-text]")
  if (words && target.closest("a") && words.contains(target)) return "button"
  if (hits(reel.querySelector("h2"), x, y)) return "title"
  if (words && Array.from(words.children).some((el) => !el.matches("h2, a") && hits(el, x, y))) return "text"
  return "picture"
}

type Tap = { zone: ReelZone; row: number; col: number }
type Waiting = { x: number; y: number; until: number; settle: (double: boolean) => void }
let waiting: Waiting | null = null

const isSecond = (x: number, y: number) =>
  waiting !== null && performance.now() <= waiting.until && Math.hypot(waiting.x - x, waiting.y - y) <= DOUBLE_TAP_PX

/** Hold a tap back until it is clear whether a second one follows, then report it once. */
function waitForSecond(x: number, y: number, tap: Tap) {
  waiting?.settle(false)
  const onDown = (event: PointerEvent) => {
    if (isSecond(event.clientX, event.clientY)) mine.settle(true)
  }
  const timer = setTimeout(() => mine.settle(false), DOUBLE_TAP_MS)
  const mine: Waiting = {
    x,
    y,
    until: performance.now() + DOUBLE_TAP_MS,
    settle: (double) => {
      if (waiting !== mine) return
      waiting = null
      clearTimeout(timer)
      window.removeEventListener("pointerdown", onDown, true)
      trackReel(double ? "double" : "open", tap)
      // The click that ends the second tap is part of this double tap, not a new open.
      if (double) quietUntil = performance.now() + DOUBLE_TAP_MS
    },
  }
  waiting = mine
  window.addEventListener("pointerdown", onDown, true)
}
let quietUntil = 0

/** Every click inside the reels scroller. */
export function noteReelClick(event: MouseEvent): void {
  // A press from code is a swipe: use-reel-open reports those.
  if (!event.isTrusted || event.button !== 0) return
  const target = event.target as Element
  const reel = target.closest?.("[data-reel-card]")
  // The like, save, playlist and share buttons open nothing.
  if (!reel || !target.closest("a")) return
  // Enter on the link: a key, not a finger.
  if (event.detail === 0) return trackReel("open", { zone: "key" })
  if (performance.now() < quietUntil) return
  waitForSecond(event.clientX, event.clientY, {
    zone: zoneAt(reel, target, event.clientX, event.clientY),
    ...gridSquare(event.clientX, event.clientY, reel.getBoundingClientRect()),
  })
}
