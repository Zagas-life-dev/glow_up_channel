"use client"

/**
 * One page of a public hub list (/opportunities, /jobs, /events, /resources).
 *
 * Same public list APIs and same cursor contract the home tabs use — no auth
 * header, no recommendation endpoint, nothing personalized:
 *   - First page: GET /api/{type}?limit=20
 *   - Load more:  GET /api/{type}?limit=20&lastId={last item _id}
 *
 * What this adds on top of `fetchHomeListPage` is the hub ordering: each page
 * is redrawn by `orderByDeadlineLottery` as it arrives, so the soonest
 * deadlines lead and the order differs on every refresh.
 *
 * Reordering here is safe for pagination because the cursor never comes from
 * the displayed array — `lastId` is whatever the server called the last row of
 * the page in *its* ordering, and it is passed straight back on the next
 * request. Shuffling what we render cannot move it.
 */

import {
  getContentCache,
  setContentCache,
  type ContentCacheType,
} from "@/lib/content-cache-session"
import {
  fetchHomeListPage,
  HOME_LIST_PAGE_SIZE,
  type HomeListItem,
  type HomeListPageResult,
  type HomeListType,
} from "@/lib/fetch-home-list-page"
import { deriveSeed, orderByDeadlineLottery } from "@/lib/public-hub-order"
import { isExtremePromotion, isPromoted } from "@/lib/promotion-boost"
import { rankByRelevance, understandQuery } from "@/lib/search/fuzzy"
import {
  MAX_EXTREME_IN_FEED_TOP,
  MAX_PROMOTED_IN_FEED_TOP,
  enforcePromotedCaps,
  leadWithExtreme,
} from "@/lib/promotion-placement"

export { HOME_LIST_PAGE_SIZE as HUB_PAGE_SIZE }
export type { HomeListItem, HomeListPageResult, HomeListType }

const HUB_CACHE_KEY: Record<HomeListType, ContentCacheType> = {
  opportunities: "hub_opportunities",
  events: "hub_events",
  jobs: "hub_jobs",
  resources: "hub_resources",
}

export interface FetchPublicHubPageParams {
  type: HomeListType
  /** null for the first page; otherwise the `lastId` the API returned. */
  cursorLastId: string | null
  backendUrl: string
  /** Keyword search. When set, results are left in the API's own order. */
  search?: string
  /**
   * This browsing session's shuffle seed, from `getFeedSessionSeed()`. Null
   * during SSR, where nothing is rendered from this anyway.
   */
  sessionSeed: number | null
  /**
   * Scores a page for the reader (`rankForFeed` with `preserveOrder`). The
   * score feeds the lottery's match weight, so the best matches lead. Omitted,
   * the page is drawn on time alone.
   */
  score?: (items: HomeListItem[]) => HomeListItem[]
  /**
   * The picked country, a name. Limits the page to that country plus Global
   * listings, the same rule as the home feed.
   */
  viewingCountry?: string | null
  /** A browse category id (lib/categories); narrows the list to it. */
  category?: string | null
}

export async function fetchPublicHubPage({
  type,
  cursorLastId,
  backendUrl,
  search,
  sessionSeed,
  score,
  viewingCountry = null,
  category = null,
}: FetchPublicHubPageParams): Promise<HomeListPageResult> {
  const searchTerm = search?.trim() ?? ""
  const isSearching = Boolean(searchTerm)
  // Typos fixed and similar words added; see lib/search/fuzzy.
  const understood = isSearching ? understandQuery(searchTerm) : null
  // A category is a different list from the cached unfiltered one.
  const isNarrowed = isSearching || Boolean(category)
  const isFirstPage = !cursorLastId
  const cacheKey = HUB_CACHE_KEY[type]

  // Back-navigation and tab restores read the cached page rather than
  // refetching it. The cache holds the page as the API sent it, and it is
  // scored and drawn again below on every read: the seed is the same, so the
  // order is too — but a page warmed by the background prefetcher, which has no
  // reader to score for, still gets "best for you" once the hub reads it.
  // A refresh mints a new boot id, which drops these entries and the seed with
  // them — that is what makes every refresh a new order.
  let page: HomeListPageResult | null = null
  if (isFirstPage && !isNarrowed) {
    const cached = getContentCache<HomeListItem>(cacheKey)
    if (cached?.items?.length) {
      page = {
        items: cached.items,
        lastId: cached.lastId,
        hasMore: cached.hasMore ?? true,
      }
    }
  }

  const cameFromCache = page !== null
  page ??= await fetchHomeListPage({
    type,
    cursorLastId,
    backendUrl,
    query: isNarrowed
      ? { search: understood?.apiSearch, filters: category ? { cat: category } : undefined }
      : undefined,
    cache: false,
    throwOnError: true,
    viewingCountry,
  })

  // Scored for search too: the card shows the match either way. Only the
  // ordering below is skipped for a search.
  const scored = score ? score(page.items) : page.items

  // Search results keep the API's ordering. Someone who typed a query is
  // looking for specific listings, and reshuffling matches under them would
  // make the same search look broken twice in a row.
  const ordered = understood
    ? rankByRelevance(scored, understood)
    : orderByDeadlineLottery(scored, {
        seed: deriveSeed(sessionSeed ?? 0, type, cursorLastId ?? "first"),
      })

  // The caps govern the top of the list, so they belong to the first page and
  // nowhere else. Applying them per page would also throttle paid placement at
  // the head of page four, which is not what they are for — and the ordinary
  // promoted share already keeps density modest down there.
  //
  // The extreme lead belongs to the first page for the same reason, and has to
  // be stated here rather than left to `orderByDeadlineLottery`: that draws the
  // promoted pool at `promotedLeadBias` odds and then picks *which* promoted
  // listing by weight, so an extreme campaign sharing the page with ordinary
  // promotions had no better than a good chance at the top row. A search is
  // left alone — someone who typed a query is looking for something specific,
  // and leading with an advert instead is the one place this would read as
  // broken rather than paid.
  const items =
    isFirstPage && !isSearching
      ? enforcePromotedCaps(
          leadWithExtreme(ordered, { isExtreme: isExtremePromotion, sessionSeed }),
          {
            isPromoted,
            isExtreme: isExtremePromotion,
            maxExtreme: MAX_EXTREME_IN_FEED_TOP,
            maxPromoted: MAX_PROMOTED_IN_FEED_TOP,
          },
        )
      : ordered

  const result: HomeListPageResult = { ...page, items }

  if (isFirstPage && !isNarrowed && !cameFromCache && page.items.length > 0) {
    setContentCache(cacheKey, {
      items: page.items,
      lastId: result.lastId,
      hasMore: result.hasMore,
    })
  }

  return result
}
