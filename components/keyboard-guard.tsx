"use client"

/**
 * Phone keyboards, for the whole app. Renders nothing.
 *
 * The keyboard lies over the page; it does not make it shorter. Three things follow:
 *
 *   Room      a field low in a sheet would end up under the keyboard. When it is tapped,
 *             the sheet's scroll area gets the keyboard's height as extra room and moves
 *             just enough to show it. A sheet short enough to fit sits on the keyboard.
 *   Scrolling puts the keyboard away.
 *   Bars      iPhones slide everything fixed up the screen to show a field, and the
 *             installed app can leave it there after the keyboard has gone: the tab bar
 *             then floats exactly a keyboard's height up. The distance is
 *             `visualViewport.offsetTop`; `--kb-shift` hands it to globals.css, which puts
 *             the bars and sheets back.
 *
 * Dashboards keep the browser's own behaviour.
 */

import { useEffect } from "react"
import { isTouchScreen } from "@/lib/dom/touch-focus"

const SHEET = '[role="dialog"], [role="alertdialog"]'
const NO_KEYBOARD = new Set(["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"])
/** A finger moves this far before it counts as a scroll and not a tap. */
const SCROLL_SLOP = 12
const GAP = 16

function typingIn(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null
  if (target instanceof HTMLInputElement) return NO_KEYBOARD.has(target.type) ? null : target
  return target instanceof HTMLTextAreaElement || target.isContentEditable ? target : null
}

function scrollAreaOf(field: HTMLElement, sheet: HTMLElement): HTMLElement {
  for (let el = field.parentElement; el && el !== sheet; el = el.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el
  }
  return sheet
}

const onDashboard = () => window.location.pathname.startsWith("/dashboard")

export default function KeyboardGuard() {
  useEffect(() => {
    const view = window.visualViewport
    if (!view || !isTouchScreen()) return
    const root = document.documentElement

    /** The last keyboard seen; a guess until there has been one. */
    let keyboard = Math.round(window.innerHeight * 0.42)
    let undoRoom: (() => void) | null = null
    let startY: number | null = null
    let frame = 0
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const later = (run: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id)
        run()
      }, ms)
      timers.add(id)
    }

    const placeBars = () => {
      frame = 0
      // Zoomed in by hand, the offset is where the reader is looking.
      const shift = !onDashboard() && Math.abs(view.scale - 1) < 0.01 ? Math.round(view.offsetTop) : 0
      if (shift > 0) {
        root.style.setProperty("--kb-shift", `${shift}px`)
        root.dataset.kbShift = ""
      } else if (root.dataset.kbShift !== undefined) {
        delete root.dataset.kbShift
        root.style.removeProperty("--kb-shift")
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(placeBars)
    }

    const makeRoom = (field: HTMLElement) => {
      const sheet = field.closest<HTMLElement>(SHEET)
      // From `sm` up dialogs are centred, and the browser handles those well.
      if (!sheet || window.innerWidth >= 640) return
      undoRoom?.()
      const area = scrollAreaOf(field, sheet)
      const before = { padding: area.style.paddingBottom, margin: sheet.style.marginBottom }
      undoRoom = () => {
        area.style.paddingBottom = before.padding
        sheet.style.marginBottom = before.margin
        undoRoom = null
      }
      const top = window.innerHeight - keyboard
      if (sheet.offsetHeight <= top - GAP * 3) {
        sheet.style.marginBottom = `${keyboard}px`
        return
      }
      const areaBox = area.getBoundingClientRect()
      const covered = areaBox.bottom - top
      if (covered <= 0) return
      const own = parseFloat(getComputedStyle(area).paddingBottom) || 0
      area.style.paddingBottom = `${own + covered}px`
      const box = field.getBoundingClientRect()
      const hidden = box.bottom + GAP - top
      if (hidden > 0) area.scrollTop += Math.min(hidden, Math.max(0, box.top - areaBox.top - GAP))
    }

    const onFocusIn = (event: FocusEvent) => {
      const field = typingIn(event.target)
      if (field && !onDashboard()) makeRoom(field)
    }

    const onFocusOut = () => {
      later(() => {
        if (!typingIn(document.activeElement)) undoRoom?.()
      }, 60)
      // The offset can settle, or stick, well after the keyboard has slid away.
      for (const ms of [120, 350, 700, 1200]) {
        later(() => {
          if (typingIn(document.activeElement)) return
          // A scroll to where the page already is makes Safari work it out again.
          if (view.offsetTop > 0) window.scrollTo(window.scrollX, window.scrollY)
          schedule()
        }, ms)
      }
    }

    const onResize = () => {
      const field = typingIn(document.activeElement)
      const height = Math.round(window.innerHeight - view.height)
      // Over 120px is a keyboard, not a browser bar.
      if (field && height > 120 && Math.abs(view.scale - 1) < 0.01 && Math.abs(height - keyboard) > 4) {
        keyboard = height
        if (!onDashboard()) makeRoom(field)
      }
      schedule()
    }

    const onTouchStart = (event: TouchEvent) => {
      const field = typingIn(document.activeElement)
      // A finger on the field itself is moving the cursor or scrolling its text.
      const elsewhere = field && event.target instanceof Node && !field.contains(event.target)
      startY = elsewhere && event.touches.length === 1 && !onDashboard() ? event.touches[0].clientY : null
    }
    const onTouchMove = (event: TouchEvent) => {
      if (startY === null || Math.abs(event.touches[0].clientY - startY) < SCROLL_SLOP) return
      startY = null
      typingIn(document.activeElement)?.blur()
    }

    document.addEventListener("focusin", onFocusIn)
    document.addEventListener("focusout", onFocusOut)
    document.addEventListener("touchstart", onTouchStart, { passive: true })
    document.addEventListener("touchmove", onTouchMove, { passive: true })
    document.addEventListener("visibilitychange", schedule)
    view.addEventListener("resize", onResize)
    view.addEventListener("scroll", schedule)
    schedule()
    return () => {
      document.removeEventListener("focusin", onFocusIn)
      document.removeEventListener("focusout", onFocusOut)
      document.removeEventListener("touchstart", onTouchStart)
      document.removeEventListener("touchmove", onTouchMove)
      document.removeEventListener("visibilitychange", schedule)
      view.removeEventListener("resize", onResize)
      view.removeEventListener("scroll", schedule)
      timers.forEach(clearTimeout)
      cancelAnimationFrame(frame)
      undoRoom?.()
      delete root.dataset.kbShift
      root.style.removeProperty("--kb-shift")
    }
  }, [])

  return null
}
