"use client"

/**
 * The slide between two reels.
 *
 * A finger on a touch screen already drags the feed (scroll snap), so touch is left to
 * the browser. Everything else goes through here: a mouse that drags, a wheel, a
 * trackpad and the arrow keys all slide one reel up while the next follows it in.
 *
 * It moves `scrollTop` itself rather than asking for `behavior: "smooth"`, because the
 * browser turns that into a jump when the computer's animation effects are off (a common
 * Windows setting), and one reel swapped for another with no movement gives no sense of
 * direction. The slide is what scrolling looks like, so it stays with reduced motion,
 * only quicker.
 *
 * A swipe to the left opens the reel's listing (use-reel-open). Touch needs `touch-action:
 * pan-y` on the scroller for that: the browser keeps up and down, and sideways comes here.
 */

import { useCallback, useEffect, useRef, type RefObject } from "react"

/** After a wheel turn moves the feed, ignore the wheel this long... */
const WHEEL_REST_MS = 450
/** ...and up to this long while the same trackpad swipe is still coasting. */
const WHEEL_TAIL_MS = 1200
/** How far a mouse moves before a press is a drag and not a click. */
const DRAG_START_PX = 6

/** A trackpad swipe this far sideways opens the listing. */
const WHEEL_SIDE_PX = 90

/** What a swipe to the left drives (use-reel-open). */
export type SideSwipe = {
  /** False when there is nothing to open. `by` is what is pulling it. */
  begin: (by: "swipe" | "key") => boolean
  /** How far the reel has been pulled to the left, in px. */
  move: (px: number) => void
  end: (open: boolean, velocity: number) => void
}

/** Which way a drag is going: up and down the feed, or sideways. Null while it is too short to tell. */
export function dragAxis(dx: number, dy: number): "feed" | "side" | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START_PX) return null
  return Math.abs(dx) > Math.abs(dy) * 1.2 ? "side" : "feed"
}

/** Does letting go here open the listing? A flick to the left, or a third of the way over. */
export function opensOnRelease(pulledPx: number, velocity: number, width: number): boolean {
  if (Math.abs(velocity) > 0.3) return velocity > 0 && pulledPx > 0
  return pulledPx > width / 3
}

/** How quickly the slide settles, per millisecond: about 0.45 s, or 0.35 s when calm. */
const STIFFNESS = 0.014
const STIFFNESS_CALM = 0.018
/** The most one frame may move the slide on: about 30 frames a second. */
const MAX_FRAME_MS = 34

/**
 * What is left of the slide after `ms`, starting `distance` px away and moving at
 * `velocity` px/ms. A spring that never overshoots: it leaves at the speed of the
 * hand and eases in.
 */
export function slideLeft(distance: number, velocity: number, ms: number, stiffness = STIFFNESS): number {
  return (distance + (velocity + stiffness * distance) * ms) * Math.exp(-stiffness * ms)
}

/** Which way a released drag goes: a flick, or a fifth of the screen, is one reel. */
export function dragStep(movedPx: number, velocity: number, height: number): -1 | 0 | 1 {
  // Dragged one way, then flicked back: it stays.
  if (Math.abs(velocity) > 0.3) return Math.sign(velocity) === Math.sign(movedPx) ? (Math.sign(movedPx) as 1 | -1) : 0
  if (Math.abs(movedPx) > height * 0.2) return Math.sign(movedPx) as 1 | -1
  return 0
}

/** `slideTo` moves the scroller; `side` is told about swipes to the left. */
export function useReelSwipe(scroller: RefObject<HTMLDivElement | null>, side: RefObject<SideSwipe | null>) {
  const frame = useRef(0)
  /** Where a slide under way is heading, so a second swipe counts from there. */
  const goal = useRef<number | null>(null)

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current)
    goal.current = null
    if (scroller.current) scroller.current.style.scrollSnapType = ""
  }, [scroller])

  const slideTo = useCallback(
    (top: number, velocity = 0) => {
      const el = scroller.current
      if (!el) return
      cancelAnimationFrame(frame.current)
      const to = Math.max(0, Math.min(top, el.scrollHeight - el.clientHeight))
      const from = el.scrollTop - to
      const stiffness = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? STIFFNESS_CALM : STIFFNESS
      // Faster than this and a hard flick would carry it past the reel and back.
      const fastest = stiffness * Math.abs(from)
      const speed = Math.max(-fastest, Math.min(fastest, velocity))
      goal.current = to
      // Snapping would pull every frame back to the reel it started from.
      el.style.scrollSnapType = "none"
      let last = performance.now()
      let elapsed = 0
      const tick = (now: number) => {
        // A late frame waits its turn: on a slow phone the slide takes longer, it never skips.
        elapsed += Math.max(0, Math.min(MAX_FRAME_MS, now - last))
        last = now
        const left = slideLeft(from, speed, elapsed, stiffness)
        if (Math.abs(left) < 0.5) {
          el.scrollTop = to
          stop()
          return
        }
        el.scrollTop = to + left
        frame.current = requestAnimationFrame(tick)
      }
      frame.current = requestAnimationFrame(tick)
    },
    [scroller, stop],
  )

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const height = () => Math.max(1, el.clientHeight)
    const step = (by: -1 | 0 | 1, velocity = 0, base = goal.current ?? el.scrollTop) =>
      slideTo((Math.round(base / height()) + by) * height(), velocity)

    let steppedAt = -WHEEL_TAIL_MS
    let lastWheel = 0
    let sideways = 0
    let lastSide = 0
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        const now = performance.now()
        if (now - lastSide > 200) sideways = 0
        lastSide = now
        // To the right is the browser's own "back".
        if (event.deltaX <= 0) return
        event.preventDefault()
        const before = sideways
        sideways += event.deltaX
        if (before < WHEEL_SIDE_PX && sideways >= WHEEL_SIDE_PX && goal.current === null && side.current?.begin("swipe")) side.current.end(true, 0)
        return
      }
      event.preventDefault()
      const now = performance.now()
      const sinceLast = now - lastWheel
      lastWheel = now
      // A trackpad keeps sending after the fingers lift: that tail is the same swipe.
      if (now - steppedAt < WHEEL_REST_MS || (sinceLast < 60 && now - steppedAt < WHEEL_TAIL_MS)) return
      if (Math.abs(event.deltaY) < 4) return
      steppedAt = now
      step(event.deltaY > 0 ? 1 : -1)
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" && !event.altKey && !(event.target as HTMLElement).closest("input,textarea,select")) {
        event.preventDefault()
        if (goal.current === null && side.current?.begin("key")) side.current.end(true, 0)
        return
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
      if ((event.target as HTMLElement).closest("input,textarea,select")) return
      event.preventDefault()
      step(event.key === "ArrowDown" ? 1 : -1)
    }

    let drag: { id: number; touch: boolean; axis: "feed" | "side" | "nothing"; x: number; lastX: number; y: number; top: number; base: number; moving: boolean; lastY: number; lastAt: number; velocity: number } | null = null
    let dragged = false
    const onDown = (event: PointerEvent) => {
      dragged = false
      const touch = event.pointerType !== "mouse"
      // The finger takes over from a slide under way.
      if (touch && goal.current !== null) stop()
      // A second finger is a pinch.
      if (!event.isPrimary) {
        if (drag?.moving && drag.axis === "side") side.current?.end(false, 0)
        drag = null
        return
      }
      if (event.button !== 0 || (event.target as HTMLElement).closest("input,textarea,select")) return
      drag = {
        id: event.pointerId,
        touch,
        axis: "feed",
        x: event.clientX,
        lastX: event.clientX,
        y: event.clientY,
        top: el.scrollTop,
        base: goal.current ?? el.scrollTop,
        moving: false,
        lastY: event.clientY,
        lastAt: event.timeStamp,
        velocity: 0,
      }
    }
    const onMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return
      if (!drag.moving) {
        const axis = dragAxis(event.clientX - drag.x, event.clientY - drag.y)
        if (!axis) return
        if (axis === "side") {
          drag.moving = true
          drag.axis = event.clientX < drag.x && goal.current === null && side.current?.begin("swipe") ? "side" : "nothing"
          drag.x = drag.lastX = event.clientX
          drag.lastAt = event.timeStamp
          el.setPointerCapture(event.pointerId)
          return
        }
        if (drag.touch) {
          // Up and down by finger is the browser's own scrolling.
          drag = null
          return
        }
        cancelAnimationFrame(frame.current)
        drag.moving = true
        drag.y = event.clientY
        drag.top = el.scrollTop
        el.style.scrollSnapType = "none"
        el.setPointerCapture(event.pointerId)
      }
      if (drag.axis === "nothing") return
      const ms = event.timeStamp - drag.lastAt
      if (drag.axis === "side") {
        if (ms > 0) {
          drag.velocity = 0.6 * ((drag.lastX - event.clientX) / ms) + 0.4 * drag.velocity
          drag.lastX = event.clientX
          drag.lastAt = event.timeStamp
        }
        side.current?.move(drag.x - event.clientX)
        return
      }
      if (ms > 0) {
        drag.velocity = 0.6 * ((drag.lastY - event.clientY) / ms) + 0.4 * drag.velocity
        drag.lastY = event.clientY
        drag.lastAt = event.timeStamp
      }
      // Never past the neighbours: one drag, one reel.
      const moved = Math.max(-height(), Math.min(height(), drag.y - event.clientY))
      el.scrollTop = drag.top + moved
    }
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return
      const { moving, axis, x, base, velocity, lastAt } = drag
      drag = null
      if (!moving) return
      dragged = true
      // Held still before letting go: no flick.
      const flick = event.timeStamp - lastAt > 80 || event.type === "pointercancel" ? 0 : velocity
      if (axis === "nothing") return
      if (axis === "side") {
        side.current?.end(event.type !== "pointercancel" && opensOnRelease(x - event.clientX, flick, Math.max(1, el.clientWidth)), flick)
        return
      }
      step(dragStep(el.scrollTop - base, flick, height()), flick, base)
    }
    // The whole reel is a link: letting go of a drag must not open it.
    const onClick = (event: MouseEvent) => {
      // A press from code is the swipe opening the listing.
      if (!dragged || !event.isTrusted) return
      dragged = false
      event.preventDefault()
      event.stopPropagation()
    }
    const onDragStart = (event: DragEvent) => event.preventDefault()

    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("keydown", onKey)
    el.addEventListener("pointerdown", onDown)
    el.addEventListener("pointermove", onMove)
    el.addEventListener("pointerup", onUp)
    el.addEventListener("pointercancel", onUp)
    el.addEventListener("click", onClick, true)
    el.addEventListener("dragstart", onDragStart)
    return () => {
      cancelAnimationFrame(frame.current)
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("keydown", onKey)
      el.removeEventListener("pointerdown", onDown)
      el.removeEventListener("pointermove", onMove)
      el.removeEventListener("pointerup", onUp)
      el.removeEventListener("pointercancel", onUp)
      el.removeEventListener("click", onClick, true)
      el.removeEventListener("dragstart", onDragStart)
    }
  }, [scroller, side, slideTo, stop])

  return { slideTo }
}
