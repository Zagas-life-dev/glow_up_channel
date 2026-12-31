"use client"

import { trackSearch } from "@/lib/traffic"
import { Fragment, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import FeedCard from "@/components/feed-card"
import type { ComponentProps } from "react"
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll"
import { useSearchFeed, type SearchTab } from "@/hooks/use-search-feed"
import SearchFiltersPanel, {
  contentTypeForTab,
} from "@/components/search-filters"
import { DatePresetChips } from "@/components/search/date-filter"
import { SearchHero } from "@/components/search/search-hero"
import { DiscoverPanel, type QuickPick } from "@/components/search/discover-panel"
import {
  parseSearchFilters,
  searchFiltersToParams,
  type SearchFilters,
} from "@/lib/search-list-fetch"
import {
  CLOSING_PRESETS,
  dateFilterExcludesResources,
  describeDateFilter,
  toggleDatePreset,
} from "@/lib/search-date-filters"
import { PageShell } from "@/components/layout/page-shell"
import { getPageState } from "@/lib/page-state-session"
import { useSavePageStateOnLeave } from "@/hooks/use-save-page-state-on-leave"
import { CalendarClock, Loader2, Search, Sparkles, X } from "lucide-react"
import { CategoryPicker } from "@/components/categories/category-picker"
import { CategoryTour } from "@/components/categories/category-tour"
import { SimilarListings } from "@/components/search/similar-listings"
import { getCategory } from "@/lib/categories"
import { fetchCareerLabel } from "@/lib/recommended"
import { relevance } from "@/lib/search/fuzzy"
import { recordRecentSearch } from "@/lib/search/recent"
import { useAuth } from "@/lib/auth-context"
import { rankingProfileFrom } from "@/hooks/use-personalized-ranking"
import { profileUser } from "@/lib/nlp/profile-text"

const TYPE_TABS: { id: SearchTab; label: string; short: string }[] = [
  { id: "all", label: "All", short: "All" },
  { id: "opportunities", label: "Opportunities", short: "Opp" },
  { id: "events", label: "Events", short: "Events" },
  { id: "jobs", label: "Jobs", short: "Jobs" },
  { id: "resources", label: "Resources", short: "Res" },
]

/** The URL this page's state describes — shareable, and restored on the way back. */
function buildQueryString(
  searchQuery: string,
  filters: SearchFilters,
  tab: SearchTab,
): string {
  const params = new URLSearchParams()
  const term = searchQuery.trim()
  if (term) params.set("q", term)
  if (tab !== "all") params.set("tab", tab)
  searchFiltersToParams(filters, params)
  return params.toString()
}

function parseTab(params: URLSearchParams): SearchTab {
  const tab = params.get("tab")
  return TYPE_TABS.find((t) => t.id === tab)?.id ?? "all"
}

const SEARCH_PATH = "/search"

function SearchContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  // Seeded from the URL on the first render rather than in an effect, so the
  // two are already in agreement by the time the sync below compares them.
  const [searchQuery, setSearchQuery] = useState(
    () => searchParams.get("q") ?? "",
  )
  const [filters, setFilters] = useState<SearchFilters>(() =>
    parseSearchFilters(searchParams),
  )
  const [activeTab, setActiveTab] = useState<SearchTab>(() =>
    parseTab(searchParams),
  )

  // The query string both sides last agreed on. Whichever changes first claims
  // it, which is what keeps the URL and the state from writing over each other.
  const syncedRef = useRef(searchParams.toString())

  const { items, isLoading, hasMore, error, loadMore, hasQuery, understood } =
    useSearchFeed(searchQuery, activeTab, filters)
  const [pickerOpen, setPickerOpen] = useState(false)
  const category = getCategory(filters.cat)

  // The name behind a `career` filter, which arrives as an id from Recommended.
  const [career, setCareer] = useState<{ id: string; text: string } | null>(null)
  useEffect(() => {
    const id = filters.career
    if (!id) return
    const controller = new AbortController()
    void fetchCareerLabel(id, controller.signal).then((found) => {
      if (!found || controller.signal.aborted) return
      setCareer({ id, text: found.mode === "learn" ? `To learn ${found.label}` : `Work: ${found.label}` })
    })
    return () => controller.abort()
  }, [filters.career])
  const careerText = career && career.id === filters.career ? career.text : null

  // Signed in, the page greets the reader and leads with the categories their
  // profile points to. Signed out it stays general, with a sign-in nudge.
  const { user, normalizedUser, isAuthenticated } = useAuth()
  const firstName = isAuthenticated ? (user?.firstName ?? null) : null
  const tagWeights = useMemo(
    () => (isAuthenticated ? profileUser(rankingProfileFrom(normalizedUser)).tags : null),
    [isAuthenticated, normalizedUser],
  )

  // When the top result is plainly the thing that was typed — every word in
  // its title, and clearly ahead of the next result — offer more like it.
  const similarAnchor = useMemo(() => {
    if (!understood || !items[0]) return null
    const top = relevance(items[0] as Record<string, unknown>, understood)
    if (top < 60) return null
    if (items.length === 1) return items[0]
    const next = relevance(items[1] as Record<string, unknown>, understood)
    return top >= 85 || top - next >= 8 ? items[0] : null
  }, [understood, items])

  // Coming back from a result lands at the same depth. The results are fetched
  // again, so the saved depth only applies to the same search and is reached as
  // far as the reloaded first page allows. Read once, before Strict Mode's
  // remount in development saves over it.
  const [savedState] = useState(() => getPageState(SEARCH_PATH))
  useSavePageStateOnLeave(SEARCH_PATH, () => ({
    state: { query: buildQueryString(searchQuery, filters, activeTab) },
  }))
  const scrollRestoredRef = useRef(false)
  useEffect(() => {
    if (scrollRestoredRef.current || isLoading || items.length === 0) return
    scrollRestoredRef.current = true
    const scrollY = savedState?.scrollY
    if (typeof scrollY !== "number" || scrollY <= 0) return
    if (savedState?.state?.query !== searchParams.toString()) return
    requestAnimationFrame(() => window.scrollTo(0, scrollY))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the first results land
  }, [isLoading, items.length])

  // Search analytics (#26): one report per settled search, once the first page
  // of results is in and the query has stopped changing. Its id goes on the
  // results, so opening one counts as a click after this search.
  const [searchId, setSearchId] = useState<string | null>(null)
  const loggedKeyRef = useRef("")
  useEffect(() => {
    if (!hasQuery || isLoading || error) return
    const filterList = Array.from(searchFiltersToParams(filters).entries()).map(([k, v]) => `${k}:${v}`.slice(0, 60))
    const key = `${searchQuery.trim().toLowerCase()}|${activeTab}|${filterList.join(",")}`
    if (key === loggedKeyRef.current) return
    const timer = setTimeout(() => {
      loggedKeyRef.current = key
      if (items.length > 0) recordRecentSearch(searchQuery)
      setSearchId(
        trackSearch({ q: searchQuery.trim(), tab: activeTab, filters: filterList, results: items.length, more: hasMore }),
      )
    }, 1500)
    return () => clearTimeout(timer)
  }, [hasQuery, isLoading, error, searchQuery, activeTab, filters, items.length, hasMore])

  const { sentinelRef, threshold } = useInfiniteScroll({
    hasMore,
    isLoading,
    onLoadMore: loadMore,
    itemsBeforeLoad: 5,
    estimatedItemHeight: 350,
  })

  // URL → state: an incoming link, or the back button.
  useEffect(() => {
    const incoming = searchParams.toString()
    if (incoming === syncedRef.current) return
    syncedRef.current = incoming
    setSearchQuery(searchParams.get("q") ?? "")
    setFilters(parseSearchFilters(searchParams))
    setActiveTab(parseTab(searchParams))
  }, [searchParams])

  // state → URL, on the same beat as the search itself so a keystroke does not
  // push a history entry of its own.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = buildQueryString(searchQuery, filters, activeTab)
      if (next === syncedRef.current) return
      syncedRef.current = next
      router.replace(next ? `/search?${next}` : "/search", { scroll: false })
    }, 400)
    return () => clearTimeout(timer)
  }, [searchQuery, filters, activeTab, router])

  const selectTab = (tab: SearchTab) => {
    setActiveTab(tab)
    // The type facet belongs to one content type — an opportunity type means
    // nothing on the jobs tab, and silently filtering by it would look broken.
    setFilters((current) =>
      current.type ? { ...current, type: undefined } : current,
    )
  }

  const activeTabLabel =
    TYPE_TABS.find((t) => t.id === activeTab)?.label ?? "All"
  const contentType = contentTypeForTab(activeTab)
  const dateSummary = describeDateFilter(filters)

  // Resources have no closing date, so a closing window excludes every one of
  // them. Better to say that than to show an empty shelf.
  const resourcesExcluded =
    activeTab === "resources" && dateFilterExcludesResources(filters)

  // Results per type, for the pills on the All tab ("Jobs 4").
  const tabCounts = useMemo(() => {
    if (!hasQuery || activeTab !== "all" || isLoading) return undefined
    const counts: Partial<Record<SearchTab, number>> = { all: items.length }
    const plural: Record<string, SearchTab> = { job: "jobs", event: "events", opportunity: "opportunities", resource: "resources" }
    for (const item of items) {
      const key = plural[String(item.type)]
      if (key) counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
  }, [hasQuery, activeTab, isLoading, items])

  const quickPick = (pick: QuickPick) => {
    if (pick === "closing") setFilters((current) => toggleDatePreset(current, "closing-7d"))
    else if (pick === "new") setFilters((current) => toggleDatePreset(current, "posted-7d"))
    else setFilters((current) => ({ ...current, cat: "remote" }))
  }

  const pickCategory = (id: string | null) =>
    setFilters((current) => ({ ...current, cat: id ?? undefined }))

  return (
    <PageShell fullWidth className="relative font-sans">
      <div className="mx-auto max-w-[820px] pt-safe">
        <SearchHero
          value={searchQuery}
          onChange={setSearchQuery}
          tab={activeTab}
          onTab={selectTab}
          tabCounts={tabCounts}
          compact={hasQuery}
          onPickCategory={(id) => pickCategory(id)}
          firstName={firstName}
        />

        {/* Narrowing tools sit under the panel, out of the way until wanted. */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CategoryPicker
            feed={activeTab}
            value={filters.cat ?? null}
            onChange={pickCategory}
            open={pickerOpen}
            onOpenChange={setPickerOpen}
          />
          <SearchFiltersPanel
            contentType={contentType}
            filters={filters}
            onChange={setFilters}
            className="min-w-0 flex-1"
            trailingControls={
              <DatePresetChips
                presets={CLOSING_PRESETS}
                heading="Closing in"
                filters={filters}
                onChange={setFilters}
                className="flex-1"
              />
            }
          />
        </div>

        <main className="pb-10 pt-5 sm:pt-6">
          {filters.career ? (
            <button
              type="button"
              onClick={() => setFilters((current) => ({ ...current, career: undefined }))}
              className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-up-orange-tint px-4 text-sm font-bold text-foreground"
            >
              {careerText ?? "Recommended"}
              <X className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="sr-only">Remove this filter</span>
            </button>
          ) : null}
          {hasQuery && !isLoading && !resourcesExcluded ? (
            <div className="mb-4">
              <p className="font-display text-lg font-bold text-foreground sm:text-xl">
                {items.length}
                {hasMore ? "+" : ""} result{items.length === 1 ? "" : "s"}
                {searchQuery.trim() ? (
                  <>
                    {" "}for <span className="text-up-orange-ink">&ldquo;{understood?.corrected ?? searchQuery.trim()}&rdquo;</span>
                  </>
                ) : null}
              </p>
              <p className="mt-0.5 text-caption text-muted-foreground">
                {[activeTab !== "all" ? activeTabLabel : null, category?.label, dateSummary].filter(Boolean).join(" · ") ||
                  "Best matches first"}
              </p>
              {understood?.corrected ? (
                <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-up-lg bg-up-orange-tint px-3.5 py-2.5 text-sm text-foreground">
                  <Sparkles className="h-4 w-4 shrink-0 text-up-orange-ink" aria-hidden />
                  Fixed a typo and added similar words.
                  <button
                    type="button"
                    onClick={() => setSearchQuery(understood.corrected ?? searchQuery)}
                    className="font-semibold text-up-orange-ink underline-offset-2 hover:underline"
                  >
                    Use &ldquo;{understood.corrected}&rdquo;
                  </button>
                  <span className="text-muted-foreground">· you typed &ldquo;{understood.raw}&rdquo;</span>
                </p>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <div className="mb-4 rounded-up-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-body-sm text-destructive">
              {error}
            </div>
          ) : null}

          {resourcesExcluded ? (
            <div className="rounded-up-xl border border-border bg-card px-6 py-14 text-center">
              <CalendarClock className="mx-auto mb-4 h-10 w-10 text-primary opacity-80" aria-hidden />
              <h2 className="font-display text-xl font-bold text-foreground">Resources do not close</h2>
              <p className="mx-auto mt-2 max-w-md text-body-sm text-muted-foreground">
                A closing window has nothing to match here — guides and toolkits stay up. Filter them by when
                they were added instead, or look for closing dates under another tab.
              </p>
              <Button type="button" onClick={() => selectTab("opportunities")} variant="outline" className="mt-6">
                Show opportunities closing then
              </Button>
            </div>
          ) : isLoading && items.length === 0 ? (
            <ul className="space-y-3" aria-busy="true">
              {[...Array(5)].map((_, i) => (
                <li key={i} className="rounded-up-xl border border-border bg-card p-4 sm:p-5">
                  <div className="animate-pulse space-y-4">
                    <div className="h-3.5 w-2/3 rounded-full bg-up-fill" />
                    <div className="h-3 w-full rounded-full bg-up-hairline" />
                  </div>
                </li>
              ))}
            </ul>
          ) : hasQuery && items.length === 0 && !isLoading ? (
            <div className="rounded-up-2xl border border-border bg-card px-6 py-12 text-center">
              <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-up-orange-tint">
                <Search className="h-6 w-6 text-up-orange-ink" aria-hidden />
              </span>
              <h2 className="font-display text-2xl font-bold text-foreground">Nothing yet</h2>
              <p className="mx-auto mt-2 max-w-md text-body-sm text-muted-foreground">
                {dateSummary
                  ? `Nothing in ${activeTabLabel} fits “${dateSummary.toLowerCase()}”. Try a wider window, or another type.`
                  : category
                    ? `Nothing in ${category.label} matches that. Try fewer words, or clear the category.`
                    : `Try fewer or broader words, or browse a category instead.`}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {activeTab !== "all" ? (
                  <Button type="button" variant="outline" onClick={() => selectTab("all")}>
                    Search all types
                  </Button>
                ) : null}
                <Button type="button" variant="outline" onClick={() => setPickerOpen(true)}>
                  Browse categories
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setSearchQuery("")
                    setFilters({})
                  }}
                >
                  Start over
                </Button>
              </div>
            </div>
          ) : hasQuery && items.length === 1 && similarAnchor ? (
            <div className="space-y-3 sm:space-y-4" data-card-surface="search" data-search-id={searchId ?? undefined}>
              <FeedCard item={items[0] as ComponentProps<typeof FeedCard>["item"]} />
              <SimilarListings anchor={similarAnchor} exclude={[]} />
            </div>
          ) : hasQuery && items.length > 0 ? (
            <div className="space-y-3 sm:space-y-4" data-card-surface="search" data-search-id={searchId ?? undefined}>
              {items.map((item, index) => (
                <Fragment key={item._id}>
                  {index === 1 && similarAnchor ? (
                    <SimilarListings
                      anchor={similarAnchor}
                      exclude={items.slice(0, 6).map((row) => String(row._id))}
                    />
                  ) : null}
                  <div
                    className="animate-fade-in-up"
                    style={{ animationDelay: `${Math.min(index, 12) * 35}ms`, animationFillMode: "both" }}
                  >
                    <FeedCard item={item as ComponentProps<typeof FeedCard>["item"]} />
                  </div>
                </Fragment>
              ))}
              <div ref={sentinelRef} style={{ height: 1, width: "100%", marginTop: threshold }} />
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden />
                </div>
              ) : null}
              {!hasMore && items.length > 0 ? (
                <p className="py-8 text-center text-body-sm text-muted-foreground">That&apos;s everything</p>
              ) : null}
            </div>
          ) : (
            <DiscoverPanel
              tab={activeTab}
              onSearch={setSearchQuery}
              onPickCategory={(id) => pickCategory(id)}
              onQuick={quickPick}
              onSeeAllCategories={() => setPickerOpen(true)}
              signedIn={isAuthenticated}
              firstName={firstName}
              tagWeights={tagWeights}
            />
          )}
        </main>
        <CategoryTour enabled={!isLoading} onShowMe={() => setPickerOpen(true)} />
      </div>
    </PageShell>
  )
}

function SearchFallback() {
  return (
    <PageShell fullWidth className="font-sans">
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 pt-safe">
        <Loader2 className="h-9 w-9 animate-spin text-primary" aria-hidden />
        <p className="text-body-sm text-muted-foreground">Loading search…</p>
      </div>
    </PageShell>
  )
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchFallback />}>
      <SearchContent />
    </Suspense>
  )
}
