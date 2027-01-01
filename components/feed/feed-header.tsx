"use client"

/**
 * The top of the home feed: stories, then the other feeds, then where you are.
 *
 *   ( ) ( ) ( ) (          stories
 *   ( Events  Opportunities  Jobs  Resources )
 *   For You
 *
 * The row lists only the feeds you are NOT on: going from For You to Events takes
 * Events out of it and puts For You in. The line under it names the current one.
 *
 * As the feed scrolls, the stories shrink with it into one small bubble at the left of
 * the row, and grow back as it returns to the top. Tapping the bubble brings the whole
 * bar back above it. The parent says how far (`FeedHeaderHandle.shrink`), because For
 * You scrolls its own container and the other feeds scroll the page. It is a CSS
 * variable, not state: it changes on every frame of a scroll.
 */

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode, type Ref } from "react"
import { StoriesBubble, StoriesRail } from "@/components/stories/stories-rail"
import { FEEDS, otherFeeds, type FeedId } from "@/lib/home-feeds"
import { cn } from "@/lib/utils"

const SHORT = "(max-height: 700px)"
function watchShort(changed: () => void) {
  const query = window.matchMedia(SHORT)
  query.addEventListener("change", changed)
  return () => query.removeEventListener("change", changed)
}

export type FeedHeaderSize = {
  /** The bar without the stories: what always covers the top of the page. */
  bar: number
  /** How much taller it is with the stories open. 0 when there are none. */
  stories: number
}

export type FeedHeaderHandle = {
  /** 0 is open, 1 is only the bubble. `ease` for a tap; a scroll is its own animation. */
  shrink: (amount: number, ease?: boolean) => void
}

/** Eased only while `data-ease` is on the header. */
const EASE = "group-data-[ease]/feedbar:transition-all group-data-[ease]/feedbar:duration-300 group-data-[ease]/feedbar:ease-out motion-reduce:!transition-none"

export function FeedHeader({
  handle,
  active,
  overReels = false,
  onChange,
  open,
  onOpen,
  onSize,
  aside,
  search,
}: {
  handle: Ref<FeedHeaderHandle>
  active: FeedId
  /** Lying over the dark full-screen feed rather than the page. */
  overReels?: boolean
  onChange: (id: FeedId) => void
  /** Whether any of the stories bar is showing. */
  open: boolean
  /** The bubble was tapped. */
  onOpen: () => void
  onSize: (size: FeedHeaderSize) => void
  /** Sits at the right of the "where you are" line. */
  aside?: ReactNode
  /** The open search bar: takes the whole line, so the feed's name and `aside` step aside. */
  search?: ReactNode
}) {
  const header = useRef<HTMLElement>(null)
  const stories = useRef<HTMLDivElement>(null)
  const storiesInner = useRef<HTMLDivElement>(null)

  const easing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useImperativeHandle(
    handle,
    () => ({
      shrink(amount, ease = false) {
        const el = header.current
        if (!el) return
        if (ease) {
          el.dataset.ease = ""
          clearTimeout(easing.current)
          easing.current = setTimeout(() => delete el.dataset.ease, 320)
        }
        el.style.setProperty("--shrink", String(amount))
      },
    }),
    [],
  )

  // On a short phone small rings leave the first listing, often a promotion, its room.
  const short = useSyncExternalStore(watchShort, () => window.matchMedia(SHORT).matches, () => false)

  // Measured, not hard-coded: the safe-area inset, text size and the stories
  // themselves (none for the holdout) all change it. The bar is worked out by
  // subtraction so the number holds still while the stories animate.
  useLayoutEffect(() => {
    const measure = () => {
      if (!header.current || !stories.current || !storiesInner.current) return
      const full = storiesInner.current.offsetHeight
      header.current.style.setProperty("--stories-h", `${full}px`)
      onSize({
        // Fractions of a pixel, or rounding each half would make the sum wobble mid-scroll.
        bar: Math.round(header.current.getBoundingClientRect().height - stories.current.getBoundingClientRect().height),
        stories: full,
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (header.current) observer.observe(header.current)
    if (storiesInner.current) observer.observe(storiesInner.current)
    return () => observer.disconnect()
  }, [onSize])

  // The seasonal ornament hanging in this corner gets out of the way of the small bar
  // (components/seasonal/seasonal-decor.tsx).
  useEffect(() => {
    document.documentElement.dataset.feedBar = open ? "open" : "small"
    return () => {
      delete document.documentElement.dataset.feedBar
    }
  }, [open])

  return (
    <header
      ref={header}
      className={cn(
        "stays-put group/feedbar fixed right-0 top-0 z-40 pt-[env(safe-area-inset-top,0px)] transition-[left] duration-300 ease-in-out",
        overReels
          ? "dark bg-[linear-gradient(to_bottom,rgba(11,18,51,0.96),rgba(11,18,51,0.88)_70%,rgba(11,18,51,0.55))] text-foreground"
          : "border-b border-border bg-up-bar backdrop-blur-xl",
      )}
      style={{ left: "var(--app-content-left, 0px)" }}
    >
      <div className="px-4 sm:px-6 lg:px-8">
        <div
          ref={stories}
          inert={!open}
          className={cn("overflow-hidden", EASE)}
          // Not measured yet (the first HTML): no --stories-h, so the height is auto.
          style={{ height: "calc(var(--stories-h) * (1 - var(--shrink, 0)))", opacity: "calc(1 - var(--shrink, 0))" }}
        >
          <div ref={storiesInner} className={cn("origin-top-left", EASE)} style={{ transform: "scale(calc(1 - 0.55 * var(--shrink, 0)))" }}>
            <StoriesRail compact={short} className="pb-2 pt-3" />
          </div>
        </div>

        <div className="flex h-[52px] items-center">
          <StoriesBubble shown={!open} onOpen={onOpen} className={EASE} />
          <nav
            aria-label="Feeds"
            // Fills the line, less the bubble. The names share the room evenly and grow with it.
            className="flex h-10 min-w-0 flex-1 items-stretch overflow-x-auto rounded-full bg-up-navy px-2 [container-type:inline-size] [scrollbar-width:none] sm:h-11 sm:px-3 [.dark_&]:bg-white/10 [&::-webkit-scrollbar]:hidden"
          >
            {otherFeeds(active).map((feed) => (
              <button
                key={feed.id}
                type="button"
                onClick={() => onChange(feed.id)}
                className="flex-auto whitespace-nowrap rounded-full px-[3px] text-center text-[length:clamp(12px,4.7cqw,18px)] font-bold text-[#FBFAF7] outline-none transition-colors hover:text-up-orange focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-up-orange active:text-up-orange"
              >
                {feed.label}
              </button>
            ))}
          </nav>
        </div>

        <div className={cn("flex items-center justify-between gap-3 transition-[height] duration-200 motion-reduce:transition-none", search ? "h-14" : "h-11")}>
          <h1
            className={cn("flex items-center gap-2 font-display text-[15px] font-bold text-foreground", search && "sr-only")}
            aria-live="polite"
          >
            <span aria-hidden className="h-4 w-1 rounded-full bg-up-orange" />
            {FEEDS.find((feed) => feed.id === active)?.label}
          </h1>
          {search ?? aside}
        </div>
      </div>
    </header>
  )
}
