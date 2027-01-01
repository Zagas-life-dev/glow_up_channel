"use client"

import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from "react"
import { ProfileQuestionCard, ProfileStrengthStrip } from "@/components/profile-question-card"
import Link from "next/link"
import { lastReaderId, useAuth } from "@/lib/auth-context"
import { getPageState } from "@/lib/page-state-session"
import { useSavePageStateOnLeave } from "@/hooks/use-save-page-state-on-leave"
import { getFeedSessionSeed } from "@/lib/feed-session-seed"
import { KEEP_PLACE_MS, resumePlace, savePlace, startFresh, stillKept } from "@/lib/reel-place"
import { fetchForYouPage } from "@/lib/for-you-feed"
import WorkWithUsFab from "@/components/landing/work-with-us-fab"
import WorkWithUsFeedCard from "@/components/work-with-us-feed-card"
import { isExtremePromotion, isPromoted } from "@/lib/promotion-boost"
import {
  MAX_EXTREME_IN_FEED_TOP,
  MAX_EXTREME_IN_SPONSORED_TOP,
  MAX_PROMOTED_IN_FEED_TOP,
  enforcePromotedCaps,
  leadWithExtreme,
  railCarries,
} from "@/lib/promotion-placement"
import FeedCard from "@/components/feed-card"
import FeedSponsoredSlot from "@/components/feed-sponsored-slot"
import { buildFeedWithSponsored } from "@/lib/feed-ads"
import { cn } from "@/lib/utils"
import { useCursorPagination } from "@/hooks/use-cursor-pagination"
import {
  rankingProfileFrom,
  usePersonalizedRanking,
} from "@/hooks/use-personalized-ranking"
import { PageShell } from "@/components/layout/page-shell"
import { FeedHeader, type FeedHeaderHandle, type FeedHeaderSize } from "@/components/feed/feed-header"
import { EMPTY_SEARCH, FeedSearchBar, FeedSearchButton, type FeedSearchState } from "@/components/feed/feed-search"
import { ShelfFeed } from "@/components/feed/shelf-feed"
import { REEL_ASIDE, placeOf, ReelFeed, ReelFrame, ReelSkeleton, type Reel } from "@/components/feed/reel-feed"
import type { Listing } from "@/lib/feed-shelves"
import { storiesShrink, type FeedId } from "@/lib/home-feeds"
import { createReelPhotoPicker } from "@/lib/reel-photo"
import { useFeedSeen } from "@/hooks/use-feed-seen"
import { useViewingCountry, viewingCountryName, withViewingCountryParam } from "@/lib/geo/viewing-country"
import LandingPage from "@/components/landing/landing-page"
import { WeeklyGoalCard } from "@/components/progress/weekly-goal-card"
import { CategoryPicker } from "@/components/categories/category-picker"
import { CategoryTour } from "@/components/categories/category-tour"
import { useRouter } from "next/navigation"

type TabType = FeedId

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

/** Slides for the cards that can turn out to be empty; an empty slide is dropped. */
function ProfileReel() {
  return (
    <div className={REEL_ASIDE}>
      <ProfileQuestionCard />
      <ProfileStrengthStrip />
    </div>
  )
}
function GoalReel() {
  return (
    <div className={REEL_ASIDE}>
      <WeeklyGoalCard />
    </div>
  )
}

export default function Home() {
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
  // Search on the per-type feeds: null while closed (components/feed/feed-search.tsx).
  const [search, setSearch] = useState<FeedSearchState | null>(() => (savedState?.state?.search as FeedSearchState | null) ?? null)
  // Where the reader left For You: earlier in this visit, or the last hour on this device
  // (lib/reel-place). Away longer than that, and it opens as a new shuffle.
  const [initialFeed] = useState<{ items: any[], lastId: string | null, reel: string[] } | null>(() => {
    if (typeof window === 'undefined') return null
    const owner = lastReaderId()
    const feed = savedState?.feed
    const left = savedState?.state
    // An empty one is not worth restoring: it was left before it loaded, and restoring it
    // would skip the first fetch and show "Nothing here yet".
    if (feed?.items?.length && feed.storageKey === 'home_all' && left?.owner === owner && stillKept(left?.at)) {
      return { items: feed.items as any[], lastId: feed.lastId ?? null, reel: (left?.reel as string[] | undefined) ?? [] }
    }
    const place = resumePlace(owner, viewingCountryName())
    if (place) return place
    if (left?.at && !stillKept(left.at)) startFresh()
    return null
  })
  // Where the reader left a shelf feed; For You remembers its reel instead.
  const [restoreY, setRestoreY] = useState<number | null>(
    () => (savedState?.state?.activeTab && savedState.state.activeTab !== 'all' && savedState.scrollY ? savedState.scrollY : null),
  )
  const [promotedFeed, setPromotedFeed] = useState<PromotedFeedItem[]>([])
  const { user, normalizedUser, isAuthenticated, isLoading: authLoading } = useAuth()

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL

  // The picked country, as a name, or null for auto / anywhere — for display.
  // Picking one reloads the page, so it is settled for the life of the page.
  const { selection: viewingSelection } = useViewingCountry()
  const countryName = useMemo(() => viewingCountryName(viewingSelection), [viewingSelection])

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
    fetchFunction: fetchAllContent,
    storageKey: 'home_all',
    resetOnMount: false,
    limit: 20,
    initialItems: initialFeed?.items,
    initialLastId: initialFeed?.lastId,
    // The other feeds are shelves and load their own lists (hooks/use-feed-pool.ts).
    enabled: !authLoading && isAuthenticated && activeTab === 'all',
  })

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
      setSearch(null)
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
  // For You scrolls its own container, so it saves the reel on screen instead.
  const reelKeyRef = useRef<string | null>(initialFeed?.reel[0] ?? null)
  const [startReel, setStartReel] = useState<string[]>(initialFeed?.reel ?? [])
  const reelsRef = useRef<Reel[]>([])
  useSavePageStateOnLeave(HOME_PATH, () => ({
    state: { activeTab, categoryByTab, search, reel: placeOf(reelsRef.current, reelKeyRef.current), owner: user?._id ?? null, at: Date.now() },
    feed: {
      storageKey: 'home_all',
      items: allContent,
      lastId: getLastId?.() ?? null,
    },
  }))

  // The same place, kept on the device: a phone can close UP the moment another app opens.
  const [visit, setVisit] = useState(0)
  const keepPlaceRef = useRef<() => void>(() => {})
  const freshRef = useRef<() => void>(() => {})
  useEffect(() => {
    keepPlaceRef.current = () => {
      if (!user || allContent.length === 0) return
      savePlace({ owner: user._id, country: countryName, reel: placeOf(reelsRef.current, reelKeyRef.current), items: allContent, lastId: getLastId() })
    }
    freshRef.current = () => {
      if (!user || allContent.length === 0) return
      startFresh()
      reelKeyRef.current = null
      setStartReel([])
      setVisit((n) => n + 1)
      resetContent()
    }
  })
  useEffect(() => {
    let hiddenAt: number | null = null
    const keep = () => keepPlaceRef.current()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        keep()
      } else {
        // Left open in the background for longer than a place is kept: a new shuffle.
        if (hiddenAt !== null && Date.now() - hiddenAt > KEEP_PLACE_MS) freshRef.current()
        hiddenAt = null
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', keep)
    return () => {
      keep()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', keep)
    }
  }, [])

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
  }, [backendUrl, visit])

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
   * The shelves on the other feeds score through this too (components/feed/shelf-feed.tsx).
   */
  const rankingProfile = useMemo(
    () => rankingProfileFrom(normalizedUser),
    [normalizedUser],
  )
  const { rankForFeed } = usePersonalizedRanking(rankingProfile)
  const rankShelves = useCallback(
    (items: Listing[]) => rankForFeed(items, { preserveOrder: true, dropExpired: false }) as Listing[],
    [rankForFeed],
  )


  /**
   * The seed this browsing session draws with, read once.
   *
   * Held in a memo rather than called inline so every consumer below sees the
   * same number for the life of the page: `getFeedSessionSeed` mints on first
   * call, and a re-render that re-read it after a sessionStorage failure would
   * otherwise re-route listings mid-scroll. `visit` moves on when For You is
   * drawn afresh.
   */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const feedSessionSeed = useMemo(() => getFeedSessionSeed(), [visit])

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

  /** For You, one full-screen slide each (components/feed/reel-feed.tsx). */
  const reels = useMemo<Reel[]>(() => {
    if (activeTab !== 'all') return []
    const photoFor = createReelPhotoPicker()
    return buildFeedWithSponsored(rankedContent, promotedRail, { postsBetween: 4 }).flatMap((item, i): Reel[] => {
      if (item.type !== "post") {
        if (item.kind === "ad") {
          // Empty sponsored slots take turns showing UP's own Work with us card.
          return workWithUsSlot(item.key)
            ? [{ key: item.key, aside: true, node: <div className={REEL_ASIDE}><WorkWithUsFeedCard index={Number(item.key.replace("ad-", "")) / 3} /></div> }]
            : []
        }
        return [{ key: item.key, aside: true, node: <FeedSponsoredSlot kind="promoted" content={item.content} variant="reel" photo={photoFor(item.content)} /> }]
      }
      const listing: Reel = { key: item.post._id, node: <FeedCard item={item.post} variant="reel" photo={photoFor(item.post)} /> }
      // One profile question a day, after the first few listings.
      if (i === 3) return [{ key: "profile", aside: true, node: <ProfileReel /> }, listing]
      // The weekly goal sits mid-scroll: the top of the feed is for promotions.
      if (i === 9 && isAuthenticated) return [{ key: "goal", aside: true, node: <GoalReel /> }, listing]
      return [listing]
    })
  }, [activeTab, rankedContent, promotedRail, isAuthenticated])
  useLayoutEffect(() => {
    // Kept while another feed is open, to know where For You was left.
    if (reels.length > 0) reelsRef.current = reels
  }, [reels])

  // True only while there is nothing on screen yet: auth is still resolving (the first
  // fetch is deliberately deferred until then), or the first page / a tab switch is in
  // flight. Paging in more items keeps the existing cards visible and uses the "loading
  // more" skeletons below the sentinel instead, so this stays false there.
  const feedLoading = authLoading || ((isLoading || isRefreshing || hasMore) && allContent.length === 0)

  const showReels = activeTab === 'all' && (feedLoading || allContent.length > 0)

  // The header is fixed. Pages under it reserve its full height, stories and all, so
  // shrinking the stories never moves the feed.
  const [headerSize, setHeaderSize] = useState<FeedHeaderSize>({ bar: 0, stories: 0 })

  // Stories: open at the top of a feed, shrinking into one small bubble as it scrolls, and
  // open again when the bubble is tapped, until the reader scrolls on. Search needs the
  // room: the stories step aside until it closes.
  const searching = activeTab !== 'all' && search !== null
  const headerRef = useRef<FeedHeaderHandle>(null)
  const [storiesOpen, setStoriesOpen] = useState(true)
  const scrollYRef = useRef(0)
  const storiesHeightRef = useRef(0)
  const storiesOpenedAtRef = useRef<number | null>(null)
  const searchingRef = useRef(searching)
  const placeStories = useCallback((ease = false) => {
    const amount = storiesShrink(scrollYRef.current, storiesHeightRef.current, storiesOpenedAtRef.current)
    if (amount === 1) storiesOpenedAtRef.current = null
    headerRef.current?.shrink(searchingRef.current ? 1 : amount, ease)
    setStoriesOpen(amount < 1)
  }, [])
  const onHeaderSize = useCallback((next: FeedHeaderSize) => {
    setHeaderSize((prev) => (prev.bar === next.bar && prev.stories === next.stories ? prev : next))
    if (storiesHeightRef.current === next.stories) return
    storiesHeightRef.current = next.stories
    placeStories()
  }, [placeStories])
  const onFeedScroll = useCallback((y: number) => {
    scrollYRef.current = y
    placeStories()
  }, [placeStories])
  const reopenStories = useCallback(() => {
    storiesOpenedAtRef.current = scrollYRef.current
    placeStories(true)
  }, [placeStories])
  useLayoutEffect(() => {
    if (searchingRef.current === searching) return
    searchingRef.current = searching
    placeStories(true)
  }, [searching, placeStories])
  useEffect(() => {
    // For You scrolls inside its reels and reports from there.
    if (activeTab === 'all') return
    const onScroll = () => onFeedScroll(window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [activeTab, onFeedScroll])

  const changeTab = useCallback(
    (id: TabType) => {
      window.scrollTo({ top: 0 })
      storiesOpenedAtRef.current = null
      // For You opens again where it was left.
      setStartReel(placeOf(reelsRef.current, reelKeyRef.current))
      setSearch(null)
      setRestoreY(null)
      scrollYRef.current = 0
      placeStories(true)
      setActiveTab(id)
    },
    [placeStories],
  )

  // The sentence drops down at the top of the feed, so that is where opening search goes.
  const openSearch = useCallback(() => {
    window.scrollTo({ top: 0 })
    setSearch(EMPTY_SEARCH)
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
      <FeedHeader
        handle={headerRef}
        active={activeTab}
        overReels={showReels}
        onChange={changeTab}
        open={storiesOpen && !searching}
        onOpen={() => {
          setSearch(null)
          reopenStories()
        }}
        onSize={onHeaderSize}
        search={
          searching && search ? (
            <FeedSearchBar
              feed={activeTab}
              text={search.text}
              onText={(text) => {
                setSearch({ ...search, text })
                window.scrollTo({ top: 0 })
              }}
              onClose={() => setSearch(null)}
            />
          ) : null
        }
        aside={
          activeTab === "all" ? (
            isAuthenticated && user?.firstName ? (
              <p className="truncate text-[13px] text-muted-foreground">Picks for {user.firstName}</p>
            ) : null
          ) : (
            // Not in the feed row any more, but the other feeds still filter by category.
            <div className="flex items-center gap-2">
              <FeedSearchButton feed={activeTab} onOpen={openSearch} />
              <CategoryPicker
                feed={activeTab}
                value={activeCategory}
                onChange={pickCategory}
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                compact
              />
            </div>
          )
        }
      />

      {/* Holds open the space the fixed header covers. */}
      <div
        aria-hidden
        className="transition-[height] duration-300 ease-out motion-reduce:transition-none"
        style={{ height: headerSize.bar + (searching ? 0 : headerSize.stories) }}
      />

      {/* Feed Content */}
      <div ref={feedRef} className="pb-[max(5rem,env(safe-area-inset-bottom)+4.5rem)] pt-4 sm:pb-10 sm:pt-6">
        {showReels ? (
          <ReelFrame size={headerSize} open={storiesOpen}>
            {feedLoading ? (
              <ReelSkeleton />
            ) : (
              <ReelFeed
                reels={reels}
                onScrollY={onFeedScroll}
                hasMore={hasMore}
                loading={isLoading}
                onLoadMore={loadMore}
                startAt={startReel}
                currentKeyRef={reelKeyRef}
              />
            )}
          </ReelFrame>
        ) : activeTab === "all" ? (
          <p className="py-16 text-center text-muted-foreground">
            {countryName
              ? `No listings available for ${countryName} for now. Change the country in Settings, then Feed & stories.`
              : "No content available yet. Check back soon!"}
          </p>
        ) : (
          <ShelfFeed
            key={activeTab}
            feed={activeTab}
            country={countryName}
            rank={rankShelves}
            category={activeCategory}
            onCategory={pickCategory}
            search={search}
            onSearch={setSearch}
            restoreY={restoreY}
          />
        )}
        <CategoryTour enabled={!authLoading && activeTab !== 'all'} onShowMe={() => setPickerOpen(true)} />
      </div>

      {/* Floating "Work with us" pill, the same one the landing page carries. For You has
          its own bar: the pill would cover the counts. */}
      {!showReels && <WorkWithUsFab placement="app" />}
    </PageShell>
  )
}
