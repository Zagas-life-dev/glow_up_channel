"use client"

/**
 * The row of story rings at the top of the home feed.
 *
 * Unseen stories wear the orange ring, seen ones a grey hairline, and a story
 * with something closing within 24 hours pulses until it is seen. Unseen
 * stories sort first so the next thing to watch is always on the left.
 */

import { useMemo } from "react"
import { useAuth } from "@/lib/auth-context"
import { openStoryViewer, useRingImpression, useStories } from "@/lib/stories/store"
import type { Story } from "@/lib/stories/api"
import { StoryIcon, storyDisc } from "@/components/stories/story-look"
import { cn } from "@/lib/utils"
import { useHorizontalScroll } from "@/hooks/use-horizontal-scroll"

export function useStoriesKey(): string | null {
  const { user, isAuthenticated, isLoading } = useAuth()
  if (isLoading) return null
  const id = isAuthenticated ? user?._id || user?.id : null
  return id ? `user:${id}` : "guest"
}

/** Featured (extreme promotions) always first; then unseen, keeping the server's order inside each half. */
export function orderStories(stories: Story[]): Story[] {
  const featured = stories.filter((s) => s.kind === "featured")
  const rest = stories.filter((s) => s.kind !== "featured")
  return [...featured, ...rest.filter((s) => !s.seen), ...rest.filter((s) => s.seen)]
}

function Ring({ story, onOpen, compact }: { story: Story; onOpen: () => void; compact: boolean }) {
  return (
    <li className={cn("shrink-0", compact ? "w-[54px]" : "w-[72px]")}>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "group flex w-full flex-col items-center rounded-up-md outline-none focus-visible:ring-2 focus-visible:ring-up-orange",
          compact ? "gap-0.5" : "gap-1.5",
        )}
        aria-label={`${story.title}${story.seen ? ", seen" : ""}${story.urgent && !story.seen ? ", closing within a day" : ""}`}
      >
        <span
          className={cn(
            compact ? "h-[40px] w-[40px] p-[2px]" : "h-[66px] w-[66px] p-[3px]",
            "relative grid place-items-center rounded-full transition-transform duration-200 group-active:scale-95",
            story.seen
              ? "bg-up-sep"
              : "story-ring bg-[conic-gradient(from_210deg,#FF6A00,#FF8A3D,#D6FF3F,#FF6A00)]",
            story.urgent && !story.seen && "motion-safe:animate-[story-pulse_1.8s_ease-in-out_infinite]",
          )}
        >
          <span className="grid h-full w-full place-items-center rounded-full bg-background p-[2px]">
            <span className={cn("grid h-full w-full place-items-center rounded-full", storyDisc(story), story.seen && "opacity-70")}>
              <StoryIcon story={story} className={compact ? "h-4 w-4" : "h-6 w-6"} />
            </span>
          </span>
          {story.urgent && !story.seen ? (
            // Compact rings have no room for a "Today" pill: a dot says the same.
            compact ? (
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-background bg-up-orange" />
            ) : (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full border-2 border-background bg-up-orange px-1.5 text-[9px] font-bold uppercase leading-[14px] tracking-wide text-white">
                Today
              </span>
            )
          ) : null}
        </span>
        <span
          className={cn(
            compact ? "line-clamp-1 text-[10px] leading-[12px]" : "line-clamp-2 text-[11px] leading-tight",
            "w-full text-center",
            story.seen ? "text-muted-foreground" : "font-semibold text-foreground",
          )}
        >
          {story.title}
        </span>
      </button>
    </li>
  )
}

/**
 * All the stories as one small ring, for when the bar above the feed has shrunk
 * (components/feed/feed-header.tsx). It shows the next story to watch.
 */
export function StoriesBubble({ shown, onOpen, className }: { shown: boolean; onOpen: () => void; className?: string }) {
  const { data } = useStories(useStoriesKey())
  const next = useMemo(() => {
    const stories = orderStories(data?.stories ?? [])
    return stories.find((s) => !s.seen) ?? stories[0]
  }, [data?.stories])
  if (!next) return null
  return (
    <div
      inert={!shown}
      className={cn("shrink-0", className)}
      // Grows as the bar shrinks (`--shrink` is set on the header).
      style={{ width: "calc(2.75rem * var(--shrink, 0))", opacity: "var(--shrink, 0)", transform: "scale(calc(0.5 + 0.5 * var(--shrink, 0)))" }}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label="Show stories"
        className="-ml-1 grid h-11 w-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-up-orange"
      >
        <span
          className={cn(
            "grid h-[34px] w-[34px] place-items-center rounded-full p-[2px]",
            next.seen ? "bg-up-sep" : "story-ring bg-[conic-gradient(from_210deg,#FF6A00,#FF8A3D,#D6FF3F,#FF6A00)]",
          )}
        >
          <span className="grid h-full w-full place-items-center rounded-full bg-background p-[2px]">
            <span className={cn("grid h-full w-full place-items-center rounded-full", storyDisc(next), next.seen && "opacity-70")}>
              <StoryIcon story={next} className="h-3.5 w-3.5" />
            </span>
          </span>
        </span>
      </button>
    </div>
  )
}

/**
 * `compact`: small rings and one-line labels, inside the For You top box, where
 * the first (often extreme) promotion still has to fit whole on a phone screen.
 */
export function StoriesRail({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { ref } = useHorizontalScroll<HTMLUListElement>()
  const key = useStoriesKey()
  const { data, loading } = useStories(key)
  const stories = useMemo(() => orderStories(data?.stories ?? []), [data?.stories])
  const ids = useMemo(() => stories.map((s) => s.id), [stories])
  useRingImpression(ids)

  if (loading && !data) {
    return (
      <div className={cn("flex overflow-hidden", compact ? "gap-2" : "-mx-4 gap-3 px-4 sm:mx-0 sm:px-0", className)} aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={cn("flex shrink-0 flex-col items-center", compact ? "w-[54px] gap-1" : "w-[72px] gap-1.5")}>
            <div className={cn("animate-pulse rounded-full bg-up-fill", compact ? "h-[40px] w-[40px]" : "h-[66px] w-[66px]")} />
            <div className={cn("animate-pulse rounded-full bg-up-hairline", compact ? "h-2 w-9" : "h-2.5 w-12")} />
          </div>
        ))}
      </div>
    )
  }
  if (stories.length === 0) return null

  return (
    <nav aria-label="Stories" className={className}>
      <ul
        ref={ref}
        className={cn(
          "flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          compact ? "gap-2" : "-mx-4 gap-3 px-4 pb-1 pt-0.5 sm:mx-0 sm:px-0",
        )}
      >
        {stories.map((story) => (
          <Ring key={story.id} story={story} compact={compact} onOpen={() => openStoryViewer(story.id, "rail")} />
        ))}
      </ul>
    </nav>
  )
}
