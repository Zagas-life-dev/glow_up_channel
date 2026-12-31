"use client"

/**
 * Which listings close within a week, for the "Closing this week" shelf on Playlists.
 *
 * The list APIs answer soonest-closing first, so this reads from the top and stops at
 * the first page that ends past the week: a few small requests, not the whole site.
 * Kept for ten minutes. Null while it loads, and an empty set if it could not.
 */

import { useEffect, useState } from "react"
import { normalizeFeedListItem } from "@/lib/feed-content-type"
import { daysLeft, stillOpen, type Listing } from "@/lib/feed-shelves"

const FEEDS = ["opportunities", "jobs", "events"] as const
const WEEK = 7
const MAX_PAGES = 5
const FRESH_MS = 10 * 60 * 1000

let held: { at: number; ids: Set<string> } | null = null
let loading: Promise<Set<string>> | null = null

async function closingIn(feed: (typeof FEEDS)[number], into: Set<string>) {
  const now = Date.now()
  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL ?? ""}/api/${feed}?limit=50&page=${page}`)
    if (!response.ok) throw new Error(`Failed to load ${feed} (${response.status})`)
    const { data } = (await response.json()) as { data?: Record<string, unknown> & { pagination?: { hasMore?: boolean } } }
    const items = ((data?.[feed] as Record<string, unknown>[] | undefined) ?? []).map((row) => normalizeFeedListItem(feed, row) as unknown as Listing)
    let past = 0
    for (const item of items) {
      const left = daysLeft(item, now)
      if (left !== null && left > WEEK) past++
      else if (left !== null && stillOpen(item, now)) into.add(item._id)
    }
    // Mostly past the week: the rest of the list is later still.
    if (!data?.pagination?.hasMore || past > items.length / 2) return
  }
}

async function load(): Promise<Set<string>> {
  const ids = new Set<string>()
  const done = await Promise.allSettled(FEEDS.map((feed) => closingIn(feed, ids)))
  if (done.every((result) => result.status === "fulfilled")) held = { at: Date.now(), ids }
  return ids
}

export function useClosingSoon(): ReadonlySet<string> | null {
  const [ids, setIds] = useState<ReadonlySet<string> | null>(() => held?.ids ?? null)
  useEffect(() => {
    if (held && Date.now() - held.at < FRESH_MS) return
    let live = true
    loading ??= load().finally(() => (loading = null))
    void loading.then((next) => live && setIds(next))
    return () => {
      live = false
    }
  }, [])
  return ids
}
