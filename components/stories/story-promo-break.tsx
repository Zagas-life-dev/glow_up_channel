"use client"

/**
 * An extreme promotion popping up between story slides: full screen, the whole
 * uploaded photo (never the feed's crop), its own 7-second bar. Tap, the bar
 * running out or the close button carries on with the story underneath.
 *
 * Shown by the viewer after every 3–5 listing slides (`nextPromoGap`), rotating
 * through the featured story's items.
 */

import { useEffect, useRef } from "react"
import { ExternalLink, Flame, X } from "lucide-react"
import type { StoryItem } from "@/lib/stories/api"
import { queueStoryEvent } from "@/lib/stories/store"
import { queueListingImpression, SEEN_DWELL_MS } from "@/lib/listing-impressions"

const BREAK_MS = 7000
const KIND_LABEL = { opportunity: "Opportunity", job: "Job", event: "Event" } as const

/** Slides between two promo pop-ups: 3, 4 or 5. */
export function nextPromoGap(random: () => number = Math.random): number {
  return 3 + Math.floor(random() * 3)
}

export function StoryPromoBreak({
  item,
  session,
  paused,
  onDone,
  onApply,
  onDetails,
}: {
  item: StoryItem
  session: string
  paused: boolean
  onDone: () => void
  onApply: (item: StoryItem) => void
  onDetails: (item: StoryItem) => void
}) {
  const shownAt = useRef(0)
  // Seen like any slide: counts toward the listing's "seen" after the feed's dwell,
  // and its dwell is logged under the featured story when it closes.
  useEffect(() => {
    shownAt.current = Date.now()
    const seen = setTimeout(() => queueListingImpression({ type: item.type, id: item.id }), SEEN_DWELL_MS)
    return () => {
      clearTimeout(seen)
      const dwellMs = Date.now() - shownAt.current
      if (dwellMs < 100) return
      queueStoryEvent({ type: "frame_view", storyId: "featured", kind: "featured", listingId: item.id, frame: 0, dwellMs, session, media: "flyer", look: "break" })
    }
  }, [item.id, item.type, session])

  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  return (
    <div
      role="dialog"
      aria-label={`Featured: ${item.title}`}
      className="absolute inset-0 z-[60] flex flex-col overflow-hidden bg-up-navy text-white motion-safe:animate-[story-in_220ms_ease-out] sm:rounded-[28px]"
      onClick={(e) => {
        stop(e)
        onDone()
      }}
      onPointerDown={stop}
      onPointerUp={stop}
    >
      {item.image ? (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-[30px] scale-110 bg-cover bg-center [filter:blur(26px)_saturate(1.3)_brightness(.5)]"
            style={{ backgroundImage: `url("${item.image.replace(/"/g, "%22")}")` }}
          />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/30" />
        </>
      ) : null}

      <div className="relative z-10 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="h-[3px] overflow-hidden rounded-full bg-white/25">
          <div
            key={item.id}
            className="h-full w-full origin-left bg-up-orange"
            style={{ animation: `story-fill ${BREAK_MS}ms linear forwards`, animationPlayState: paused ? "paused" : "running" }}
            onAnimationEnd={onDone}
          />
        </div>
        <div className="mt-3 flex items-center gap-2 px-1">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-up-orange text-up-navy ring-2 ring-white/20">
            <Flame className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight">Featured</p>
            <p className="truncate text-xs leading-tight text-white/70">Promoted on UP</p>
          </div>
          <button
            type="button"
            aria-label="Close and carry on"
            onClick={(e) => {
              stop(e)
              onDone()
            }}
            className="grid h-10 w-10 place-items-center rounded-full bg-black/30 text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* The whole photo, uncropped. */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-4 py-3">
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full rounded-2xl object-contain shadow-[0_20px_50px_rgba(0,0,0,.45)]"
          />
        ) : null}
      </div>

      <div className="relative z-10 px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-up-orange">
          {KIND_LABEL[item.type]}
          {item.place ? ` · ${item.place}` : ""}
        </p>
        {item.org ? <p className="mt-1 truncate text-sm font-semibold text-white/75">{item.org}</p> : null}
        <p className="mt-0.5 line-clamp-2 font-display text-2xl font-extrabold leading-tight">{item.title}</p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={(e) => {
              stop(e)
              onApply(item)
            }}
            className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-up-orange text-[15px] font-bold text-white active:scale-[0.98]"
          >
            Apply <ExternalLink className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              stop(e)
              onDetails(item)
            }}
            className="h-12 flex-1 rounded-full bg-white/15 text-[15px] font-semibold active:scale-[0.98]"
          >
            See details
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] text-white/55">Tap anywhere to carry on</p>
      </div>
    </div>
  )
}
