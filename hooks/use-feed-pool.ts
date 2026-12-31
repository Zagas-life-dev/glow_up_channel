"use client"

/**
 * Every live listing of one feed, loaded once and kept for ten minutes.
 *
 * The shelves need the whole list, not a page of it: "Most seen now", the counts, and
 * mixing two categories are only true over everything. It is small (all jobs together
 * weigh about as much as two photos), and after it nothing on the feed waits again.
 */

import { useCallback, useEffect, useState } from "react"
import type { CategoryFeed } from "@/lib/categories"
import { normalizeFeedListItem } from "@/lib/feed-content-type"
import { stillOpen, type Listing } from "@/lib/feed-shelves"

const PAGE = 50
/** Pages asked for at once. */
const TOGETHER = 5
/** 1,500 listings: far past any feed today, and a stop if paging ever loops. */
const MAX_PAGES = 30
const FRESH_MS = 10 * 60 * 1000

type Entry = { at: number; items: Listing[] }
const pools = new Map<string, Entry>()
const loading = new Map<string, Promise<Listing[]>>()

const keyOf = (feed: CategoryFeed, country: string | null) => `${feed}|${country ?? ""}`

async function fetchPage(feed: CategoryFeed, country: string | null, page: number) {
  const params = new URLSearchParams({ limit: String(PAGE), page: String(page) })
  if (country) params.set("viewingCountry", country)
  const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL ?? ""}/api/${feed}?${params}`)
  if (!response.ok) throw new Error(`Failed to load ${feed} (${response.status})`)
  const body = (await response.json()) as { data?: Record<string, unknown> & { pagination?: { hasMore?: boolean } } }
  const rows = (body.data?.[feed] as Record<string, unknown>[] | undefined) ?? []
  return { rows, hasMore: rows.length > 0 && Boolean(body.data?.pagination?.hasMore) }
}

async function load(feed: CategoryFeed, country: string | null): Promise<Listing[]> {
  const byId = new Map<string, Listing>()
  const add = (rows: Record<string, unknown>[]) => {
    for (const row of rows) {
      const item = normalizeFeedListItem(feed, row) as unknown as Listing
      if (item._id && !byId.has(item._id)) byId.set(item._id, item)
    }
  }
  for (let page = 1, more = true; more && page <= MAX_PAGES; page += TOGETHER) {
    const pages = await Promise.all(Array.from({ length: TOGETHER }, (_, i) => fetchPage(feed, country, page + i)))
    for (const next of pages) add(next.rows)
    more = pages[pages.length - 1].hasMore
  }
  const now = Date.now()
  return [...byId.values()].filter((item) => stillOpen(item, now))
}

/** Every live listing of one feed: held for ten minutes, and never loaded twice at once. */
export function loadFeedPool(feed: CategoryFeed, country: string | null): Promise<Listing[]> {
  const key = keyOf(feed, country)
  const held = pools.get(key)
  if (held && Date.now() - held.at < FRESH_MS) return Promise.resolve(held.items)
  let job = loading.get(key)
  if (!job) {
    job = load(feed, country)
      .then((items) => {
        pools.set(key, { at: Date.now(), items })
        return items
      })
      .finally(() => loading.delete(key))
    loading.set(key, job)
  }
  return job
}

export function useFeedPool(feed: CategoryFeed, country: string | null) {
  const key = keyOf(feed, country)
  // `items` belong to `key`: switching feeds must never show the last one's for a frame.
  const [state, setState] = useState<{ key: string; items: Listing[] | null; failed: boolean }>(() => ({
    key,
    items: pools.get(key)?.items ?? null,
    failed: false,
  }))
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const held = pools.get(key)
    if (held && Date.now() - held.at < FRESH_MS) return
    let live = true
    loadFeedPool(feed, country)
      .then((items) => {
        // Refreshing behind a list already on screen: use it next time, so nothing jumps.
        if (live && !held) setState({ key, items, failed: false })
      })
      .catch(() => {
        if (live && !held) setState({ key, items: null, failed: true })
      })
    return () => {
      live = false
    }
  }, [key, feed, country, attempt])

  const retry = useCallback(() => {
    setState((was) => ({ ...was, failed: false }))
    setAttempt((n) => n + 1)
  }, [])
  const current = state.key === key ? state : { items: pools.get(key)?.items ?? null, failed: false }
  return { items: current.items, failed: current.failed, retry }
}
