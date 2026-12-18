"use client"

import { Fragment, useState, useEffect, useMemo, useCallback, useRef } from "react"
import { ProfileQuestionCard, ProfileStrengthStrip } from "@/components/profile-question-card"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { getPageState } from "@/lib/page-state-session"
import { useSavePageStateOnLeave } from "@/hooks/use-save-page-state-on-leave"
import { getContentCache } from "@/lib/content-cache-session"
import { fetchHomeListPage, type HomeListType } from "@/lib/fetch-home-list-page"
import { getFeedSessionSeed } from "@/lib/feed-session-seed"
import { fetchForYouPage } from "@/lib/for-you-feed"
import WorkWithUsFab from "@/components/landing/work-with-us-fab"
import WorkWithUsFeedCard from "@/components/work-with-us-feed-card"
import { deriveSeed, orderByDeadlineLottery } from "@/lib/public-hub-order"
import { isExtremePromotion, isPromoted } from "@/lib/promotion-boost"
import {
  MAX_EXTREME_IN_FEED_TOP,
  MAX_EXTREME_IN_SPONSORED_TOP,
  MAX_PROMOTED_IN_FEED_TOP,
  enforcePromotedCaps,
  leadWithExtreme,
  railCarries,
} from "@/lib/promotion-placement"
import FeedContainer from "@/components/feed-container"
import FeedCard from "@/components/feed-card"
import FeedSponsoredSlot from "@/components/feed-sponsored-slot"
import { buildFeedWithSponsored } from "@/lib/feed-ads"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import PageSkeleton from "@/components/skeletons/page-skeleton"
import {
  RiStarLine,
  RiFocus3Line,
  RiBriefcaseLine,
  RiCalendarLine,
  RiBookLine,
  RiGroupLine,
  RiGlobalLine,
  RiArrowUpLine,
  RiArrowRightLine,
  RiCheckboxCircleLine,
  RiArrowRightLine as RiRightArrowAlt,
} from "react-icons/ri"
import { FeedCardSkeleton } from "@/components/skeletons/feed-card-skeleton"
import { cn } from "@/lib/utils"
import { useCursorPagination } from "@/hooks/use-cursor-pagination"
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll"
import {
  rankingProfileFrom,
  usePersonalizedRanking,
} from "@/hooks/use-personalized-ranking"
import { PageShell } from "@/components/layout/page-shell"
import { TabStrip } from "@/components/layout/tab-strip"
import { StoriesRail } from "@/components/stories/stories-rail"
import { useFeedSeen } from "@/hooks/use-feed-seen"
import { useViewingCountry, viewingCountryName, withViewingCountryParam } from "@/lib/geo/viewing-country"
import LandingPage from "@/components/landing/landing-page"
import { WeeklyGoalCard } from "@/components/progress/weekly-goal-card"
import { CategoryPicker } from "@/components/categories/category-picker"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { CategoryTour } from "@/components/categories/category-tour"
import { ResourcesBrowser } from "@/components/resources/resources-browser"
import { getCategory } from "@/lib/categories"
import { useRouter } from "next/navigation"

type TabType = 'all' | 'opportunities' | 'jobs' | 'events' | 'resources'

const tabIcons = {
  all: RiStarLine,
  opportunities: RiFocus3Line,
  jobs: RiBriefcaseLine,
  events: RiCalendarLine,
  resources: RiBookLine,
} as const
const tabs: { id: TabType; label: string }[] = [
  { id: 'all', label: 'For You' },
  { id: 'events', label: 'Events' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'opportunities', label: 'Opportunities' },
  { id: 'resources', label: 'Resources' },
]

type PromotedFeedItem = {
  _id: string
  title: string
  type: "opportunity" | "job" | "event" | "resource"
  [key: string]: unknown
}

const HOME_PATH = '/'

/**
 * Which empty sponsored slots (keys `ad-0`, `ad-1`, ... from lib/feed-ads) show the
 * Work with us card: the first, then every third (a slot comes every 4 posts, so
 * about one card per 12 posts, after the first few listings).
 */
function workWithUsSlot(key: string): boolean {
  const n = Number(key.replace("ad-", ""))
  return Number.isInteger(n) && n % 3 === 0
}

export default function Home() {
  const scrollRestoredRef = useRef(false)

  // What the last visit this session left behind, read once: Strict Mode's
  // remount in development saves over it before the restore effect runs.
  const [savedState] = useState(() => (typeof window === 'undefined' ? null : getPageState(HOME_PATH)))
  const [activeTab, setActiveTab] = useState<TabType>(
    () => (savedState?.state?.activeTab as TabType) || 'all',
  )
  // The browse category picked on each per-type tab (lib/categories). For
  // You has none: picking one there opens search across every type.
  const [categoryByTab, setCategoryByTab] = useState<Partial<Record<TabType, string>>>(
    () => (savedState?.state?.categoryByTab as Partial<Record<TabType, string>>) ?? {},
  )
  const activeCategory = activeTab === 'all' ? null : categoryByTab[activeTab] ?? null
  const [pickerOpen, setPickerOpen] = useState(false)
  const router = useRouter()
  const [initialFeed] = useState<{ items: any[], lastId: string | null } | null>(() => {
    const s = savedState
    const tab = (s?.state?.activeTab as TabType) || 'all'
    const savedCategory = tab === 'all' ? null : (s?.state?.categoryByTab as Record<string, string> | undefined)?.[tab]
    const savedKey = savedCategory ? `home_${tab}_${savedCategory}` : `home_${tab}`
    // Prefer page-state restore (exact tab + scroll). For "all" tab don't use content cache here so
    // signed-in users never get anonymous cached feed as initial state; they'll get recommendations from API.
    if (s?.feed && s.feed.storageKey === savedKey) {
      return { items: (s.feed.items || []) as any[], lastId: s.feed.lastId ?? null }
    }
    // The shared per-type cache is not used as a seed: it holds pages in the
    // API's order, and the tabs score and draw each page as it is fetched.
    // `fetchHomeListPage` still reads that cache, so the first page is instant.
    return null
  })
  const restoredFromCacheRef = useRef(Boolean(initialFeed?.items?.length))
  const [promotedFeed, setPromotedFeed] = useState<PromotedFeedItem[]>([])
  const { user, normalizedUser, isAuthenticated, isLoading: authLoading } = useAuth()

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL

  // The picked country, as a name, or null for auto / anywhere — for display.
  // Picking one reloads the page, so it is settled for the life of the page.
  const { selection: viewingSelection } = useViewingCountry()
  const countryName = useMemo(() => viewingCountryName(viewingSelection), [viewingSelection])

  // Storage key based on active tab
  const storageKey = useMemo(
    () => (activeCategory ? `home_${activeTab}_${activeCategory}` : `home_${activeTab}`),
    [activeTab, activeCategory],
  )

  // Fetch function for "all" tab (personalized unified recommendations or anonymous
  // public feed). Lives in lib/for-you-feed so the background prefetcher warms the
  // exact same page into the exact same cache.
  const fetchAllContent = useCallback(
    (lastId: string | null) =>
      fetchForYouPage({
        backendUrl,
        userId: isAuthenticated && user ? user._id : null,
        normalizedUser,
        lastId,
      }),
    [backendUrl, isAuthenticated, user, normalizedUser],
  )

  // Assigned below, once the ranker exists; read only when a page is fetched.
  const rankForFeedRef = useRef<ReturnType<typeof usePersonalizedRanking>["rankForFeed"]>(
    (items) => items as never,
  )

  // Fetch function for individual content types (same lastId pagination as Opportunities/Jobs)
  const fetchContentByType = useCallback(
    async (type: HomeListType, cursorLastId: string | null, category: string | null = null) => {
      if (!backendUrl) {
        console.warn("Backend URL not configured")
        return { items: [], lastId: null, hasMore: false }
      }

      const token = isAuthenticated && user ? localStorage.getItem("accessToken") : null
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {}

      const page = await fetchHomeListPage({
        type,
        cursorLastId,
        backendUrl,
        headers,
        // Read from storage at call time, not from context: the provider only
        // loads the saved choice in an effect, after the first fetch can fire.
        viewingCountry: viewingCountryName(),
        query: category ? { filters: { cat: category } } : undefined,
      })

      // "Best for you", drawn rather than sorted: score the page for this
      // reader, then let the hub lottery order it by match and deadline from
      // this session's seed. Per page, because the cursor is the server's and
      // rows already on screen must not move when the next page lands. Same
      // seed, same order, so a re-run or cache read does not reshuffle; a
      // refresh mints a new seed and a new order.
      const scored = rankForFeedRef.current(page.items, {
        preserveOrder: true,
        dropExpired: false,
      }) as typeof page.items
      return {
        ...page,
        items: orderByDeadlineLottery(scored, {
          seed: deriveSeed(getFeedSessionSeed() ?? 0, "home", type, cursorLastId ?? "first"),
        }),
      }
    },
    [backendUrl, isAuthenticated, user],
  )

  // Single stable fetch for cursor pagination (same pattern as community page)
  const fetchFeedContent = useCallback(
    async (lastId: string | null) => {
      if (activeTab === 'all') {
        return fetchAllContent(lastId)
      }
      const typeMap: Record<TabType, HomeListType> = {
        all: "opportunities", // unused when activeTab is all
        opportunities: "opportunities",
        jobs: "jobs",
        events: "events",
        resources: "resources",
      }
      return fetchContentByType(typeMap[activeTab], lastId, activeCategory)
    },
    [activeTab, activeCategory, fetchAllContent, fetchContentByType]
  )

  // Signed-out visitors get the marketing landing page instead of the feed, so the
  // feed is only fetched once auth has resolved *and* there is someone to feed.
  const showLanding = !authLoading && !isAuthenticated

  // Use cursor pagination hook (stable fetchFunction like community page); session-restored feed when returning to page.
  // Defer first fetch until auth is ready so we call the correct endpoint and avoid double fetch.
  const {
    items: allContent,
    isLoading,
    isRefreshing,
    hasMore,
    loadMore,
    reset: resetContent,
    getLastId,
  } = useCursorPagination<any>({
    fetchFunction: fetchFeedContent,
    storageKey,
    resetOnMount: false,
    limit: 20,
    initialItems: initialFeed?.items,
    initialLastId: initialFeed?.lastId,
    // Resources are shelved by field (ResourcesBrowser) and load their own lists.
    enabled: !authLoading && isAuthenticated && activeTab !== 'resources',
  })

  // Use infinite scroll hook (same options as community page)
  const { sentinelRef, threshold } = useInfiniteScroll({
    hasMore,
    isLoading,
    onLoadMore: loadMore,
    itemsBeforeLoad: 5,
    estimatedItemHeight: 350,
  })

  // Reset when tab changes. Skipped on mount, where the pagination hook has
  // already fetched (or restored) the first page — running it there too would
  // throw away a restored feed and the scroll depth that goes with it.
  const fetchedTabRef = useRef(`${activeTab}|${activeCategory ?? ''}`)
  useEffect(() => {
    const key = `${activeTab}|${activeCategory ?? ''}`
    if (fetchedTabRef.current === key) return
    fetchedTabRef.current = key
    restoredFromCacheRef.current = false
    resetContent()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: run only when tab or category changes
  }, [activeTab, activeCategory])

  const pickCategory = useCallback(
    (id: string | null) => {
      if (activeTab === 'all') {
        // For You is ranked across every type, so a category there is a
        // search across every type.
        if (id) router.push(`/search?cat=${encodeURIComponent(id)}`)
        return
      }
      setCategoryByTab((current) => {
        const next = { ...current }
        if (id) next[activeTab] = id
        else delete next[activeTab]
        return next
      })
      window.scrollTo({ top: 0 })
    },
    [activeTab, router],
  )

  // Reset feed only when user actually logs in/out, not when auth first settles (avoids double fetch with enabled defer)
  const prevAuthRef = useRef<boolean | undefined>(undefined)
  useEffect(() => {
    if (authLoading) return
    if (prevAuthRef.current !== undefined && prevAuthRef.current !== isAuthenticated) {
      resetContent()
    }
    prevAuthRef.current = isAuthenticated
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only run when auth state changes
  }, [isAuthenticated, authLoading])

  // Save tab, feed and scroll when leaving home, so coming back from a listing
  // lands on the same tab at the same depth (session-scoped; works for all users).
  useSavePageStateOnLeave(HOME_PATH, () => ({
    state: { activeTab, categoryByTab },
    feed: {
      storageKey,
      items: allContent,
      lastId: getLastId?.() ?? null,
    },
  }))

  // Restore scroll only for cache/session-restored feed, never for API-only initial loads.
  useEffect(() => {
    if (scrollRestoredRef.current) return
    if (!restoredFromCacheRef.current) return
    const s = savedState
    if (!s?.feed || s.feed.storageKey !== storageKey) return
    const scrollY = s?.scrollY
    if (typeof scrollY !== 'number' || scrollY <= 0 || allContent.length === 0) return
    // Wait for content to be in DOM and laid out (double rAF + brief delay for list layout)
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
  }, [allContent.length, storageKey, savedState])

  // Defer promoted feed until after main feed has priority (next tick) to avoid competing for bandwidth
  useEffect(() => {
    if (!backendUrl) return
    const id = setTimeout(() => {
      // The token is optional but worth sending: with it the rail ranks each
      // promotion against this reader's profile instead of serving everyone the
      // same draw. Without it the endpoint still answers, unpersonalised.
      const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null
      const headers: HeadersInit = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      // Same seed the main feed uses, so the promoted draw is stable for the
      // length of a browsing session and redrawn on refresh — matching how the
      // organic order behaves rather than reshuffling under the reader.
      fetch(withViewingCountryParam(`${backendUrl}/api/promoted/feed?limit=20&seed=${getFeedSessionSeed()}`), { headers })
        .then((res) => (res.ok ? res.json() : { success: false }))
        .then((data) => {
          if (data?.success && Array.isArray(data?.data?.feed)) {
            setPromotedFeed(data.data.feed)
          }
        })
        .catch(() => {})
    }, 0)
    return () => clearTimeout(id)
  }, [backendUrl])

  /**
   * Score the For You rows with the shared ranker.
   *
   * The unified endpoint sends its own score, and this used to be rendered
   * straight onto the card as "N% match". The detail page never saw that number
   * — it scores the listing with `lib/ranking`, which weighs the server score
   * as one signal among location, language, deadline, freshness, engagement and
   * the reader's own tracker history. So one listing could sit in the feed at
   * "100% match" and open at 61, two systems disagreeing about the same thing.
   *
   * Running the same scorer here makes the card and the "Why you're seeing
   * this" panel one number with one explanation behind it. The server's score
   * is not discarded: it arrives on the row and is read as the `baseScore`
   * signal, so this refines the backend rather than overriding it.
   *
   * `preserveOrder` because the sequence is decided server-side over the whole
   * candidate pool and held stable by `feedSeed`; only the score is added here.
   * `dropExpired` stays off so the feed keeps showing closed listings with
   * their "Application Closed" state instead of silently shedding rows.
   *
   * The per-type tabs are scored too, at fetch time in `fetchContentByType`,
   * where the score also drives their order.
   */
  const rankingProfile = useMemo(
    () => rankingProfileFrom(normalizedUser),
    [normalizedUser],
  )
  const { rankForFeed } = usePersonalizedRanking(rankingProfile)
  // The per-type fetcher scores through this, so it stays stable while the
  // profile and location settle — a new fetcher identity would reset the list.
  rankForFeedRef.current = rankForFeed

  /**
   * The seed this browsing session draws with, read once.
   *
   * Held in a memo rather than called inline so every consumer below sees the
   * same number for the life of the page: `getFeedSessionSeed` mints on first
   * call, and a re-render that re-read it after a sessionStorage failure would
   * otherwise re-route listings mid-scroll.
   */
  const feedSessionSeed = useMemo(() => getFeedSessionSeed(), [])

  const rankedContent = useMemo(() => {
    // The per-type tabs were scored and drawn per page as they were fetched,
    // so only the extreme lead is left — the promise is about every feed the
    // reader can open, not only For You.
    if (activeTab !== 'all') {
      return leadWithExtreme(allContent, {
        isExtreme: isExtremePromotion,
        sessionSeed: feedSessionSeed,
      })
    }

    const scored = rankForFeed(allContent as Record<string, unknown>[], {
      preserveOrder: true,
      dropExpired: false,
    })

    // Nothing is withheld from the feed any more. This used to filter out an
    // extreme campaign whose session coin came up "sponsored", handing it to
    // the rail instead — which meant half of all loads opened with no extreme
    // placement at all. The coin now only decides whether the rail carries the
    // listing *as well*; see `railCarries` in `lib/promotion-placement`.
    //
    // `preserveOrder` above keeps the server's sequence, and the server does
    // lead with the extreme item — but only inside `scatterRank`, and only
    // when the campaign made it into that page's promoted pool. Stating it
    // here instead of trusting that is what makes "always first" true rather
    // than probable.
    const led = leadWithExtreme(scored, {
      isExtreme: isExtremePromotion,
      sessionSeed: feedSessionSeed,
    })

    return enforcePromotedCaps(led, {
      isPromoted,
      isExtreme: isExtremePromotion,
      maxExtreme: MAX_EXTREME_IN_FEED_TOP,
      maxPromoted: MAX_PROMOTED_IN_FEED_TOP,
    })
  }, [activeTab, rankForFeed, allContent, feedSessionSeed])

  /**
   * The promoted rail: deduped against the feed, then scored like every other
   * card.
   *
   * Deduped because the recommendation feed flags and boosts promoted items
   * itself and the orderer pulls them toward the top — so a promotion could be
   * drawn once as a ranked card near the top and again as a sponsored slot a
   * few rows below. The same listing twice, both labelled "Sponsored", is worse
   * for the reader than either alone and wastes an impression.
   *
   * Scored because a sponsored card used to be the one card in the feed that
   * showed no "% match" at all. The rail comes from `/api/promoted/feed`, which
   * bypasses the client re-rank the rest of the feed goes through, so
   * `item.score` was undefined and the card simply omitted the match line.
   * Running it through the same `rankForFeed` gives these cards the reader's
   * genuine glow score on identical terms to their organic neighbours — and
   * because the rows now carry `promotion.liftFraction`, `applyPromotionLift`
   * inside the ranker raises that score by exactly what the promotion bought.
   * Gap-closing, so it can only ever move the score up.
   *
   * `preserveOrder` keeps the server's weighted draw — that order is the
   * promotion pacing and rotation, and re-sorting by score here would throw it
   * away.
   */
  const promotedRail = useMemo(() => {
    const onScreen = new Set(
      (rankedContent as { _id?: string }[]).map((item) => item?._id).filter(Boolean),
    )
    // The dedupe holds for every tier but one. An extreme campaign leads the
    // feed on every load, so deduping against the feed would take it off the
    // rail permanently and the tier would be single-surface in practice. On
    // the sessions its coin picks the rail, it is carried here too — the one
    // deliberate duplicate on screen, and what "dual-surface" is sold as.
    const unseen = promotedFeed.filter(
      (item) =>
        !onScreen.has(item._id) ||
        railCarries(item, feedSessionSeed, isExtremePromotion),
    )
    if (unseen.length === 0) return unseen

    const scored = rankForFeed(unseen as unknown as Record<string, unknown>[], {
      preserveOrder: true,
      dropExpired: false,
    }) as unknown as typeof promotedFeed

    // No combined cap here: everything in the rail is paid by definition, so
    // the only question is how much of it one tier may hold.
    return enforcePromotedCaps(scored, {
      isPromoted,
      isExtreme: isExtremePromotion,
      maxExtreme: MAX_EXTREME_IN_SPONSORED_TOP,
    })
  }, [promotedFeed, rankedContent, rankForFeed, feedSessionSeed])

  const getCurrentItems = () => {
    return allContent
  }

  // True only while there is nothing on screen yet: auth is still resolving (the first
  // fetch is deliberately deferred until then), or the first page / a tab switch is in
  // flight. Paging in more items keeps the existing cards visible and uses the "loading
  // more" skeletons below the sentinel instead, so this stays false there.
  const feedLoading = authLoading || ((isLoading || isRefreshing) && allContent.length === 0)

  // The tab bar is position:fixed (always on screen, like the bottom nav), so it no
  // longer occupies space. Reserve exactly what it covers: its height minus whatever
  // layout padding already sits above the feed, measured rather than hard-coded so
  // safe-area insets and tab wrapping stay correct.
  const tabBarRef = useRef<HTMLDivElement>(null)
  const spacerRef = useRef<HTMLDivElement>(null)
  const [tabBarOffset, setTabBarOffset] = useState(0)

  useEffect(() => {
    const bar = tabBarRef.current
    const spacer = spacerRef.current
    if (!bar || !spacer) return

    const measure = () => {
      // A spacer's own height never moves its own top edge, so this stays stable.
      const contentTop = spacer.getBoundingClientRect().top + window.scrollY
      setTabBarOffset(Math.max(0, Math.round(bar.offsetHeight - contentTop)))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  // Feed cards actually seen, for the stories-vs-feed comparison (hooks/use-feed-seen).
  const feedRef = useRef<HTMLDivElement>(null)
  useFeedSeen(feedRef, isAuthenticated && !showLanding)

  // Placed after every hook so the hook order stays identical on both branches.
  if (showLanding) return <LandingPage />

  return (
    <PageShell
      fullWidth
      className="relative font-sans"
    >
      {/* Tab bar: fixed to the viewport so it never leaves the screen, the same way the
          bottom nav behaves. `left` follows the content column (0 on mobile, sidebar
          width on desktop) so it never covers the sidebar. */}
      <div
        ref={tabBarRef}
        className="fixed right-0 top-0 z-40 border-b border-border bg-up-bar px-4 pt-[max(0.5rem,env(safe-area-inset-top)+0.5rem)] pb-2.5 backdrop-blur-xl transition-[left] duration-300 ease-in-out sm:px-6 lg:px-8"
        style={{ left: 'var(--app-content-left, 0px)' }}
      >
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <TabStrip
              tabs={tabs.map((tab) => ({
                id: tab.id,
                label: tab.label,
                icon: tabIcons[tab.id],
              }))}
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as TabType)}
            />
          </div>
          {/* The country the feed is ranked for moved to Settings → Feed & stories
              (Nov 2026). The bar holds the tabs and the category picker. */}
          <CategoryPicker
            feed={activeTab === 'all' ? 'all' : activeTab}
            value={activeCategory}
            onChange={pickCategory}
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            compact
          />
          {/* Phones only: desktop has the Notifications row in the sidebar. */}
          {isAuthenticated ? <NotificationBell className="-mr-1.5 lg:hidden" /> : null}
        </div>
      </div>

      {/* Holds open the space the fixed bar would otherwise overlap. */}
      <div ref={spacerRef} aria-hidden style={{ height: tabBarOffset }} />

      {/* Feed Content */}
      <div ref={feedRef} className="mx-auto max-w-2xl pb-[max(5rem,env(safe-area-inset-bottom)+4.5rem)] pt-4 sm:pb-10 sm:pt-6">
        {/* Today's stories, before anything else, like the top of Instagram. */}
        <StoriesRail className="mb-5" />

        {/* The greeting used to be a full emphasised card pushing the first result below the
            fold. It says the same thing in one line, and reserves its own height so the feed
            never shifts when it swaps in. */}
        {activeTab === "all" && (
          <div className="mb-5 min-h-[2.75rem]">
            {feedLoading ? (
              <div className="animate-pulse space-y-2" aria-hidden>
                <div className="h-5 w-40 rounded-full bg-up-fill" />
                <div className="h-3 w-56 max-w-full rounded-full bg-up-hairline" />
              </div>
            ) : allContent.length > 0 || !isAuthenticated ? (
              <>
                <h1 className="font-display text-xl font-bold leading-tight text-foreground sm:text-[22px]">
                  {isAuthenticated
                    ? `Hey${user?.firstName ? `, ${user.firstName}` : ""}`
                    : "Discover opportunities"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isAuthenticated
                    ? "Picks to help you glow up."
                    : "Sign in to get personalised recommendations."}
                </p>
              </>
            ) : null}
          </div>
        )}

        {activeTab === "all" && allContent.length > 0 ? (
          <div className="w-full max-w-full space-y-3">
            {isAuthenticated && <ProfileStrengthStrip />}
            {buildFeedWithSponsored(rankedContent, promotedRail, { postsBetween: 4 }).map((item, i) =>
              item.type === "post" ? (
                i === 3 ? (
                  <Fragment key={item.post._id}>
                    {/* One profile question a day, after the first few listings. */}
                    <ProfileQuestionCard />
                    <FeedCard item={item.post} />
                  </Fragment>
                ) : i === 9 && isAuthenticated ? (
                  <Fragment key={item.post._id}>
                    {/* The weekly goal sits mid-scroll: the top of the feed is for promotions. */}
                    <WeeklyGoalCard />
                    <FeedCard item={item.post} />
                  </Fragment>
                ) : (
                  <FeedCard key={item.post._id} item={item.post} />
                )
              ) : item.kind === "ad" && workWithUsSlot(item.key) ? (
                // Empty sponsored slots take turns showing UP's own Work with us card.
                <WorkWithUsFeedCard key={item.key} index={Number(item.key.replace("ad-", "")) / 3} />
              ) : (
                <FeedSponsoredSlot
                  key={item.key}
                  kind={item.kind}
                  content={item.kind === "promoted" ? item.content : undefined}
                />
              )
            )}
          </div>
        ) : activeTab === "resources" ? (
          // Shelves by field, like playlists; a field opens as a compact list.
          <ResourcesBrowser category={activeCategory} onCategory={pickCategory} />
        ) : (
          <FeedContainer
            items={getCurrentItems()}
            loading={feedLoading}
            loadingMessage={
              activeTab === "all" ? "Loading your feed…" : `Loading ${activeTab}…`
            }
            emptyMessage={
              activeCategory
                ? `No ${activeTab} in ${getCategory(activeCategory)?.label ?? 'this category'} right now. Try another category.`
                :
              countryName && isAuthenticated
                ? `No listings available for ${countryName} for now. Change the country in Settings → Feed & stories.`
                : activeTab === "all"
                  ? (isAuthenticated ? "No content available yet. Check back soon!" : "Sign in to get personalized recommendations.")
                  : `No ${activeTab} found. Try another category!`
            }
          />
        )}
        <CategoryTour enabled={!feedLoading} onShowMe={() => setPickerOpen(true)} />

        {/* Infinite scroll sentinel */}
        <div
          ref={sentinelRef}
          style={{
            height: "1px",
            width: "100%",
            marginTop: `${threshold}px`,
          }}
        />

        {/* Loading more: show skeleton cards */}
        {activeTab !== "resources" && isLoading && allContent.length > 0 && (
          <div className="space-y-3 pt-3">
            <FeedCardSkeleton />
            <FeedCardSkeleton />
          </div>
        )}

        {/* End of feed message */}
        {activeTab !== "resources" && !hasMore && allContent.length > 0 && (
          <div className="py-10 text-center text-sm text-muted-foreground">
            You&apos;ve reached the end
          </div>
        )}
      </div>

      {/* Floating "Work with us" pill, the same one the landing page carries. */}
      <WorkWithUsFab placement="app" />
    </PageShell>
  )
}
