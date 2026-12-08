"use client"

import { useCallback, useEffect, useRef, useState, type RefObject } from "react"

/**
 * Makes a horizontal row usable with a mouse, not only a finger.
 *
 *   Touch   left alone: the browser's own swipe and snap are best.
 *   Wheel   a vertical wheel turn scrolls the row sideways while the pointer
 *           is over it. At either end the wheel is let go, so the page keeps
 *           scrolling and the row never traps the reader.
 *   Drag    click-and-drag with the mouse scrolls it. A drag past a few
 *           pixels swallows the click that ends it, so dragging across a card
 *           does not open it.
 *
 * Also reports whether there is more to either side, for arrow buttons.
 */
export function useHorizontalScroll<T extends HTMLElement>(): {
  ref: RefObject<T | null>
  canLeft: boolean
  canRight: boolean
  scrollByPage: (direction: -1 | 1) => void
} {
  const ref = useRef<T | null>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    setCanLeft(el.scrollLeft > 2)
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const onWheel = (event: WheelEvent) => {
      // A trackpad's own sideways swipe already works; only translate the
      // mostly-vertical turns of a mouse wheel.
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      const max = el.scrollWidth - el.clientWidth
      if (max <= 0) return
      const delta = event.deltaMode === 1 ? event.deltaY * 32 : event.deltaY
      const atStart = el.scrollLeft <= 0 && delta < 0
      const atEnd = el.scrollLeft >= max - 1 && delta > 0
      if (atStart || atEnd) return
      event.preventDefault()
      el.scrollBy({ left: delta, behavior: "auto" })
    }

    let dragging = false
    let moved = 0
    let startX = 0
    let startLeft = 0

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return
      dragging = true
      moved = 0
      startX = event.clientX
      startLeft = el.scrollLeft
    }
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return
      const dx = event.clientX - startX
      moved = Math.max(moved, Math.abs(dx))
      if (moved > 4) {
        // Snap fights a drag, so it is off while the mouse holds the row.
        el.style.scrollSnapType = "none"
        el.style.cursor = "grabbing"
        el.style.userSelect = "none"
        el.scrollLeft = startLeft - dx
      }
    }
    const endDrag = () => {
      if (!dragging) return
      dragging = false
      el.style.scrollSnapType = ""
      el.style.cursor = ""
      el.style.userSelect = ""
    }
    const onClickCapture = (event: MouseEvent) => {
      if (moved > 4) {
        event.preventDefault()
        event.stopPropagation()
        moved = 0
      }
    }
    // Links are draggable by default, which would start a native drag instead.
    const onDragStart = (event: DragEvent) => event.preventDefault()

    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", endDrag)
    window.addEventListener("pointercancel", endDrag)
    el.addEventListener("click", onClickCapture, true)
    el.addEventListener("dragstart", onDragStart)
    el.addEventListener("scroll", update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    update()

    return () => {
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", endDrag)
      window.removeEventListener("pointercancel", endDrag)
      el.removeEventListener("click", onClickCapture, true)
      el.removeEventListener("dragstart", onDragStart)
      el.removeEventListener("scroll", update)
      observer.disconnect()
    }
  }, [update])

  const scrollByPage = useCallback((direction: -1 | 1) => {
    const el = ref.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: "smooth" })
  }, [])

  return { ref, canLeft, canRight, scrollByPage }
}
