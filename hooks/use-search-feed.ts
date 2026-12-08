"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  createInitialSearchCursors,
  createInitialSearchHasMore,
  fetchSearchAllCategoriesPage,
  fetchSearchCategoryPage,
  hasActiveFilters,
  parseSearchFilters,
  searchFiltersKey,
  searchTabToListType,
  type SearchCursors,
  type SearchFilters,
  type SearchHasMoreByType,
  type SearchTab,
} from "@/lib/search-list-fetch"
import type { HomeListItem, HomeListType } from "@/lib/fetch-home-list-page"
import { trackSearch } from "@/lib/tracking"
import { rankByRelevance, understandQuery, type UnderstoodQuery } from "@/lib/search/fuzzy"
import { loadCategoryData } from "@/hooks/use-category-data"

type SearchFeedItem = HomeListItem & { _id: string }

export function useSearchFeed(
  searchQuery: string,
  activeTab: SearchTab,
  filters?: SearchFilters,
) {
  const [items, setItems] = useState<SearchFeedItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const singleLastIdRef = useRef<string | null>(null)
  const allCursorsRef = useRef<SearchCursors>(createInitialSearchCursors())
  const allHasMoreRef = useRef<SearchHasMoreByType>(createInitialSearchHasMore())
  const requestIdRef = useRef(0)

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? ""

  // Round-tripped through the query string so the value below changes when the
  // filters change and not merely when the caller re-renders — the panel hands
  // back a fresh object on every interaction, including ones that set nothing.
  const filtersKey = searchFiltersKey(filters)
  const activeFilters = useMemo(() => parseSearchFilters(filtersKey), [filtersKey])
  const filtersNarrow = hasActiveFilters(activeFilters)

  // Typos fixed and similar words added (lib/search/fuzzy). Recomputed when the
  // live vocabulary lands, so the first search of a visit is corrected too.
  const [vocabReady, setVocabReady] = useState(0)
  useEffect(() => {
    void loadCategoryData().then((data) => {
      if (data) setVocabReady((n) => n + 1)
    })
  }, [])
  const understood: UnderstoodQuery | null = useMemo(
    () => (searchQuery.trim() ? understandQuery(searchQuery) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- vocabReady re-reads the loaded vocabulary
    [searchQuery, vocabReady],
  )
  const apiSearch = understood?.apiSearch ?? ""
  const rank = useCallback(
    <T extends Record<string, unknown>>(rows: T[]): T[] => (understood ? rankByRelevance(rows, understood) : rows),
    [understood],
  )

  const runFetch = useCallback(
    async (mode: "reset" | "more") => {
      const term = apiSearch.trim()
      // A filter on its own is a search: "everything closing this week" needs
      // no keyword to be a sensible thing to ask for.
      if (!term && !hasActiveFilters(activeFilters)) {
        setItems([])
        setHasMore(false)
        setError(null)
        singleLastIdRef.current = null
        allCursorsRef.current = createInitialSearchCursors()
        allHasMoreRef.current = createInitialSearchHasMore()
        return
      }

      if (!backendUrl) {
        setError("Search is unavailable (backend URL not configured).")
        setItems([])
        setHasMore(false)
        return
      }

      const requestId = ++requestIdRef.current
      const listType = searchTabToListType(activeTab)

      if (mode === "reset") {
        setIsLoading(true)
        setError(null)
        singleLastIdRef.current = null
        allCursorsRef.current = createInitialSearchCursors()
        allHasMoreRef.current = createInitialSearchHasMore()
      } else {
        setIsLoading(true)
      }

      try {
        if (listType) {
          const page = await fetchSearchCategoryPage({
            type: listType,
            cursorLastId: mode === "reset" ? null : singleLastIdRef.current,
            backendUrl,
            search: term,
            filters: activeFilters,
          })

          if (requestId !== requestIdRef.current) return

          singleLastIdRef.current = page.lastId
          const rankedPage = rank(page.items)

          if (mode === "reset") {
            setItems(rankedPage as SearchFeedItem[])
          } else {
            setItems((prev) => {
              const seen = new Set(prev.map((i) => i._id))
              const next = rankedPage.filter((i) => !seen.has(String(i._id)))
              return [...prev, ...(next as SearchFeedItem[])]
            })
          }
          setHasMore(page.hasMore)
        } else {
          const result = await fetchSearchAllCategoriesPage({
            backendUrl,
            search: term,
            cursors: allCursorsRef.current,
            hasMoreByType: allHasMoreRef.current,
            reset: mode === "reset",
            filters: activeFilters,
          })

          if (requestId !== requestIdRef.current) return

          allCursorsRef.current = result.cursors
          allHasMoreRef.current = result.hasMoreByType
          const rankedAll = rank(result.items)

          if (mode === "reset") {
            setItems(rankedAll as SearchFeedItem[])
          } else {
            setItems((prev) => {
              const seen = new Set(prev.map((i) => i._id))
              const next = rankedAll.filter((i) => !seen.has(String(i._id)))
              return [...prev, ...(next as SearchFeedItem[])]
            })
          }
          setHasMore(result.hasMore)
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return
        console.error("Search feed error:", err)
        setError("Something went wrong while searching. Please try again.")
        if (mode === "reset") setItems([])
        setHasMore(false)
      } finally {
        if (requestId === requestIdRef.current) {
          setIsLoading(false)
        }
      }
    },
    [apiSearch, activeTab, activeFilters, backendUrl, rank],
  )

  const reset = useCallback(() => {
    void runFetch("reset")
  }, [runFetch])

  const loadMore = useCallback(() => {
    if (!hasMore || isLoading) return
    void runFetch("more")
  }, [hasMore, isLoading, runFetch])

  useEffect(() => {
    const timer = setTimeout(() => {
      // Reported from inside the debounce, so a settled query counts and the keystrokes
      // on the way to it do not. An empty box is a cleared search, not a search.
      // trackSearch itself dedupes to one event per session per day.
      if (searchQuery.trim()) trackSearch()
      void runFetch("reset")
    }, 250)
    return () => clearTimeout(timer)
    // 250ms: fast enough to feel instant, long enough to skip mid-word requests.
  }, [searchQuery, activeTab, runFetch])

  return {
    items,
    isLoading,
    hasMore,
    error,
    reset,
    loadMore,
    /** Something to search on: a keyword, a filter, or both. */
    hasQuery: Boolean(searchQuery.trim()) || filtersNarrow,
    hasKeyword: Boolean(searchQuery.trim()),
    /** How the query was read: typo fixes and the words searched. */
    understood,
    hasFilters: filtersNarrow,
  }
}

export type { SearchTab, HomeListType, SearchFilters }
