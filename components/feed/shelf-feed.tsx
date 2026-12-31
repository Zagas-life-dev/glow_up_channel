"use client"

/**
 * The Opportunities, Jobs, Events and Resources feeds: one row per category.
 *
 *   the extreme promotion   always first
 *   Most seen now           the big numbers first, that is what pulls people in
 *   Closing this week       and then each category's best, for this reader
 *
 * "See all" opens a category as a grid that can be narrowed again. With search open the
 * sentence sits on top and pushes the shelves down; once it asks for something, a grid
 * of matches takes their place. Rules in lib/feed-shelves.ts.
 */

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  RiArrowRightLine,
  RiFireLine,
  RiMegaphoneLine,
  RiShakeHandsLine,
  RiTimeLine,
} from "react-icons/ri"
import { CategoryIcon } from "@/components/categories/category-picker"
import { EMPTY_SEARCH, FeedSentence, isSearching, type FeedSearchState } from "@/components/feed/feed-search"
import { LeadPromotion, ListingPoster, PosterSkeleton } from "@/components/feed/listing-poster"
import { BLEED, Chip, NO_BAR, Rank, Row, ShelfHead, ShelfHero, SortChips } from "@/components/feed/shelf-parts"
import { useFeedPool } from "@/hooks/use-feed-pool"
import { getCategory, inCategory, type CategoryFeed } from "@/lib/categories"
import {
  NOUN,
  buildShelves,
  categoryCounts,
  countOf,
  matchWords,
  narrowBy,
  searchListings,
  seenBy,
  shelfListings,
  shelfTitle,
  sortListings,
  spread,
  type Listing,
  type Shelf,
  type SortId,
} from "@/lib/feed-shelves"
import { photoOf } from "@/lib/reel-photo"
import { cn } from "@/lib/utils"

type Rank = (items: Listing[]) => Listing[]

function WorkWithUsTile({ feed }: { feed: CategoryFeed }) {
  return (
    <Link
      href="/work-with-us"
      className="flex aspect-[148/186] w-[148px] shrink-0 snap-start flex-col justify-between rounded-up-lg bg-up-orange p-3.5 font-display text-[16px] font-bold leading-[1.28] text-[#0B1233] md:w-[176px] xl:w-[204px]"
    >
      <span className="grid h-9 w-9 place-items-center rounded-full bg-[#0B1233] text-up-orange">
        <RiShakeHandsLine className="h-[18px] w-[18px]" aria-hidden />
      </span>
      Your {NOUN[feed]} could be here
      <span className="flex items-center gap-1 font-sans text-[13px]">
        Work with us <RiArrowRightLine className="h-4 w-4" aria-hidden />
      </span>
    </Link>
  )
}

function ShelfRow({ feed, shelf, now, onOpen, first }: { feed: CategoryFeed; shelf: Shelf; now: number; onOpen: () => void; first: boolean }) {
  const top = shelf.id === "top"
  const more = shelf.total - shelf.items.length
  return (
    <section className={cn("mt-6 md:mt-9", !first && "[contain-intrinsic-size:auto_330px] [content-visibility:auto]")}>
      <ShelfHead
        icon={top ? <RiFireLine aria-hidden /> : shelf.category ? <CategoryIcon category={shelf.category} /> : <RiTimeLine aria-hidden />}
        title={shelf.title}
        total={shelf.total}
        onOpen={onOpen}
      />
      <Row label={shelf.title}>
        {shelf.items.map((item, i) =>
          top ? (
            <div key={item._id} className="flex shrink-0 snap-start">
              <Rank
                n={i + 1}
                className={feed === "events" ? "pt-[46px] md:pt-[50px]" : feed === "resources" ? "pt-[66px] md:pt-[74px]" : "pt-[104px] md:pt-[118px] xl:pt-[152px]"}
              />
              <ListingPoster item={item} now={now} eager={i < 3} />
            </div>
          ) : (
            <ListingPoster key={item._id} item={item} now={now} />
          ),
        )}
        {top ? (
          <WorkWithUsTile feed={feed} />
        ) : more > 0 ? (
          <button
            type="button"
            onClick={onOpen}
            className={cn(
              "grid w-[104px] shrink-0 snap-start place-content-center justify-items-center gap-2.5 rounded-up-lg border-[1.5px] border-border text-[13px] font-bold text-foreground transition-colors hover:border-up-orange",
              feed === "events" ? "h-[132px] md:h-[155px] xl:h-[178px]" : feed === "resources" ? "h-[148px] md:h-[176px] xl:h-[204px]" : "h-[186px] md:h-[221px] xl:h-[256px]",
            )}
          >
            <span className="grid h-11 w-11 place-items-center rounded-full bg-up-solid text-up-on-solid">
              <RiArrowRightLine className="h-5 w-5" aria-hidden />
            </span>
            {more.toLocaleString("en-US")} more
          </button>
        ) : null}
      </Row>
    </section>
  )
}

const STEP = 24
/** How far each list was opened, so coming back from a listing finds it as it was left. */
const revealed = new Map<string, number>()

function Grid({ feed, items, now, listKey }: { feed: CategoryFeed; items: Listing[]; now: number; listKey: string }) {
  const [shown, setShown] = useState(() => revealed.get(listKey) ?? STEP)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = end.current
    if (!node || shown >= items.length) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        revealed.set(listKey, shown + STEP)
        setShown(shown + STEP)
      },
      { rootMargin: "800px 0px" },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [shown, items.length, listKey])
  return (
    <>
      <div
        className={cn(
          "grid gap-x-3 gap-y-5 md:gap-x-4 md:gap-y-7",
          feed === "events" ? "grid-cols-1 min-[520px]:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : "grid-cols-2 min-[520px]:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6",
        )}
      >
        {items.slice(0, shown).map((item, i) => (
          <ListingPoster key={item._id} item={item} now={now} fill eager={i < 4} />
        ))}
      </div>
      <div ref={end} className="h-px" />
    </>
  )
}

type SortChoice = SortId | "best"

function Sorts({ feed, sort, onSort, typed = false }: { feed: CategoryFeed; sort: SortChoice; onSort: (sort: SortChoice) => void; typed?: boolean }) {
  const options: [SortChoice, string][] = [
    ...(typed ? ([["best", "Best match"]] as [SortChoice, string][]) : []),
    ["seen", "Most seen"],
    ...(feed === "resources" ? [] : ([["soon", feed === "events" ? "Next up" : "Closing soon"]] as [SortChoice, string][])),
    ["new", "New"],
  ]
  return <SortChips options={options} sort={sort} onSort={onSort} />
}

/** One category, opened. */
function OpenShelf({ feed, items, id, now, onBack }: { feed: CategoryFeed; items: Listing[]; id: string; now: number; onBack: () => void }) {
  const [narrow, setNarrow] = useState("")
  const [sort, setSort] = useState<SortChoice>(id === "soon" ? "soon" : "seen")
  const all = useMemo(() => shelfListings(feed, items, id, now), [feed, items, id, now])
  const chips = useMemo(() => narrowBy(all, id), [all, id])
  const shown = useMemo(
    () => sortListings(narrow ? all.filter((item) => inCategory(item.canonicalTags, narrow)) : all, sort as SortId),
    [all, narrow, sort],
  )
  const title = shelfTitle(feed, id)
  const cover = useMemo(
    () => photoOf({ _id: id, title: getCategory(id)?.label ?? feed, type: NOUN[feed] }),
    [id, feed],
  )
  const seen = all.reduce((sum, item) => sum + seenBy(item), 0)
  return (
    <div>
      <ShelfHero
        title={title}
        line={`${countOf(feed, all.length)} · seen ${seen.toLocaleString("en-US")} times`}
        photo={cover}
        backLabel={`Back to all ${feed}`}
        onBack={onBack}
        className="-mt-4 sm:-mt-6"
      />
      {chips.length > 0 ? (
        <div className={cn(BLEED, NO_BAR, "mb-3 flex gap-[7px] overflow-x-auto")}>
          {chips.map(({ category, count }) => (
            <Chip key={category.id} category={category} count={count} on={narrow === category.id} onClick={() => setNarrow(narrow === category.id ? "" : category.id)} />
          ))}
        </div>
      ) : null}
      <Sorts feed={feed} sort={sort} onSort={setSort} />
      {shown.length > 0 ? (
        <Grid key={`${narrow}|${sort}`} feed={feed} items={shown} now={now} listKey={`${feed}|${id}|${narrow}|${sort}`} />
      ) : (
        <p className="py-12 text-center text-muted-foreground">Nothing open here right now. Check back soon.</p>
      )}
    </div>
  )
}

function Matches({ feed, items, corrected, typed, now, listKey, onReset }: { feed: CategoryFeed; items: Listing[]; corrected: string | null; typed: boolean; now: number; listKey: string; onReset: () => void }) {
  const [by, setBy] = useState<SortChoice>(typed ? "best" : "seen")
  const shown = useMemo(() => (by === "best" ? items : sortListings(items, by)), [items, by])
  if (items.length === 0) {
    return (
      <div className="py-10 text-center">
        <p className="font-display text-[18px] font-bold text-foreground">No {feed} match that</p>
        <p className="mt-1 text-[15px] text-muted-foreground">Change one word above, or start over.</p>
        <button type="button" onClick={onReset} className="mt-3 min-h-11 px-4 text-[15px] font-bold text-up-orange-ink underline underline-offset-[3px]">
          Start over
        </button>
      </div>
    )
  }
  return (
    <>
      {corrected ? (
        <p className="mb-3 text-[14px] text-muted-foreground">
          Showing results for <b className="text-foreground">{corrected}</b>
        </p>
      ) : null}
      <Sorts feed={feed} sort={by} onSort={setBy} typed={typed} />
      <Grid key={`${listKey}|${by}`} feed={feed} items={shown} now={now} listKey={`${listKey}|${by}`} />
    </>
  )
}

export function ShelfFeed({
  feed,
  country,
  rank,
  category,
  onCategory,
  search,
  onSearch,
  restoreY,
}: {
  feed: CategoryFeed
  /** The viewing country's name, or null for everywhere. */
  country: string | null
  /** Scores listings for this reader (hooks/use-personalized-ranking.ts). */
  rank: Rank
  /** The open shelf: a category id, "top" or "soon". */
  category: string | null
  onCategory: (id: string | null) => void
  /** Null while search is closed. */
  search: FeedSearchState | null
  onSearch: (search: FeedSearchState) => void
  /** Where the reader left this feed, when coming back from a listing. */
  restoreY: number | null
}) {
  const { items: pool, failed, retry } = useFeedPool(feed, country)
  const [now] = useState(() => Date.now())
  const items = useMemo(() => (pool ? rank(pool) : []), [pool, rank])
  const { lead, sponsored, shelves } = useMemo(() => buildShelves(feed, items, now), [feed, items, now])
  const chips = useMemo(
    () => [
      ...categoryCounts(items, (c) => c.group === "kinds").filter((row) => row.count > 2 && row.count < items.length),
      ...categoryCounts(items, (c) => c.group === "fields").filter((row) => row.count > 2 && row.count < items.length),
    ],
    [items],
  )

  const found = useMemo(() => {
    if (!isSearching(search)) return null
    const inWords = matchWords(items, search.words)
    return search.text.trim() ? searchListings(inWords, search.text) : { items: spread(inWords), corrected: null }
  }, [items, search])

  // Back from a listing: the list is already in memory, so return to the same place in it.
  const restored = useRef(restoreY === null)
  useEffect(() => {
    if (restored.current || !pool) return
    restored.current = true
    const id = setTimeout(() => window.scrollTo(0, restoreY ?? 0), 80)
    return () => clearTimeout(id)
  }, [pool, restoreY])

  if (!pool) {
    if (failed) {
      return (
        <div className="py-16 text-center">
          <p className="font-display text-[18px] font-bold text-foreground">{"Couldn't load " + feed}</p>
          <p className="mt-1 text-[15px] text-muted-foreground">Check your connection and try again.</p>
          <button type="button" onClick={retry} className="mt-4 h-11 rounded-full bg-up-orange px-6 text-[15px] font-bold text-[#0B1233]">
            Try again
          </button>
        </div>
      )
    }
    return (
      <div aria-busy="true" aria-label={`Loading ${feed}`}>
        <div className="h-10 w-3/4 animate-pulse rounded-full bg-up-fill" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="mt-8 overflow-hidden">
            <div className="mb-4 h-5 w-44 animate-pulse rounded-full bg-up-fill" />
            <div className="flex gap-3 md:gap-4">
              {Array.from({ length: 9 }, (_, k) => (
                <PosterSkeleton key={k} event={feed === "events"} />
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="font-display text-[18px] font-bold text-foreground">No {feed} right now</p>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {country ? `Nothing open for ${country}. Change the country in Settings, then Feed & stories.` : "Check back soon."}
        </p>
      </div>
    )
  }

  const shelfRow = (shelf: Shelf) => (
    <ShelfRow key={shelf.id} feed={feed} shelf={shelf} now={now} first={shelf === shelves[0]} onOpen={() => onCategory(shelf.id)} />
  )
  const featured =
    sponsored.length > 0 ? (
      <section className="mt-6 md:mt-9">
        <h2 className="mb-1.5 flex min-h-11 items-center gap-2.5 font-display text-[16.5px] font-bold text-foreground md:text-[21px]">
          <RiMegaphoneLine className="h-5 w-5 text-up-orange-ink" aria-hidden />
          Featured
        </h2>
        <Row label="Featured">
          {sponsored.map((item) => (
            <ListingPoster key={item._id} item={item} now={now} />
          ))}
        </Row>
      </section>
    ) : null

  return (
    <div>
      {/* Drops down and pushes everything under it. */}
      <div
        inert={!search}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
          search ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className={cn("min-h-0 overflow-hidden", BLEED)}>
          <FeedSentence feed={feed} items={items} search={search ?? EMPTY_SEARCH} onSearch={onSearch} count={(found?.items ?? items).length} />
        </div>
      </div>

      {found && search ? (
        <Matches
          key={`${search.words.join()}|${search.text.trim() ? "typed" : ""}`}
          feed={feed}
          items={found.items}
          corrected={found.corrected}
          typed={Boolean(search.text.trim())}
          now={now}
          listKey={`${feed}|find|${search.words.join()}|${search.text.trim()}`}
          onReset={() => onSearch(EMPTY_SEARCH)}
        />
      ) : category ? (
        <OpenShelf key={category} feed={feed} items={items} id={category} now={now} onBack={() => onCategory(null)} />
      ) : (
        <>
          {/* The sentence brings its own row of ready-made picks. */}
          {chips.length > 0 && !search ? (
            <nav aria-label="Categories" className={cn(BLEED, NO_BAR, "mb-4 flex gap-[7px] overflow-x-auto")}>
              {chips.map(({ category: c, count }) => (
                <Chip key={c.id} category={c} count={count} onClick={() => onCategory(c.id)} />
              ))}
            </nav>
          ) : null}
          {lead.length > 0 ? (
            <div className="grid gap-3">
              {lead.map((item) => (
                <LeadPromotion key={item._id} item={item} now={now} />
              ))}
            </div>
          ) : null}
          {shelves.slice(0, 1).map(shelfRow)}
          {featured}
          {shelves.slice(1).map(shelfRow)}
        </>
      )}
    </div>
  )
}
