"use client"

import { trackSearch } from "@/lib/traffic"
import { Fragment, Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import FeedCard from "@/components/feed-card"
import type { ComponentProps } from "react"
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll"
import { useSearchFeed, type SearchTab } from "@/hooks/use-search-feed"
import SearchFiltersPanel, {
  contentTypeForTab,
} from "@/components/search-filters"
import { DatePresetChips } from "@/components/search/date-filter"
import {
  parseSearchFilters,
  searchFiltersToParams,
  type SearchFilters,
} from "@/lib/search-list-fetch"
import {
  CLOSING_PRESETS,
  dateFilterExcludesResources,
  describeDateFilter,
} from "@/lib/search-date-filters"
import { PageShell } from "@/components/layout/page-shell"
import { getPageState } from "@/lib/page-state-session"
import { useSavePageStateOnLeave } from "@/hooks/use-save-page-state-on-leave"
import { CalendarClock, Loader2, Search, Sparkles, X } from "lucide-react"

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

  const { items, isLoading, hasMore, error, loadMore, hasQuery } =
    useSearchFeed(searchQuery, activeTab, filters)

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

  // No explicit re-fetch: the hook re-runs on the emptied query, and forcing a
  // reset here would fire one more request for the term just cleared.
  const clearSearch = () => setSearchQuery("")

  const activeTabLabel =
    TYPE_TABS.find((t) => t.id === activeTab)?.label ?? "All"
  const contentType = contentTypeForTab(activeTab)
  const dateSummary = describeDateFilter(filters)

  // Resources have no closing date, so a closing window excludes every one of
  // them. Better to say that than to show an empty shelf.
  const resourcesExcluded =
    activeTab === "resources" && dateFilterExcludesResources(filters)

  return (
    <PageShell fullWidth className="relative font-sans">
      <div className="mx-auto max-w-[760px]">
        {/* Outside the sticky bar on purpose: with a search box, type tabs, a
            filter row and a result count all pinned, the title block is what a
            phone can least afford to keep on screen. */}
        <div className="min-w-0 pt-safe">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-up-orange-ink">
            Discover
          </p>
          <h1 className="mt-2 font-display text-[28px] font-bold leading-tight text-foreground sm:text-[34px]">
            Search
          </h1>
          <p className="mt-2 max-w-[600px] text-[15px] leading-relaxed text-muted-foreground">
            Same listings as home — search by keyword, or filter by what is
            closing soon, where it is, and when it was added.
          </p>
        </div>

        <header className="sticky top-0 z-30 border-b border-border bg-up-bar pb-3 pt-2 backdrop-blur-xl">
          <div className="relative mt-4">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles, descriptions, tags…"
              className="h-14 min-h-14 rounded-full pl-12 pr-12 text-base shadow-[0_1px_0_rgba(11,18,51,0.03)] placeholder:text-muted-foreground"
              aria-label="Search content"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={clearSearch}
                className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-up-fill hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <nav
            className="scrollbar-hide -mx-1 mt-4 flex gap-1.5 overflow-x-auto px-1 pb-1"
            aria-label="Content type"
          >
            {TYPE_TABS.map((tab) => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectTab(tab.id)}
                  className={cn(
                    "h-[38px] shrink-0 snap-start rounded-full px-[15px] text-sm font-semibold transition-colors",
                    active
                      ? "bg-up-solid text-up-on-solid"
                      : "text-muted-foreground hover:bg-up-fill hover:text-foreground",
                  )}
                >
                  <span className="sm:hidden">{tab.short}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              )
            })}
          </nav>

          <SearchFiltersPanel
            contentType={contentType}
            filters={filters}
            onChange={setFilters}
            className="mt-3"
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

          {hasQuery && !isLoading ? (
            <p className="mt-3 text-caption tabular-nums text-muted-foreground">
              {items.length} result{items.length === 1 ? "" : "s"}
              {activeTab !== "all" ? ` in ${activeTabLabel}` : ""}
              {dateSummary ? ` · ${dateSummary}` : ""}
            </p>
          ) : null}
        </header>

        <main className="pb-8 pt-5 sm:pb-10 sm:pt-6">
          {error ? (
            <div className="mb-4 rounded-up-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-body-sm text-destructive">
              {error}
            </div>
          ) : null}

          {resourcesExcluded ? (
            <div className="rounded-up-xl border border-border bg-card px-6 py-14 text-center">
              <CalendarClock
                className="mx-auto mb-4 h-10 w-10 text-primary opacity-80"
                aria-hidden
              />
              <h2 className="font-display text-xl font-bold text-foreground">
                Resources do not close
              </h2>
              <p className="mx-auto mt-2 max-w-md text-body-sm text-muted-foreground">
                A closing window has nothing to match here — guides and toolkits
                stay up. Filter them by when they were added instead, or look
                for closing dates under another tab.
              </p>
              <Button
                type="button"
                onClick={() => selectTab("opportunities")}
                variant="outline"
                className="mt-6"
              >
                Show opportunities closing then
              </Button>
            </div>
          ) : isLoading && items.length === 0 ? (
            <ul className="space-y-3" aria-busy="true">
              {[...Array(5)].map((_, i) => (
                <li
                  key={i}
                  className="rounded-up-xl border border-border bg-card p-4 sm:p-5"
                >
                  <div className="animate-pulse space-y-4">
                    <div className="h-3.5 w-2/3 rounded-full bg-up-fill" />
                    <div className="h-3 w-full rounded-full bg-up-hairline" />
                  </div>
                </li>
              ))}
            </ul>
          ) : hasQuery && items.length === 0 && !isLoading ? (
            <div className="rounded-up-xl border border-border bg-card px-6 py-14 text-center">
              <Search
                className="mx-auto mb-4 h-10 w-10 text-primary opacity-80"
                aria-hidden
              />
              <h2 className="font-display text-xl font-bold text-foreground">
                No matches
              </h2>
              <p className="mx-auto mt-2 max-w-md text-body-sm text-muted-foreground">
                {dateSummary
                  ? `Nothing in ${activeTabLabel} fits “${dateSummary.toLowerCase()}”. Try a wider window, or a different tab.`
                  : `Try different keywords or switch to another tab (${activeTabLabel}).`}
              </p>
              <Button
                type="button"
                onClick={() => {
                  setSearchQuery("")
                  setFilters({})
                }}
                variant="outline"
                className="mt-6"
              >
                Clear search and filters
              </Button>
            </div>
          ) : hasQuery && items.length > 0 ? (
            <div className="space-y-3 sm:space-y-4" data-card-surface="search" data-search-id={searchId ?? undefined}>
              {items.map((item, index) => (
                <Fragment key={item._id}>
                  <div
                    className="animate-fade-in-up"
                    style={{
                      animationDelay: `${Math.min(index, 12) * 35}ms`,
                      animationFillMode: "both",
                    }}
                  >
                    <FeedCard
                      item={
                        item as ComponentProps<typeof FeedCard>["item"]
                      }
                    />
                  </div>
                </Fragment>
              ))}
              <div
                ref={sentinelRef}
                style={{ height: 1, width: "100%", marginTop: threshold }}
              />
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2
                    className="h-7 w-7 animate-spin text-primary"
                    aria-hidden
                  />
                </div>
              ) : null}
              {!hasMore && items.length > 0 ? (
                <p className="py-8 text-center text-body-sm text-muted-foreground">
                  End of results
                </p>
              ) : null}
            </div>
          ) : (
            <div className="rounded-up-xl border border-dashed border-border bg-card px-6 py-16 text-center sm:py-20">
              <Sparkles
                className="mx-auto mb-4 h-10 w-10 text-primary"
                aria-hidden
              />
              <h2 className="font-display text-xl font-bold text-foreground">
                Start searching
              </h2>
              <p className="mx-auto mt-2 max-w-md text-body-sm text-muted-foreground">
                Enter a keyword, or pick a closing window above to see what is
                about to expire — no keyword needed.
              </p>
              <Button type="button" asChild variant="ghost" className="mt-6">
                <Link href="/">Back to home</Link>
              </Button>
            </div>
          )}
        </main>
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
