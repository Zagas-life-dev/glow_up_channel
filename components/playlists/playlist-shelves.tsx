"use client"

/**
 * Playlists, browsed like the feeds: one row per kind of list.
 *
 * Two listings peek out from behind each cover, so a list shows what is in it before it
 * is opened. How often it was saved and opened is always on it. Rules in
 * lib/playlist-shelves.ts, shared pieces in components/feed/shelf-parts.tsx.
 */

import Link from "next/link"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  RiAddLine,
  RiBookmarkFill,
  RiBookmarkLine,
  RiDeleteBinLine,
  RiEyeLine,
  RiFireLine,
  RiGroupLine,
  RiLockLine,
  RiMapPin2Line,
  RiMore2Line,
  RiPencilLine,
  RiTimeLine,
  RiUserHeartLine,
  RiUserSmileLine,
} from "react-icons/ri"
import { CategoryIcon } from "@/components/categories/category-picker"
import { BLEED, Chip, NO_BAR, Rank, Row, ShelfHead, ShelfHero, SortChips } from "@/components/feed/shelf-parts"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Playlist } from "@/contexts/playlist-context"
import { getCategory } from "@/lib/categories"
import { sizedImage } from "@/lib/images/cloudinary"
import { thumbUrl } from "@/lib/media/thumb"
import { formatCount, queuePlaylistImpression } from "@/lib/playlist-engagement"
import {
  buildListShelves,
  closingLabel,
  listCategories,
  listHas,
  listShelfTitle,
  listsOn,
  sortLists,
  type ListContext,
  type ListShelf,
  type ListSort,
} from "@/lib/playlist-shelves"
import { photoOf } from "@/lib/reel-photo"
import { cn } from "@/lib/utils"

/** What a card can do. Leave one out and its button is not there. */
export type ListActions = {
  isSaved: (list: Playlist) => boolean
  onSave?: (list: Playlist) => void
  onEdit?: (list: Playlist) => void
  onDelete?: (list: Playlist) => void
}

function Peek({ src, className }: { src: string; className: string }) {
  const [gone, setGone] = useState(false)
  if (gone) return null
  return (
    <span className={cn("absolute top-0 aspect-square w-[66%] overflow-hidden rounded-up-md bg-up-fill shadow-[0_0_0_2px_hsl(var(--page))]", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={thumbUrl(sizedImage(src, 320), 160)}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setGone(true)}
        className="h-full w-full object-cover"
      />
    </span>
  )
}

function ListCounts({ list }: { list: Playlist }) {
  const rows = [
    { Icon: RiBookmarkLine, n: list.saveCount ?? 0, label: "saved", word: true },
    { Icon: RiEyeLine, n: list.metrics?.viewCount ?? 0, label: "opened", word: false },
    { Icon: RiGroupLine, n: list.isGroup ? (list.memberCount ?? 0) : 0, label: "members", word: false },
  ].filter((row) => row.n > 0)
  // Not told how often it was saved: say nothing, never "be first".
  if (list.saveCount === undefined && !list.metrics) return null
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-bold leading-none tabular-nums text-muted-foreground">
      {rows.length === 0
        ? "Be first to save"
        : rows.map(({ Icon, n, label, word }) => (
            <span key={label} className="inline-flex items-center gap-1" aria-label={`${n.toLocaleString("en-US")} ${label}`}>
              <Icon className="h-[14px] w-[14px]" aria-hidden />
              {formatCount(n)}
              {word ? ` ${label}` : ""}
            </span>
          ))}
    </p>
  )
}

/** One playlist: its cover, two listings from inside it, its name and its numbers. */
export function ListCard({
  list,
  actions,
  badge,
  fill = false,
  busy = false,
  counted = false,
}: {
  list: Playlist
  actions: ListActions
  badge?: string | null
  /** In a grid: take the column's width, not the shelf's. */
  fill?: boolean
  busy?: boolean
  /** Report it as seen (public lists only: that is where lists compete for attention). */
  counted?: boolean
}) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!counted || !el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        queuePlaylistImpression(list._id)
        observer.disconnect()
      },
      { threshold: 0.5 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [counted, list._id])

  const [coverGone, setCoverGone] = useState(false)
  const [front, back] = list.coverImages ?? []
  const saved = actions.isSaved(list)
  const by = list.createdBy?.firstName?.trim()
  const manage = actions.onEdit || actions.onDelete
  const corner = "absolute bottom-2 right-2 z-10 grid h-10 w-10 place-items-center rounded-full shadow-up-pop transition-transform active:scale-90"
  return (
    <article ref={ref} className={cn("group relative", fill ? "min-w-0" : "w-[158px] shrink-0 snap-start md:w-[188px] xl:w-[214px]", busy && "pointer-events-none opacity-40")}>
      <div className="relative isolate aspect-[158/194]">
        {back ? <Peek src={back} className="left-[5%] -rotate-[7deg] transition-transform duration-300 group-hover:-translate-y-1 group-hover:-rotate-[10deg]" /> : null}
        {front ? <Peek src={front} className="right-[4%] rotate-6 transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-[9deg]" /> : null}
        <div className="absolute inset-x-[2.5%] bottom-0 h-[73%] overflow-hidden rounded-up-lg bg-up-navy shadow-[0_-2px_0_2px_hsl(var(--page))]">
          {list.coverImage && !coverGone ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sizedImage(list.coverImage, 428)}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setCoverGone(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span aria-hidden className="line-clamp-5 block p-3.5 font-display text-[14.5px] font-bold leading-tight text-[#FBFAF7] [overflow-wrap:anywhere] md:text-[16px]">
              {list.name}
            </span>
          )}
          {badge ? (
            <span className="absolute bottom-2 left-2 rounded-full bg-up-orange px-[9px] py-[5px] text-[12px] font-bold leading-none text-[#0B1233]">{badge}</span>
          ) : null}
          {!list.isPublic ? (
            <span className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[#FBFAF7] text-[#0B1233]" title="Private">
              <RiLockLine className="h-3.5 w-3.5" aria-label="Private" />
            </span>
          ) : null}
        </div>
        {manage ? (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={`Actions for ${list.name}`} className={cn(corner, "bg-[#FBFAF7] text-[#0B1233]")}>
              <RiMore2Line className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[10rem]">
              {actions.onEdit ? (
                <DropdownMenuItem onClick={() => actions.onEdit?.(list)} className="cursor-pointer rounded-lg">
                  <RiPencilLine className="mr-2 h-4 w-4" aria-hidden />
                  Edit
                </DropdownMenuItem>
              ) : null}
              {actions.onEdit && actions.onDelete ? <DropdownMenuSeparator /> : null}
              {actions.onDelete ? (
                <DropdownMenuItem onClick={() => actions.onDelete?.(list)} className="cursor-pointer rounded-lg text-destructive focus:text-destructive">
                  <RiDeleteBinLine className="mr-2 h-4 w-4" aria-hidden />
                  Delete
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : actions.onSave && !badge ? (
          <button
            type="button"
            onClick={() => actions.onSave?.(list)}
            aria-pressed={saved}
            aria-label={saved ? `Unsave ${list.name}` : `Save ${list.name}`}
            className={cn(corner, saved ? "bg-up-orange text-[#0B1233]" : "bg-[#FBFAF7] text-[#0B1233]")}
          >
            {saved ? <RiBookmarkFill className="h-[18px] w-[18px]" aria-hidden /> : <RiBookmarkLine className="h-[18px] w-[18px]" aria-hidden />}
          </button>
        ) : null}
      </div>
      <Link
        href={`/playlists/${list._id}`}
        className="mt-2 line-clamp-2 text-[14px] font-bold leading-[1.35] text-foreground [overflow-wrap:anywhere] before:absolute before:inset-0 group-hover:underline group-hover:underline-offset-[3px] lg:text-[15px]"
      >
        {list.name}
      </Link>
      <p className="mt-[3px] truncate text-[12.5px] text-muted-foreground">
        {by ? `By ${by} · ` : ""}
        {list.itemCount} inside
      </p>
      <ListCounts list={list} />
    </article>
  )
}

export function ListGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 min-[520px]:grid-cols-3 md:grid-cols-4 md:gap-x-4 md:gap-y-8 xl:grid-cols-5 2xl:grid-cols-6">{children}</div>
  )
}

export function ListCardSkeleton({ fill = false }: { fill?: boolean }) {
  return (
    <div className={cn("animate-pulse", fill ? "" : "w-[158px] shrink-0 md:w-[188px] xl:w-[214px]")}>
      <div className="flex aspect-[158/194] items-end">
        <div className="mx-[2.5%] h-[73%] w-full rounded-up-lg bg-up-fill" />
      </div>
      <div className="mt-2.5 h-4 w-4/5 rounded-full bg-up-fill" />
      <div className="mt-2 h-3 w-1/2 rounded-full bg-up-fill" />
    </div>
  )
}

export function MakeYourOwn({ onCreate }: { onCreate: () => void }) {
  return (
    <button
      type="button"
      onClick={onCreate}
      className="grid aspect-[158/194] w-[158px] shrink-0 snap-start place-content-center justify-items-center gap-2.5 rounded-up-lg border-[1.5px] border-dashed border-border p-3 text-center text-[14px] font-bold leading-snug text-foreground transition-colors hover:border-up-orange md:w-[188px] xl:w-[214px]"
    >
      <span className="grid h-11 w-11 place-items-center rounded-full bg-up-orange text-[#0B1233]">
        <RiAddLine className="h-[21px] w-[21px]" aria-hidden />
      </span>
      Make your own list
    </button>
  )
}

function shelfIcon({ id, category }: ListShelf) {
  if (category) return <CategoryIcon category={category} />
  const Icon = { top: RiFireLine, soon: RiTimeLine, you: RiUserHeartLine, people: RiUserSmileLine, places: RiMapPin2Line }[id] ?? RiBookmarkLine
  return <Icon aria-hidden />
}

/** Every shelf. `beforeShelves` sits under the category chips. */
export function ListShelves({
  lists,
  context,
  actions,
  onOpen,
  onCreate,
  chips,
  beforeShelves,
}: {
  lists: Playlist[]
  context: ListContext
  actions: ListActions
  onOpen: (id: string) => void
  onCreate: () => void
  /** The search sentence brings its own ready-made picks instead. */
  chips: boolean
  beforeShelves?: ReactNode
}) {
  const shelves = useMemo(() => buildListShelves(lists, context), [lists, context])
  const categories = useMemo(() => listCategories(lists).filter((row) => row.count > 2 && row.count < lists.length), [lists])
  // Still finding out what closes this week: hold its place so nothing below it jumps.
  const waiting = context.closing === null
  return (
    <>
      {chips && categories.length > 0 ? (
        <nav aria-label="Categories" className={cn(BLEED, NO_BAR, "mb-4 flex gap-[7px] overflow-x-auto")}>
          {categories.map(({ category, count }) => (
            <Chip key={category.id} category={category} count={count} onClick={() => onOpen(category.id)} />
          ))}
        </nav>
      ) : null}
      {beforeShelves}
      {shelves.map((shelf, at) => (
        <div key={shelf.id} className="contents">
          <section className={cn("mt-6 md:mt-9", at > 1 && "[contain-intrinsic-size:auto_330px] [content-visibility:auto]")}>
            <ShelfHead icon={shelfIcon(shelf)} title={shelf.title} total={shelf.total} onOpen={() => onOpen(shelf.id)} />
            <Row label={shelf.title}>
              {shelf.id === "people" ? <MakeYourOwn onCreate={onCreate} /> : null}
              {shelf.lists.map((list, i) =>
                shelf.id === "top" ? (
                  <div key={list._id} className="flex shrink-0 snap-start">
                    <Rank n={i + 1} className="pt-[110px] md:pt-[128px] xl:pt-[160px]" />
                    <ListCard list={list} actions={actions} counted />
                  </div>
                ) : (
                  <ListCard key={list._id} list={list} actions={actions} counted badge={shelf.id === "soon" ? closingLabel(list, context.closing) : null} />
                ),
              )}
            </Row>
          </section>
          {at === 0 && waiting ? (
            <section className="mt-6 overflow-hidden md:mt-9" aria-busy="true" aria-label="Finding what closes this week">
              <div className="mb-1.5 flex min-h-11 items-center gap-2.5 font-display text-[16.5px] font-bold text-foreground md:text-[21px]">
                <RiTimeLine className="h-5 w-5 text-up-orange-ink" aria-hidden />
                {listShelfTitle("soon")}
              </div>
              <div className="flex gap-3 md:gap-4">
                {Array.from({ length: 9 }, (_, i) => (
                  <ListCardSkeleton key={i} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ))}
    </>
  )
}

/** One shelf, opened. */
export function OpenListShelf({ id, lists, context, actions, onBack }: { id: string; lists: Playlist[]; context: ListContext; actions: ListActions; onBack: () => void }) {
  const soon = id === "soon"
  const [sort, setSort] = useState<ListSort>(soon ? "soon" : "saved")
  const [narrow, setNarrow] = useState("")
  const all = useMemo(() => listsOn(lists, id, context), [lists, id, context])
  const chips = useMemo(
    () => listCategories(all, (category) => category.id !== id).filter((row) => row.count > 1 && row.count < all.length).slice(0, 14),
    [all, id],
  )
  const shown = useMemo(
    () => sortLists(narrow ? all.filter((list) => listHas(list, narrow)) : all, sort, context.closing),
    [all, narrow, sort, context.closing],
  )
  const title = listShelfTitle(id)
  const photo = useMemo(() => photoOf({ _id: id, title: getCategory(id)?.label ?? title, type: "opportunity" }), [id, title])
  const saves = all.reduce((sum, list) => sum + (list.saveCount ?? 0), 0)
  return (
    <div>
      <ShelfHero
        title={title}
        line={`${all.length.toLocaleString("en-US")} ${all.length === 1 ? "playlist" : "playlists"} · saved ${saves.toLocaleString("en-US")} times`}
        photo={photo}
        backLabel="Back to all playlists"
        onBack={onBack}
      />
      {chips.length > 0 ? (
        <div className={cn(BLEED, NO_BAR, "mb-3 flex gap-[7px] overflow-x-auto")}>
          {chips.map(({ category, count }) => (
            <Chip key={category.id} category={category} count={count} on={narrow === category.id} onClick={() => setNarrow(narrow === category.id ? "" : category.id)} />
          ))}
        </div>
      ) : null}
      <SortChips
        sort={sort}
        onSort={setSort}
        options={[...(soon ? ([["soon", "Closing soon"]] as [ListSort, string][]) : []), ["saved", "Most saved"], ["opened", "Most opened"], ["new", "New"]]}
      />
      {shown.length > 0 ? (
        <ListGrid>
          {shown.map((list) => (
            <ListCard key={list._id} list={list} actions={actions} fill counted badge={soon ? closingLabel(list, context.closing) : null} />
          ))}
        </ListGrid>
      ) : soon && context.closing === null ? (
        <ListGrid>
          {Array.from({ length: 6 }, (_, i) => (
            <ListCardSkeleton key={i} fill />
          ))}
        </ListGrid>
      ) : (
        <p className="py-12 text-center text-muted-foreground">No playlists here yet. Make the first one.</p>
      )}
    </div>
  )
}
