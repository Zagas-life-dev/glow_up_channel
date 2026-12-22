"use client"

/**
 * The resources feed, shelved by field like playlists.
 *
 * Landing: one card per field category (Tech, Business, Finance…) with how
 * many resources it holds and a peek at two of them. Opening one shows its
 * resources as a compact numbered list, like a playlist's page. The search box
 * searches resources only, on the search page's engine (typos fixed, similar
 * words counted, best match first) — inside the open field when one is open.
 */

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft } from "lucide-react"
import { RiAddLine, RiBookLine, RiLoader4Line } from "react-icons/ri"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth-context"
import { useCategoryData } from "@/hooks/use-category-data"
import { CATEGORIES, getCategory, inCategory, type Category } from "@/lib/categories"
import { understandQuery } from "@/lib/search/fuzzy"
import { fetchPublicHubPage, type HomeListItem } from "@/lib/fetch-public-hub-page"
import { getFeedSessionSeed } from "@/lib/feed-session-seed"
import {
  coverFor,
  stockCover,
  fieldShelves,
  resourceKind,
  resourcePrice,
  resourceSource,
  samplesByCategory,
  type ResourceLike,
} from "@/lib/resources/browse"
import { PlaylistHero } from "@/components/playlists/playlist-browse"
import { CategoryIcon } from "@/components/categories/category-picker"
import AddToPlaylistModal from "@/components/add-to-playlist-modal"
import { promptGuestSignUp } from "@/components/sign-up-better-experience-popup"
import ApiClient from "@/lib/api-client"
import { useReadOnly } from "@/hooks/use-online-status"

const EXAMPLES = ["excel course", "pitch deck template", "free python course", "cv guide", "personal finance"]

/** Newest resources, once per page load, for the peeks on the field cards. */
let samplePromise: Promise<ResourceLike[]> | null = null
function loadSamples(backendUrl: string): Promise<ResourceLike[]> {
  samplePromise ??= fetch(`${backendUrl}/api/resources?limit=50`)
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => (Array.isArray(json?.data?.resources) ? (json.data.resources as ResourceLike[]) : []))
    .catch(() => {
      samplePromise = null
      return []
    })
  return samplePromise
}

/** A seeded spot for the card's glow, so each field looks its own. */
function glowSpot(id: string): React.CSSProperties {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return { left: `${(h % 70) - 10}%`, top: `${((h >> 8) % 60) - 20}%` }
}

function ShelfCard({
  category,
  count,
  samples,
  cover,
  index,
  onOpen,
}: {
  category: Category
  count: number
  samples: string[]
  cover: string | null
  index: number
  onOpen: () => void
}) {
  const [failed, setFailed] = useState(false)
  const photo = cover && !failed ? cover : null
  return (
    <article
      className="group relative flex animate-fade-in-up flex-col"
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms`, animationFillMode: "both" }}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-up-xl bg-up-navy transition-transform duration-300 group-hover:scale-[1.02]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div aria-hidden className="absolute h-[70%] w-[70%] rounded-full bg-up-orange opacity-30 blur-2xl" style={glowSpot(category.id)} />
        )}
        {/* Navy wash from the bottom, so the label and badge read on any photo. */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: photo ? "linear-gradient(to top, rgba(11,18,51,0.92) 0%, rgba(11,18,51,0.35) 45%, rgba(11,18,51,0) 70%)" : undefined }}
        />
        <span className="absolute left-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full bg-up-orange text-[#0B1233] shadow-up-pop">
          <CategoryIcon category={category} className="h-[18px] w-[18px]" />
        </span>
        {!photo ? (
          <div className="absolute inset-0 grid place-items-center">
            <CategoryIcon category={category} className="h-1/3 w-1/3 text-[#FBFAF7] opacity-90" />
          </div>
        ) : null}
        <div className="absolute inset-x-2.5 bottom-2.5">
          <p className="font-display text-[17px] font-bold leading-tight text-[#FBFAF7] sm:text-lg">{category.label}</p>
          <p className="mt-0.5 text-[12px] font-semibold tabular-nums text-[#FFB27A]">
            {count} {count === 1 ? "resource" : "resources"}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${category.label}`}
        className="absolute inset-0 rounded-up-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-up-orange"
      />
      {samples.length > 0 ? (
        <p className="mt-2 line-clamp-2 text-[12px] leading-snug text-muted-foreground">{samples.join(" · ")}</p>
      ) : null}
    </article>
  )
}

function cleanDescription(text: unknown): string {
  if (typeof text !== "string") return ""
  return text.replace(/[→•*#]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 220)
}

/** The resource's strongest field, for the picture's fallback icon. */
function fieldFor(item: ResourceLike): Category | null {
  return CATEGORIES.find((c) => c.group === "fields" && inCategory(item.canonicalTags, c.id)) ?? null
}

/**
 * One resource, as a tight feed card: picture, what it is, price, title, a
 * two-line description and where it lives. The whole card opens it; the button
 * in the corner adds it to a playlist.
 */
function ResourceCard({
  item,
  index,
  field,
  onAdd,
}: {
  item: HomeListItem
  index: number
  field: Category | null
  /** Left out when offline: adding writes to the API. */
  onAdd?: (item: HomeListItem) => void
}) {
  const resource = item as unknown as ResourceLike
  const [failed, setFailed] = useState(false)
  const picked = coverFor(resource, field?.id)
  const cover = failed ? null : (picked?.url ?? null)
  const kind = resourceKind(resource)
  const price = resourcePrice(resource)
  const source = resourceSource(resource)
  const description = cleanDescription(item.description)
  const iconFor = field ?? fieldFor(resource)
  const credit = picked?.credit ? `Photo: ${picked.credit}` : undefined
  return (
    <li
      className="group relative flex animate-fade-in-up gap-3 rounded-up-xl border border-border bg-card p-2.5 transition-[box-shadow,border-color] hover:border-up-orange hover:shadow-up-pop sm:gap-4 sm:p-3"
      style={{ animationDelay: `${Math.min(index % 20, 8) * 30}ms`, animationFillMode: "both" }}
    >
      <div className="relative h-[104px] w-[104px] shrink-0 overflow-hidden rounded-up-lg bg-up-navy sm:h-[120px] sm:w-[120px]">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            title={credit}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full w-full place-items-center">
            {iconFor ? (
              <CategoryIcon category={iconFor} className="h-9 w-9 text-[#FBFAF7]" />
            ) : (
              <RiBookLine className="h-9 w-9 text-[#FBFAF7]" aria-hidden />
            )}
          </div>
        )}
        {price ? (
          <span
            className={cn(
              "absolute left-1.5 top-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-up-pop",
              price === "paid" ? "bg-[#0B1233] text-[#FBFAF7]" : "bg-up-orange text-[#0B1233]",
            )}
          >
            {price === "paid" ? "Paid" : "Free"}
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col py-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {kind ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-up-orange-tint px-2 py-0.5 text-[11px] font-bold text-up-orange-ink">
              <RiBookLine className="h-3 w-3" aria-hidden />
              {kind}
            </span>
          ) : null}
          {iconFor ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-up-fill px-2 py-0.5 text-[11px] font-semibold text-foreground">
              <CategoryIcon category={iconFor} className="h-3 w-3" />
              {iconFor.label}
            </span>
          ) : null}
        </div>
        <Link
          href={`/resources/${item._id}`}
          className="mt-1.5 line-clamp-2 text-[15px] font-bold leading-snug text-foreground transition-colors before:absolute before:inset-0 group-hover:text-up-orange-ink"
        >
          {typeof item.title === "string" && item.title ? item.title : "Untitled resource"}
        </Link>
        {description ? (
          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{description}</p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1.5 text-[12px] text-muted-foreground">
          <span className="truncate">{source ? `on ${source}` : ""}</span>
          {onAdd ? (
            // Above the title link, which covers the whole card.
            <button
              type="button"
              onClick={() => onAdd(item)}
              aria-label={`Add ${typeof item.title === "string" && item.title ? item.title : "this resource"} to a playlist`}
              className="relative z-10 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-foreground shadow-[inset_0_0_0_1.5px_var(--up-border-hover)] transition-colors hover:bg-up-fill"
            >
              <RiAddLine className="h-4 w-4" aria-hidden />
              Playlist
            </button>
          ) : null}
        </div>
      </div>
    </li>
  )
}

/** One page-able list: a field's resources, or a search's results. */
function useResourceList(category: string | null, search: string, enabled: boolean) {
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? ""
  const [items, setItems] = useState<HomeListItem[]>([])
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState(false)
  const cursor = useRef<string | null>(null)
  const generation = useRef(0)
  const busy = useRef(false)

  const loadPage = useCallback(
    async (first: boolean) => {
      if (!backendUrl || (busy.current && !first)) return
      const gen = first ? ++generation.current : generation.current
      busy.current = true
      setLoading(true)
      try {
        const page = await fetchPublicHubPage({
          type: "resources",
          cursorLastId: first ? null : cursor.current,
          backendUrl,
          search,
          sessionSeed: getFeedSessionSeed(),
          category,
        })
        if (gen !== generation.current) return
        cursor.current = page.lastId
        setHasMore(page.hasMore)
        setError(false)
        setItems((prev) => {
          if (first) return page.items
          const seen = new Set(prev.map((p) => p._id))
          return [...prev, ...page.items.filter((p) => !seen.has(p._id))]
        })
      } catch {
        if (gen === generation.current) {
          setError(true)
          setHasMore(false)
        }
      } finally {
        if (gen === generation.current) {
          busy.current = false
          setLoading(false)
        }
      }
    },
    [backendUrl, category, search],
  )

  useEffect(() => {
    if (!enabled) return
    setItems([])
    cursor.current = null
    void loadPage(true)
  }, [enabled, loadPage])

  const loadMore = useCallback(() => {
    if (hasMore && !busy.current) void loadPage(false)
  }, [hasMore, loadPage])

  return { items, loading, hasMore, error, loadMore, retry: () => void loadPage(true) }
}

export function ResourcesBrowser({
  category,
  onCategory,
  className,
}: {
  category: string | null
  onCategory: (id: string | null) => void
  className?: string
}) {
  const { user, isAuthenticated } = useAuth()
  const data = useCategoryData()
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? ""
  const firstName = isAuthenticated ? (user?.firstName?.trim() || null) : null

  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])
  const understood = useMemo(() => understandQuery(search), [search])

  const open = getCategory(category) ?? null
  const shelves = useMemo(() => fieldShelves(data?.counts), [data])
  const [samples, setSamples] = useState<Map<string, { titles: string[]; cover: string | null }>>(new Map())
  useEffect(() => {
    if (!backendUrl || shelves.length === 0) return
    let live = true
    void loadSamples(backendUrl).then((items) => {
      if (live) setSamples(samplesByCategory(items, shelves.map((s) => s.category)))
    })
    return () => {
      live = false
    }
  }, [backendUrl, shelves])

  const readOnly = useReadOnly()
  const [adding, setAdding] = useState<HomeListItem | null>(null)
  const addToPlaylist = (item: HomeListItem) => {
    if (!isAuthenticated) {
      promptGuestSignUp({ action: "playlist", kind: "resource", id: item._id }, "Sign up to add this to a playlist")
      return
    }
    setAdding(item)
  }

  const listing = Boolean(search) || Boolean(open)
  const list = useResourceList(open?.id ?? null, search, listing)

  // Infinite scroll for the open list.
  const sentinel = useRef<HTMLDivElement | null>(null)
  const { loadMore } = list
  useEffect(() => {
    const node = sentinel.current
    if (!listing || !node) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && loadMore(), { rootMargin: "600px 0px" })
    observer.observe(node)
    return () => observer.disconnect()
  }, [listing, loadMore, list.items.length])

  const openCount = open ? (data?.counts?.resources?.categories?.[open.id] ?? null) : null

  return (
    <div className={className}>
      <PlaylistHero
        kicker="Resources"
        title={firstName ? `Learn something new, ${firstName}.` : "Courses, guides and toolkits."}
        subtitle="Free and paid resources, shelved by field. Search them all — typos are fine."
        searchLabel="Search resources"
        categoryNoun="resources"
        examples={EXAMPLES}
        value={searchInput}
        onChange={setSearchInput}
        tabs={[]}
        tab=""
        onTab={() => {}}
        categoryCounts={data?.counts?.resources?.categories}
        onPickCategory={(id) => onCategory(id)}
        compact={listing}
        placeholder={open ? `Search ${open.label} resources…` : undefined}
      />

      {open ? (
        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() => onCategory(null)}
            aria-label="All fields"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground hover:bg-up-fill"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </button>
          <span className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-up-lg bg-up-navy">
            <span aria-hidden className="absolute h-12 w-12 rounded-full bg-up-orange opacity-30 blur-xl" style={glowSpot(open.id)} />
            <CategoryIcon category={open} className="relative h-7 w-7 text-[#FBFAF7]" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-up-orange-ink">Field</p>
            <h2 className="font-display text-2xl font-bold leading-tight text-foreground">{open.label}</h2>
            {openCount !== null ? (
              <p className="text-[13px] text-muted-foreground">
                {openCount} {openCount === 1 ? "resource" : "resources"}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {listing ? (
        <section className="mt-5">
          {search ? (
            <div className="mb-3">
              <h2 className="font-display text-xl font-bold text-foreground">
                {list.loading && list.items.length === 0
                  ? "Searching…"
                  : `${list.items.length}${list.hasMore ? "+" : ""} ${list.items.length === 1 ? "resource" : "resources"}`}{" "}
                for “{search}”{open ? ` in ${open.label}` : ""}
              </h2>
              {understood.corrected ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Including results for{" "}
                  <button
                    type="button"
                    onClick={() => setSearchInput(understood.corrected ?? "")}
                    className="font-semibold text-up-orange-ink underline-offset-2 hover:underline"
                  >
                    {understood.corrected}
                  </button>
                </p>
              ) : null}
            </div>
          ) : null}

          {list.loading && list.items.length === 0 ? (
            <ul className="grid gap-3 lg:grid-cols-2" aria-busy="true">
              {[...Array(6)].map((_, i) => (
                <li key={i} className="flex animate-pulse gap-3 rounded-up-xl border border-border bg-card p-2.5 sm:p-3">
                  <div className="h-[104px] w-[104px] shrink-0 rounded-up-lg bg-up-fill sm:h-[120px] sm:w-[120px]" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-4 w-1/3 rounded-full bg-up-hairline" />
                    <div className="h-4 w-4/5 rounded-full bg-up-fill" />
                    <div className="h-3 w-full rounded-full bg-up-hairline" />
                    <div className="h-3 w-2/3 rounded-full bg-up-hairline" />
                  </div>
                </li>
              ))}
            </ul>
          ) : list.items.length === 0 ? (
            <div className="rounded-up-xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <h3 className="font-display text-lg font-bold">
                {list.error ? "Couldn't load resources" : search ? `No resources match “${search}”` : "Nothing here yet"}
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {list.error ? "Check your connection and try again." : "Try another word, or another field."}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (list.error) list.retry()
                  else {
                    setSearchInput("")
                    onCategory(null)
                  }
                }}
                className="mt-4 min-h-11 rounded-full px-5 text-sm font-bold text-up-orange-ink hover:bg-up-orange-tint"
              >
                {list.error ? "Try again" : "Back to all fields"}
              </button>
            </div>
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {list.items.map((item, i) => (
                <ResourceCard key={item._id} item={item} index={i} field={open} onAdd={readOnly ? undefined : addToPlaylist} />
              ))}
            </ul>
          )}

          <div ref={sentinel} className="flex min-h-12 items-center justify-center py-4" aria-live="polite">
            {list.loading && list.items.length > 0 ? (
              <RiLoader4Line className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading more resources" />
            ) : null}
          </div>
        </section>
      ) : (
        <section className="mt-6">
          <h2 className="font-display text-xl font-bold text-foreground">Browse by field</h2>
          <p className="mb-4 mt-0.5 text-[13px] text-muted-foreground">Pick a field to see every resource in it.</p>
          {shelves.length === 0 ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-square w-full rounded-up-xl bg-up-fill" />
                  <div className="mt-2.5 h-4 w-3/5 rounded-full bg-up-fill" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
              {shelves.map(({ category: c, count }, i) => (
                <ShelfCard
                  key={c.id}
                  category={c}
                  count={count}
                  index={i}
                  samples={samples.get(c.id)?.titles ?? []}
                  cover={samples.get(c.id)?.cover ?? stockCover(c.id, c.id)?.url ?? null}
                  onOpen={() => onCategory(c.id)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {adding ? (
        <AddToPlaylistModal
          isOpen
          onClose={() => setAdding(null)}
          item={{
            _id: adding._id,
            title: typeof adding.title === "string" && adding.title ? adding.title : "Untitled resource",
            type: "resource",
            description: typeof adding.description === "string" ? adding.description : undefined,
          }}
          onItemAddedToPlaylist={() => void ApiClient.recordFeedPlaylistAdd("resource", adding._id)}
        />
      ) : null}
    </div>
  )
}
