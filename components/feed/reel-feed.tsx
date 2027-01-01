"use client"

/**
 * The For You feed as full-screen reels: one listing at a time, and every swipe
 * lands on exactly one (scroll snap).
 *
 * It scrolls its own container, from the top of the screen to the Work with us bar.
 * The feed header lies over the top of it, and `--reel-cover` tells a reel how much
 * is covered (more with the stories open), so its flyer moves down. That way opening
 * and closing the stories never changes a reel's height and the feed never jumps.
 *
 * Always dark, whatever the theme (lib/reels-mode.ts).
 */

import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react"
import Link from "next/link"
import { ArrowRight, Handshake } from "lucide-react"
import type { FeedHeaderSize } from "@/components/feed/feed-header"
import { ReelPeek } from "@/components/feed/reel-peek"
import { useReelOpen } from "@/hooks/use-reel-open"
import { useReelSwipe } from "@/hooks/use-reel-swipe"
import { noteReelClick } from "@/lib/reel-taps"
import { useHoldReelsMode } from "@/lib/reels-mode"
import { trackReel } from "@/lib/traffic"

/** Start fetching the next page this many reels before the end. */
const LOAD_AHEAD = 5
/** `aside` is anything that is not a listing of the feed: it may be gone next time. */
export type Reel = { key: string; node: ReactNode; aside?: boolean }

/** The reel to come back to: the one on screen, then the next listing in case that one is an aside that is gone. */
export function placeOf(reels: Reel[], key: string | null): string[] {
  if (!key) return []
  const at = reels.findIndex((reel) => reel.key === key)
  const next = at < 0 ? undefined : reels.slice(at).find((reel) => !reel.aside)
  return next && next.key !== key ? [key, next.key] : [key]
}

/** Above the phone tab bar (app-bottom-nav: 3.5rem of tabs, its border and padding). */
const ABOVE_TABS = "calc(3.5rem + 1px + max(0.25rem, env(safe-area-inset-bottom)))"

export function ReelFrame({
  size,
  open,
  children,
}: {
  size: FeedHeaderSize
  open: boolean
  children: ReactNode
}) {
  useHoldReelsMode()
  return (
    <div
      className="stays-put dark fixed bottom-[--reel-bottom] right-0 top-0 z-30 flex flex-col bg-[#0B1233] text-foreground transition-[left] duration-300 ease-in-out lg:bottom-0"
      style={{
        left: "var(--app-content-left, 0px)",
        ["--reel-bottom" as string]: ABOVE_TABS,
        ["--reel-cover" as string]: `${size.bar + (open ? size.stories : 0)}px`,
      }}
    >
      <div className="relative min-h-0 flex-1">{children}</div>
      {/* Its own bar, not the floating pill: a pill would sit on the counts. */}
      <Link
        href="/work-with-us"
        aria-label="Work with us: list your opportunity, event, job or resource"
        className="flex h-11 w-full shrink-0 items-center gap-2.5 border-t border-[#0B1233]/25 bg-[#FF6A00] pl-2.5 pr-4 lg:pl-5 lg:pr-6 font-display text-[14px] font-bold text-[#0B1233] outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[#0B1233]"
      >
        <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0B1233] text-[#FF6A00]">
          <Handshake className="h-4 w-4" strokeWidth={2.25} />
        </span>
        Work with us
        <ArrowRight className="ml-auto h-4 w-4" strokeWidth={2.5} aria-hidden />
      </Link>
    </div>
  )
}

export function ReelFeed({
  reels,
  onScrollY,
  hasMore,
  loading,
  onLoadMore,
  startAt,
  currentKeyRef,
}: {
  reels: Reel[]
  onScrollY: (y: number) => void
  hasMore: boolean
  loading: boolean
  onLoadMore: () => void
  /** The reel to open on when coming back: the first of these that is there. */
  startAt?: string[]
  /** Kept up to date with the reel on screen, for the page to save on leave. */
  currentKeyRef: RefObject<string | null>
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const slides = useCallback(
    () => Array.from(scroller.current?.querySelectorAll<HTMLElement>("[data-reel]") ?? []).filter((el) => el.offsetHeight > 0),
    [],
  )
  const slideNow = useCallback(() => {
    const el = scroller.current
    return el ? (slides()[Math.round(el.scrollTop / Math.max(1, el.clientHeight))] ?? null) : null
  }, [slides])
  const { side, box, peek } = useReelOpen(slideNow)
  const { slideTo } = useReelSwipe(scroller, side)

  // Where people tap to open, and whether they double tap (lib/reel-taps.ts). After the
  // swipe's own listener, which stops the click that ends a drag.
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    el.addEventListener("click", noteReelClick)
    return () => el.removeEventListener("click", noteReelClick)
  }, [])
  const shown = reels.length > 0
  useEffect(() => {
    if (shown) trackReel("view")
  }, [shown])

  const maybeLoad = useCallback(() => {
    const el = scroller.current
    if (!el || !hasMore || loading) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight < el.clientHeight * LOAD_AHEAD) onLoadMore()
  }, [hasMore, loading, onLoadMore])

  useEffect(maybeLoad, [maybeLoad, reels.length])

  // The next pictures are fetched before their reel slides in; left lazy they would
  // appear on a blank reel. Two ahead keeps the data use small.
  const readyAhead = useCallback(() => {
    const el = scroller.current
    if (!el) return
    const at = Math.round(el.scrollTop / Math.max(1, el.clientHeight))
    for (const slide of slides().slice(at, at + 3))
      for (const img of slide.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) img.loading = "eager"
  }, [slides])

  useEffect(readyAhead, [readyAhead, reels.length])

  const onScroll = () => {
    const el = scroller.current
    if (!el) return
    onScrollY(el.scrollTop)
    const at = slideNow()
    const key = at?.dataset.reel ?? null
    topRef.current = at?.offsetTop ?? 0
    if (key !== currentKeyRef.current) {
      currentKeyRef.current = key
      readyAhead()
    }
    maybeLoad()
  }

  // Sponsored reels arrive after the feed and slot in above: stay on the same reel.
  const start = useRef(startAt)
  const topRef = useRef(0)
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el || start.current?.length || !currentKeyRef.current) return
    const now = slides().find((slide) => slide.dataset.reel === currentKeyRef.current)
    if (!now || now.offsetTop === topRef.current) return
    el.scrollTop += now.offsetTop - topRef.current
    topRef.current = now.offsetTop
  }, [reels, slides, currentKeyRef])

  // Back from a listing or another feed: straight to the reel the reader left.
  useEffect(() => {
    const keys = start.current
    if (!keys?.length) return
    // After the header has been measured, so a reel's height is final.
    const raf = requestAnimationFrame(() => {
      start.current = undefined
      const all = slides()
      const target = keys.map((key) => all.find((el) => el.dataset.reel === key)).find(Boolean)
      if (!target || !scroller.current) return
      topRef.current = target.offsetTop
      scroller.current.scrollTop = target.offsetTop
    })
    return () => cancelAnimationFrame(raf)
  }, [slides])

  return (
    <>
    <div
      ref={scroller}
      onScroll={onScroll}
      tabIndex={0}
      role="feed"
      aria-label="For You"
      aria-busy={loading}
      data-testid="reel-feed"
      className="absolute inset-0 touch-pan-y select-none snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none [overflow-anchor:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {reels.map(({ key, node }) => (
        // Cards that turn out to have nothing to say render nothing; those slides are dropped.
        <section
          key={key}
          data-reel={key}
          className="h-full w-full snap-start snap-always [content-visibility:auto] empty:hidden has-[>div:empty]:hidden"
        >
          {node}
        </section>
      ))}
      {hasMore ? (
        <section className="h-full w-full snap-start" aria-hidden>
          <ReelSkeleton />
        </section>
      ) : (
        <section className="mx-auto grid h-full w-full max-w-[460px] snap-start place-content-center gap-4 px-6 text-center">
          <p className="font-display text-xl font-bold text-foreground">You&apos;ve reached the end</p>
          <button
            type="button"
            onClick={() => slideTo(0)}
            className="mx-auto h-11 rounded-full bg-up-solid px-5 text-sm font-bold text-up-on-solid"
          >
            Back to the top
          </button>
        </section>
      )}
    </div>
    <ReelPeek box={box} peek={peek} />
    </>
  )
}

/** Anything that is not a listing (a question, the weekly goal), on a slide of its own, below the gift box. */
export const REEL_ASIDE =
  "mx-auto grid h-full w-full max-w-[640px] content-end gap-3 px-4 pb-6 md:content-center pt-[--reel-cover] [@media(max-height:700px)]:pl-14 transition-[padding] duration-300 motion-reduce:transition-none"

export function ReelSkeleton() {
  return (
    <div className="relative h-full overflow-hidden bg-[#0B1233]" role="status">
      <span className="sr-only">Loading your feed…</span>
      <div aria-hidden className="absolute inset-x-4 bottom-5 animate-pulse space-y-3">
        <div className="h-7 w-24 rounded-full bg-up-hairline" />
        <div className="h-6 w-3/4 rounded-full bg-up-hairline" />
        <div className="h-6 w-1/2 rounded-full bg-up-hairline" />
        <div className="h-11 w-40 rounded-full bg-up-hairline" />
      </div>
    </div>
  )
}
