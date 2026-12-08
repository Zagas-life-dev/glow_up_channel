"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react"
import { useHorizontalScroll } from "@/hooks/use-horizontal-scroll"
import { fetchHomeListPage, type HomeListItem, type HomeListType } from "@/lib/fetch-home-list-page"
import { listingSimilarity, similarityTags } from "@/lib/search/fuzzy"
import { UP_KIND, toUpKind } from "@/components/up/kind"
import { cn } from "@/lib/utils"

const PLURAL: Record<string, HomeListType> = {
  job: "jobs",
  event: "events",
  opportunity: "opportunities",
  resource: "resources",
}

/**
 * "More like this" under a search that found one specific listing.
 *
 * When the top result is clearly the thing that was typed (the search page
 * decides that from its relevance score), this fetches listings of the same
 * kind that share its industry, skill or format tags, ranks them by how alike
 * they are (shared tags first, then shared title words) and shows the six
 * closest as a swipeable row.
 */
export function SimilarListings({
  anchor,
  exclude,
  className,
}: {
  anchor: HomeListItem
  /** Ids already on screen, so the row only adds new things. */
  exclude: string[]
  className?: string
}) {
  const [items, setItems] = useState<HomeListItem[] | null>(null)
  // Swipe on touch; wheel, drag and arrows with a mouse.
  const { ref: rowRef, canLeft, canRight, scrollByPage } = useHorizontalScroll<HTMLDivElement>()
  const anchorId = String(anchor._id)
  const type = PLURAL[String(anchor.type)] ?? "opportunities"

  useEffect(() => {
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL
    const tags = similarityTags(anchor)
    if (!backendUrl || tags.length === 0) {
      setItems([])
      return
    }
    let alive = true
    setItems(null)
    fetchHomeListPage({
      type,
      cursorLastId: null,
      backendUrl,
      query: { filters: { tags: tags.join(",") } },
    }).then((page) => {
      if (!alive) return
      const skip = new Set([anchorId, ...exclude])
      const ranked = page.items
        .filter((item) => !skip.has(String(item._id)))
        .map((item) => ({ item, score: listingSimilarity(anchor, item) }))
        .filter((entry) => entry.score > 0.12)
        .sort((a, b) => b.score - a.score)
        .slice(0, 6)
        .map((entry) => entry.item)
      setItems(ranked)
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch only when the anchor changes
  }, [anchorId, type])

  if (items !== null && items.length === 0) return null

  return (
    <section className={cn("rounded-up-xl border border-border bg-card p-4", className)} aria-label="Similar listings">
      <h2 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
        <Sparkles className="h-4 w-4 text-up-orange" aria-hidden />
        <span className="min-w-0 truncate">More like &ldquo;{String(anchor.title ?? "this")}&rdquo;</span>
      </h2>
      <div className="group/row relative mt-3">
      {canLeft ? (
        <button
          type="button"
          onClick={() => scrollByPage(-1)}
          aria-label="Scroll left"
          className="absolute left-0 top-1/2 z-10 hidden h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-border bg-card text-foreground shadow-md transition-opacity hover:bg-up-fill [@media(hover:hover)]:grid"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
      {canRight ? (
        <button
          type="button"
          onClick={() => scrollByPage(1)}
          aria-label="Scroll right"
          className="absolute right-0 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 translate-x-1/2 place-items-center rounded-full border border-border bg-card text-foreground shadow-md transition-opacity hover:bg-up-fill [@media(hover:hover)]:grid"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
      <div
        ref={rowRef}
        className="scrollbar-hide -mx-1 flex snap-x gap-2.5 overflow-x-auto overscroll-x-contain px-1 pb-1 [@media(hover:hover)]:cursor-grab"
      >
        {items === null
          ? [0, 1, 2].map((i) => (
              <div key={i} className="h-[92px] w-[220px] shrink-0 animate-pulse rounded-up-lg bg-up-fill" />
            ))
          : items.map((item) => {
              const kind = UP_KIND[toUpKind(String(item.type))]
              const org = String(item.company ?? item.organizer ?? item.organization ?? item.provider ?? "")
              return (
                <Link
                  key={String(item._id)}
                  href={`/${PLURAL[String(item.type)] ?? type}/${item._id}?src=similar`}
                  className="flex h-[92px] w-[220px] shrink-0 snap-start flex-col justify-between rounded-up-lg border border-border bg-background p-3 transition-colors hover:border-up-border-hover"
                >
                  <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">
                    {String(item.title ?? "")}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase", kind.chip)}>
                      {String(item.type)}
                    </span>
                    <span className="min-w-0 truncate">{org}</span>
                  </span>
                </Link>
              )
            })}
      </div>
      </div>
    </section>
  )
}
