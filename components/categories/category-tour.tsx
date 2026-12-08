"use client"

import { useCallback, useEffect, useLayoutEffect, useState } from "react"
import { createPortal } from "react-dom"
import { LayoutGrid, Search, Sparkles } from "lucide-react"
import { useInterruption } from "@/lib/interruptions"
import { cn } from "@/lib/utils"

/**
 * First-visit tutorial for browse categories.
 *
 * A small card points at the Categories button the first time someone lands
 * on a feed that has one (home, the four hubs, search), whether signed in or
 * not. "Show me" opens the picker; "Got it" or Esc closes it. Either way it
 * never comes back on this device.
 *
 * It takes the visit's single pop-up slot (lib/interruptions) like every other
 * prompt that opens by itself, so it never stacks on the gift, install or
 * location prompts — if one of those already holds the visit, the tour waits
 * for the next one.
 */

const SEEN_KEY = "up-tour-categories-v1"
const SHOW_DELAY_MS = 1200

function hasSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === "1"
  } catch {
    return true
  }
}

function markSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, "1")
  } catch {
    // Blocked storage: it shows again next visit, which is harmless.
  }
}

type Anchor = { top: number; left: number; width: number; height: number }

function findAnchor(): Anchor | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-tour="category-button"]'))
  for (const node of nodes) {
    const rect = node.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight) {
      return { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
    }
  }
  return null
}

export function CategoryTour({
  enabled = true,
  onShowMe,
}: {
  /** False while the page is not ready (auth loading, landing page). */
  enabled?: boolean
  /** Opens the category picker. */
  onShowMe: () => void
}) {
  const [wants, setWants] = useState(false)
  const granted = useInterruption("category-tour", wants)
  const [anchor, setAnchor] = useState<Anchor | null>(null)

  useEffect(() => {
    if (!enabled || hasSeen()) return
    const timer = setTimeout(() => setWants(true), SHOW_DELAY_MS)
    return () => clearTimeout(timer)
  }, [enabled])

  const measure = useCallback(() => {
    const next = findAnchor()
    setAnchor((prev) =>
      prev && next && prev.top === next.top && prev.left === next.left && prev.width === next.width ? prev : next,
    )
  }, [])

  useLayoutEffect(() => {
    if (!granted) return
    measure()
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, { passive: true })
    // The page keeps settling after the card opens (stories load, the sidebar
    // animates its width), which moves the button without a resize or scroll.
    const settle = window.setInterval(measure, 250)
    return () => {
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure)
      window.clearInterval(settle)
    }
  }, [granted, measure])

  const close = useCallback(() => {
    markSeen()
    setWants(false)
  }, [])

  useEffect(() => {
    if (!granted) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [granted, close])

  if (!granted || typeof document === "undefined") return null

  // Below the button when it is in the top half, above it otherwise; centred
  // at the bottom when the button is off screen.
  const CARD_WIDTH = 320
  const viewportWidth = window.innerWidth
  let style: React.CSSProperties
  let arrowLeft: number | null = null
  let below = true
  if (anchor) {
    below = anchor.top < window.innerHeight / 2
    const left = Math.min(Math.max(12, anchor.left + anchor.width / 2 - CARD_WIDTH / 2), viewportWidth - CARD_WIDTH - 12)
    arrowLeft = anchor.left + anchor.width / 2 - left
    style = below
      ? { top: anchor.top + anchor.height + 12, left, width: CARD_WIDTH }
      : { bottom: window.innerHeight - anchor.top + 12, left, width: CARD_WIDTH }
  } else {
    style = { bottom: 96, left: Math.max(12, viewportWidth / 2 - CARD_WIDTH / 2), width: Math.min(CARD_WIDTH, viewportWidth - 24) }
  }

  return createPortal(
    <>
      {/* Dim the page and ring the button so the eye lands on it. */}
      <div className="fixed inset-0 z-[90] bg-black/35 animate-in fade-in" onClick={close} aria-hidden />
      {anchor ? (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[91] rounded-full ring-4 ring-up-orange ring-offset-2 ring-offset-transparent animate-pulse"
          style={{ top: anchor.top - 4, left: anchor.left - 4, width: anchor.width + 8, height: anchor.height + 8 }}
        />
      ) : null}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-tour-title"
        className="fixed z-[92] rounded-up-xl border border-border bg-card p-4 text-left shadow-2xl animate-in fade-in zoom-in-95"
        style={style}
      >
        {arrowLeft !== null ? (
          <span
            aria-hidden
            className={cn(
              "absolute h-3 w-3 rotate-45 border-border bg-card",
              below ? "-top-1.5 border-l border-t" : "-bottom-1.5 border-b border-r",
            )}
            style={{ left: Math.min(Math.max(16, arrowLeft - 6), CARD_WIDTH - 28) }}
          />
        ) : null}
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-up-orange-ink">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          New
        </p>
        <h2 id="category-tour-title" className="mt-1 font-display text-lg font-bold leading-tight text-foreground">
          Browse by category
        </h2>
        <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
          <li className="flex gap-2">
            <LayoutGrid className="mt-0.5 h-4 w-4 shrink-0 text-up-orange" aria-hidden />
            Tap <span className="font-semibold text-foreground">Categories</span> to see only Tech, Career development,
            Entrepreneurship and more.
          </li>
          <li className="flex gap-2">
            <Search className="mt-0.5 h-4 w-4 shrink-0 text-up-orange" aria-hidden />
            Type to find one fast. Typos are fine.
          </li>
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">Works on Jobs, Events, Opportunities and Resources.</p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => {
              close()
              onShowMe()
            }}
            className="h-10 flex-1 rounded-full bg-up-solid px-4 text-sm font-semibold text-up-on-solid"
          >
            Show me
          </button>
          <button
            type="button"
            onClick={close}
            className="h-10 rounded-full border border-border px-4 text-sm font-semibold text-foreground hover:bg-up-fill"
          >
            Got it
          </button>
        </div>
      </div>
    </>,
    document.body,
  )
}
