"use client"

import * as React from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import FeedCard from "@/components/feed-card"
import FeedContainer from "@/components/feed-container"
import FeedSponsoredSlot from "@/components/feed-sponsored-slot"
import ErrorState from "@/components/error-state"
import SearchBar from "@/components/search-bar"
import PublicHubDisclaimer from "@/components/public-hub-disclaimer"
import { PageShell } from "@/components/layout/page-shell"
import { FeedCardSkeleton } from "@/components/skeletons/feed-card-skeleton"
import { buildFeedWithSponsored } from "@/lib/feed-ads"
import { cn } from "@/lib/utils"
import { UP_KIND, toUpKind } from "@/components/up/kind"
import { normalizeFeedListItem } from "@/lib/feed-content-type"
import { getFeedSessionSeed } from "@/lib/feed-session-seed"
import { isExtremePromotion, isPromoted } from "@/lib/promotion-boost"
import {
  MAX_EXTREME_IN_SPONSORED_TOP,
  enforcePromotedCaps,
  leadWithExtreme,
  railCarries,
} from "@/lib/promotion-placement"
import { fetchPublicHubPage, type HomeListType } from "@/lib/fetch-public-hub-page"
import { getPageState } from "@/lib/page-state-session"
import { useSavePageStateOnLeave } from "@/hooks/use-save-page-state-on-leave"
import { viewingCountryName, withViewingCountryParam } from "@/lib/geo/viewing-country"
import { useAuth } from "@/lib/auth-context"
import { StoriesRail } from "@/components/stories/stories-rail"
import {
  rankingProfileFrom,
  usePersonalizedRanking,
} from "@/hooks/use-personalized-ranking"
import { useCursorPagination } from "@/hooks/use-cursor-pagination"
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll"
import { CategoryPicker } from "@/components/categories/category-picker"
import { CategoryTour } from "@/components/categories/category-tour"
import { getCategory } from "@/lib/categories"
import { understandQuery } from "@/lib/search/fuzzy"

/** Per-hub copy and styling. Everything else on these pages is identical. */
export interface PublicHubConfig {
  type: HomeListType
  /** Route this hub lives at, e.g. "/jobs". Keys the session page state. */
  path: string
  heading: string
  /** Singular noun for prose: "job", "event". Used by the disclaimer. */
  noun: string
  subheading: string
  searchPlaceholder: string
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  suggestionTags: string[]
}

const SEARCH_DEBOUNCE_MS = 300

/**
 * The public hub pages: /opportunities, /jobs, /events, /resources.
 *
 * One component behind all four, because they differ only in copy, icon, and
 * which list API they read. Each route's `hub-client` is now a config object
 * and a render of this.
 *
 * Structurally this is the signed-in home feed: the same `FeedCard`, the same
 * `useCursorPagination` + `useInfiniteScroll` pair over the same 20-item cursor
 * contract, the same sponsored slots, the same session scroll restore. What
 * differs is where the items come from and how they are ordered — the public
 * list API rather than the recommendation endpoint, ordered by
 * `public-hub-order` rather than by a score. Hence the disclaimer.
 *
 * These pages are public in the strict sense: no auth header is sent and
 * nothing waits on auth resolving, so the first request goes out immediately
 * and a signed-in reader sees exactly what a signed-out one does.
 */
export default function PublicHubFeed({ config }: { config: PublicHubConfig }) {
  const {
    type,
    path,
    heading,
    noun,
    subheading,
    searchPlaceholder,
    icon: Icon,
    suggestionTags,
  } = config

  const searchParams = useSearchParams()
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL

  const [searchInput, setSearchInput] = useState(() => searchParams.get("tag") ?? "")
  /** The debounced term actually sent to the API. */
  const [activeSearch, setActiveSearch] = useState(searchInput)
  const [promoted, setPromoted] = useState<Record<string, unknown>[]>([])
  /** Browse category (lib/categories), from `?cat=` or the picker. */
  const [category, setCategory] = useState<string | null>(() => {
    const fromUrl = searchParams.get("cat")
    return getCategory(fromUrl) ? fromUrl : null
  })
  const [pickerOpen, setPickerOpen] = useState(false)

  // Restore a feed left behind by an earlier visit in this session. Only the
  // unsearched list is ever restored — a saved search would strand the reader
  // in results they no longer have the query for.
  // Read once: Strict Mode's remount in development saves over it before the
  // scroll restore runs.
  const [saved] = useState(() => (typeof window === "undefined" ? null : getPageState(path)))
  const [restored] = useState<{ items: unknown[]; lastId: string | null } | null>(() => {
    if (!saved?.feed || saved.feed.storageKey !== `hub_${type}`) return null
    if (saved.state?.search) return null
    if (getCategory(searchParams.get("cat"))) return null
    return { items: saved.feed.items ?? [], lastId: saved.feed.lastId ?? null }
  })
  const restoredFromSessionRef = useRef(Boolean(restored?.items?.length))

  useEffect(() => {
    const tag = searchParams.get("tag")
    if (tag) {
      setSearchInput(tag)
      setActiveSearch(tag)
    }
  }, [searchParams])

  useEffect(() => {
    const timer = setTimeout(() => setActiveSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchInput])

  // "Best for you": every page is scored for the reader (location, language,
  // interests, tracker history — the same scorer as For You) before the hub
  // lottery draws it, so strong matches lead while the order still changes on
  // each refresh. Visitors are scored on location and language alone.
  //
  // Read through a ref so the fetcher stays stable: the profile settles after
  // the first render, and a new fetcher identity would reset the list.
  const { normalizedUser, isAuthenticated, isLoading: authLoading } = useAuth()
  const rankingProfile = useMemo(() => rankingProfileFrom(normalizedUser), [normalizedUser])
  const { rankForFeed } = usePersonalizedRanking(rankingProfile)
  const rankForFeedRef = useRef(rankForFeed)
  rankForFeedRef.current = rankForFeed

  const fetchPage = useCallback(
    async (cursorLastId: string | null) => {
      if (!backendUrl) {
        throw new Error("Backend URL is not configured")
      }
      return fetchPublicHubPage({
        type,
        cursorLastId,
        backendUrl,
        search: activeSearch,
        sessionSeed: getFeedSessionSeed(),
        score: (rows) =>
          rankForFeedRef.current(rows, { preserveOrder: true, dropExpired: false }) as typeof rows,
        // Read at call time: the picked country reloads the page when changed.
        viewingCountry: viewingCountryName(),
        category,
      })
    },
    [backendUrl, type, activeSearch, category],
  )

  const {
    items,
    isLoading,
    isRefreshing,
    hasMore,
    error,
    loadMore,
    reset,
    getLastId,
  } = useCursorPagination<any>({
    fetchFunction: fetchPage,
    storageKey: `hub_${type}`,
    initialItems: restored?.items as any[] | undefined,
    initialLastId: restored?.lastId,
  })

  const { sentinelRef, threshold } = useInfiniteScroll({
    hasMore,
    isLoading,
    onLoadMore: loadMore,
    itemsBeforeLoad: 5,
    estimatedItemHeight: 350,
  })

  // Re-run from page one when the search term changes. Skipped on mount, where
  // the hook has already issued (or restored) the first page — running it there
  // too would fire every visit's first request twice.
  // Compared by value, so Strict Mode's second run of this effect is a no-op too.
  const fetchedSearchRef = useRef(`${activeSearch}|${category ?? ""}`)
  useEffect(() => {
    const key = `${activeSearch}|${category ?? ""}`
    if (fetchedSearchRef.current === key) return
    fetchedSearchRef.current = key
    restoredFromSessionRef.current = false
    reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the term or category changes
  }, [activeSearch, category])

  // What the search was read as, for the "Showing results for" line.
  const correctedSearch = useMemo(
    () => (activeSearch ? understandQuery(activeSearch).corrected : null),
    [activeSearch],
  )

  // Keep `?cat=` in the address bar, so a category view can be shared.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (category) url.searchParams.set("cat", category)
    else url.searchParams.delete("cat")
    if (url.toString() !== window.location.href) window.history.replaceState(window.history.state, "", url)
  }, [category])

  // Promoted placements for this content type, deferred a tick so the listing
  // request gets the connection first.
  useEffect(() => {
    if (!backendUrl) return
    const id = setTimeout(() => {
      // Optional auth: with a token the category rail ranks promotions against
      // the reader's profile; without one it still answers, unpersonalised.
      const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null
      const headers: HeadersInit = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      fetch(withViewingCountryParam(`${backendUrl}/api/promoted/${type}?limit=20`), { headers })
        .then((res) => (res.ok ? res.json() : { success: false }))
        .then((data) => {
          const rows = data?.success ? data?.data?.[type] : null
          if (Array.isArray(rows)) setPromoted(rows)
        })
        .catch(() => {})
    }, 0)
    return () => clearTimeout(id)
  }, [backendUrl, type])

  // The per-type promoted endpoints return bare documents with no `type` field,
  // which is what the sponsored slot routes its detail link on. Stamping it
  // through the same normalizer the listings use also gives these cards the
  // card fields the rest of the feed has.
  //
  // Anything already in the listing is dropped. The list endpoints now flag
  // promoted rows themselves, and the hub orderer pulls them toward the top, so
  // a promotion that is on this page inline would otherwise be drawn a second
  // time in a sponsored slot a few rows below — the same listing twice, both
  // labelled "Sponsored". The rail's job is what the listing did *not* surface,
  // which is exactly the set left after this filter.
  /** This session's draw, read once. See the twin in `home-client`. */
  const sessionSeed = useMemo(() => getFeedSessionSeed(), [])

  /**
   * The inline list, with a live extreme campaign pulled to the top row.
   *
   * `fetchPublicHubPage` already leads with it on the first page, so on that
   * page this is a no-op. It is restated here because this component also
   * renders lists it did not fetch — a session restore, and the pages appended
   * by infinite scroll, both of which arrive as one array through `items`.
   *
   * Nothing steps out of the list any more. This used to withhold an extreme
   * campaign whose coin came up "sponsored", handing the listing to the rail
   * instead; the coin now only decides whether the rail carries it *as well*.
   */
  const routedItems = useMemo(
    () => leadWithExtreme(items, { isExtreme: isExtremePromotion, sessionSeed }),
    [items, sessionSeed],
  )

  const promotedCards = useMemo(() => {
    // Deduped against what the list actually renders — except for an extreme
    // campaign whose coin picked the rail this session, which is carried in
    // both places on purpose. See `railCarries`.
    const onPage = new Set(routedItems.map((item) => item._id))
    const cards = promoted
      .map((row) => normalizeFeedListItem(type, row))
      .filter(
        (card) =>
          !onPage.has(card._id) ||
          railCarries(card, sessionSeed, isExtremePromotion),
      )

    // No combined cap: the rail is paid placement by definition, so the only
    // question is how much of it one tier may hold.
    return enforcePromotedCaps(cards, {
      isPromoted,
      isExtreme: isExtremePromotion,
      maxExtreme: MAX_EXTREME_IN_SPONSORED_TOP,
    })
  }, [promoted, type, routedItems, sessionSeed])

  // Hand the feed back to the next visit in this session, so returning from a
  // detail page lands on the same list at the same scroll position rather than
  // a freshly drawn one.
  useSavePageStateOnLeave(path, () => ({
    state: { search: activeSearch },
    feed: {
      storageKey: category ? `hub_${type}_${category}` : `hub_${type}`,
      items,
      lastId: getLastId?.() ?? null,
    },
  }))

  // Restore scroll only for a session-restored list, never for a fresh load.
  const scrollRestoredRef = useRef(false)
  useEffect(() => {
    if (scrollRestoredRef.current || !restoredFromSessionRef.current) return
    const scrollY = saved?.scrollY
    if (typeof scrollY !== "number" || scrollY <= 0 || items.length === 0) return

    let timeoutId: ReturnType<typeof setTimeout>
    const rafId = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        timeoutId = setTimeout(() => {
          window.scrollTo(0, scrollY)
          scrollRestoredRef.current = true
        }, 80)
      })
    })
    return () => {
      cancelAnimationFrame(rafId)
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [items.length, saved?.scrollY])

  // True only while there is nothing on screen yet. Paging in more keeps the
  // existing cards up and uses the skeletons below the sentinel instead.
  const feedLoading = (isLoading || isRefreshing) && items.length === 0
  const showError = Boolean(error) && items.length === 0

  return (
    <PageShell fullWidth>
      <div className="mx-auto max-w-2xl pb-[max(5rem,env(safe-area-inset-bottom)+4.5rem)] pt-4 sm:pb-10 sm:pt-6">
        {/* Signed-out visitors never reach the home feed (they get the landing page),
            so their one story, closing soon, sits here. Signed-in users have the
            full row on home. */}
        {!authLoading && !isAuthenticated ? <StoriesRail className="mb-5" /> : null}
        <header className="mb-5">
          <div className="mb-5 flex items-center gap-3.5">
            {/* The hub's type chip, so each hub reads in its own type colour. */}
            <span
              aria-hidden
              className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-up-md", UP_KIND[toUpKind(type)].chip)}
            >
              <Icon className="h-[22px] w-[22px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold leading-tight text-foreground sm:text-[28px]">{heading}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{subheading}</p>
            </div>
          </div>

          <div className="mb-3">
            <SearchBar
              value={searchInput}
              onValueChange={setSearchInput}
              placeholder={searchPlaceholder}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CategoryPicker
              feed={type}
              value={category}
              onChange={(id) => setCategory(id)}
              open={pickerOpen}
              onOpenChange={setPickerOpen}
            />
            <span className="text-xs font-bold text-muted-foreground">Popular</span>
            {suggestionTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSearchInput(tag)}
                className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-[13px] font-semibold text-muted-foreground transition-colors hover:border-up-border-hover hover:text-foreground"
              >
                {tag}
              </button>
            ))}
          </div>
        </header>

        <PublicHubDisclaimer label={noun} />

        {(activeSearch || category) && !feedLoading && !showError && (
          <p className="mb-4 text-sm text-muted-foreground">
            {items.length}
            {hasMore ? "+" : ""} result{items.length === 1 ? "" : "s"}
            {activeSearch ? (
              <>
                {" "}for{" "}
                <span className="font-semibold text-foreground">
                  &ldquo;{correctedSearch ?? activeSearch}&rdquo;
                </span>
              </>
            ) : null}
            {category ? (
              <>
                {" "}in{" "}
                <span className="font-semibold text-foreground">{getCategory(category)?.label}</span>
              </>
            ) : null}
            {correctedSearch ? (
              <span className="block text-xs">
                Fixed a typo — you typed &ldquo;{activeSearch}&rdquo;. Similar words are included too.
              </span>
            ) : null}
          </p>
        )}

        {showError ? (
          <ErrorState isNetworkError onRetry={reset} />
        ) : (
          <>
            {/* Sponsored slots are for browsing, not for search: a query is a
                request for specific listings, and padding the answer with
                placements that do not match it is noise. */}
            {!activeSearch && !category && items.length > 0 ? (
              <div className="w-full max-w-full space-y-5">
                {buildFeedWithSponsored(routedItems, promotedCards, { postsBetween: 4 }).map(
                  (entry) =>
                    entry.type === "post" ? (
                      <FeedCard key={entry.post._id} item={entry.post} />
                    ) : (
                      <FeedSponsoredSlot
                        key={entry.key}
                        kind={entry.kind}
                        content={entry.kind === "promoted" ? (entry.content as any) : undefined}
                      />
                    ),
                )}
              </div>
            ) : (
              <FeedContainer
                items={items}
                loading={feedLoading}
                skeletonCount={6}
                loadingMessage={`Loading ${heading.toLowerCase()}…`}
                emptyMessage={
                  activeSearch
                    ? `Nothing matches “${activeSearch}”${category ? ` in ${getCategory(category)?.label}` : ""}. Try a different search.`
                    : category
                    ? `No ${heading.toLowerCase()} in ${getCategory(category)?.label} right now. Try another category.`
                    : `No ${heading.toLowerCase()} are listed right now. Check back soon.`
                }
              />
            )}

            <div
              ref={sentinelRef}
              style={{ height: "1px", width: "100%", marginTop: `${threshold}px` }}
            />

            {isLoading && items.length > 0 && (
              <div className="space-y-4 pt-4">
                <FeedCardSkeleton />
                <FeedCardSkeleton />
              </div>
            )}

            {!hasMore && items.length > 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                You&apos;ve reached the end
              </p>
            )}
          </>
        )}
        <CategoryTour enabled={!feedLoading} onShowMe={() => setPickerOpen(true)} />
      </div>
    </PageShell>
  )
}
