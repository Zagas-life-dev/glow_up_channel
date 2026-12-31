"use client"

/**
 * The listings behind some list items. A list keeps only a title and a name, so the
 * picture, closing date and counts come from the feeds, loaded whole and held (the same
 * lists the shelves use). Null while they load; a feed that fails is left out.
 */

import { useEffect, useState } from "react"
import { loadFeedPool } from "@/hooks/use-feed-pool"
import type { CategoryFeed } from "@/lib/categories"
import type { Listing } from "@/lib/feed-shelves"

const FEED: Record<string, CategoryFeed> = { opportunity: "opportunities", job: "jobs", event: "events", resource: "resources" }

export function useListingsFor(items: { contentType: string }[] | null): ReadonlyMap<string, Listing> | null {
  // Only the feeds these items are in.
  const need = items === null ? null : [...new Set(items.map((item) => FEED[item.contentType]).filter(Boolean))].sort().join(",")
  const [state, setState] = useState<{ need: string; found: Map<string, Listing> } | null>(null)
  useEffect(() => {
    if (need === null) return
    let live = true
    const feeds = need ? (need.split(",") as CategoryFeed[]) : []
    void Promise.allSettled(feeds.map((feed) => loadFeedPool(feed, null))).then((done) => {
      if (!live) return
      const found = new Map<string, Listing>()
      for (const result of done) if (result.status === "fulfilled") for (const item of result.value) found.set(item._id, item)
      setState({ need, found })
    })
    return () => {
      live = false
    }
  }, [need])
  return state && state.need === need ? state.found : null
}
