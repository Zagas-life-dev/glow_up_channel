"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowUpRight, ChevronLeft, ChevronRight, CornerDownLeft, Search, Sparkles, X } from "lucide-react"
import {
  RiAddLine,
  RiBookmarkFill,
  RiBookmarkLine,
  RiDeleteBinLine,
  RiEyeLine,
  RiGroupLine,
  RiLockLine,
  RiMore2Line,
  RiPencilLine,
} from "react-icons/ri"
import { cn } from "@/lib/utils"
import type { Playlist } from "@/contexts/playlist-context"
import { getCategory, type Category } from "@/lib/categories"
import { autocomplete, searchCategories, understandQuery } from "@/lib/search/fuzzy"
import { playlistCategoryRows } from "@/lib/playlist-search"
import { formatCount } from "@/lib/playlist-engagement"
import { useHorizontalScroll } from "@/hooks/use-horizontal-scroll"
import { CategoryIcon } from "@/components/categories/category-picker"
import { PlaylistCover } from "@/components/playlists/playlist-cover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type HeroTab = { id: string; label: string; short?: string; count?: number }

const EXAMPLES = ["scholarships abroad", "remote tech jobs", "events this month", "grants for founders", "free courses"]

type Suggestion =
  | { kind: "fix"; text: string }
  | { kind: "category"; category: Category; count: number }
  | { kind: "word"; text: string }

/**
 * The playlists page header, in the search page's look: a navy panel, one
 * big field with instant local suggestions (typo fix, matching categories,
 * word completions), and the shelves as pills. Tightens once a search runs.
 */
export function PlaylistHero({
  value,
  onChange,
  tabs,
  tab,
  onTab,
  firstName,
  categoryCounts,
  onPickCategory,
  onCreate,
  compact,
  placeholder,
  kicker = "Playlists",
  title,
  subtitle = "Jobs, scholarships and events grouped by people who know the field. Search by topic — typos are fine.",
  categoryNoun = "playlists",
  examples = EXAMPLES,
  searchLabel = "Search playlists",
}: {
  value: string
  onChange: (value: string) => void
  tabs: HeroTab[]
  tab: string
  onTab: (id: string) => void
  firstName?: string | null
  /** Discover's lists per category; category suggestions come from here. */
  categoryCounts?: Record<string, number> | null
  onPickCategory?: (id: string) => void
  onCreate?: () => void
  compact: boolean
  placeholder?: string
  /** The small orange label above the headline. */
  kicker?: string
  /** Headline; defaults to the playlists greeting. */
  title?: string
  subtitle?: string
  /** What a category suggestion counts ("playlists", "resources"). */
  categoryNoun?: string
  /** Cycled through the empty box's placeholder. */
  examples?: string[]
  searchLabel?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)
  const [example, setExample] = useState(0)

  useEffect(() => {
    if (value || placeholder) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(() => setExample((i) => (i + 1) % examples.length), 2600)
    return () => window.clearInterval(timer)
  }, [value, placeholder, examples.length])

  const trimmed = value.trim()
  const suggestions = useMemo<Suggestion[]>(() => {
    if (!trimmed) return []
    const out: Suggestion[] = []
    const fix = understandQuery(trimmed).corrected
    if (fix && fix.toLowerCase() !== trimmed.toLowerCase()) out.push({ kind: "fix", text: fix })
    if (onPickCategory) {
      for (const row of searchCategories(playlistCategoryRows(categoryCounts), trimmed).slice(0, 3)) {
        out.push({ kind: "category", category: row.category, count: row.count })
      }
    }
    const words = trimmed.split(/\s+/)
    const last = words[words.length - 1] ?? ""
    const head = words.slice(0, -1).join(" ")
    for (const word of autocomplete(last, 3)) out.push({ kind: "word", text: head ? `${head} ${word}` : word })
    return out.filter((s) => s.kind !== "word" || s.text.toLowerCase() !== trimmed.toLowerCase()).slice(0, 6)
  }, [trimmed, categoryCounts, onPickCategory])

  useEffect(() => setActive(-1), [trimmed])
  const open = focused && suggestions.length > 0

  const take = (s: Suggestion) => {
    if (s.kind === "category") {
      onPickCategory?.(s.category.id)
      onChange("")
    } else onChange(s.text)
    setActive(-1)
    inputRef.current?.blur()
  }

  return (
    <header
      className={cn(
        "relative z-30 overflow-visible rounded-up-2xl bg-up-navy text-up-on-navy transition-[padding] duration-300",
        compact ? "sticky top-2 px-3 py-3 shadow-up-pop sm:px-4" : "mt-3 px-5 pb-5 pt-7 sm:mt-4 sm:px-8 sm:pb-7 sm:pt-9",
      )}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-up-2xl">
        <div
          className={cn(
            "absolute -left-20 -top-28 h-72 w-72 rounded-full bg-up-orange opacity-25 blur-3xl motion-safe:animate-[up-drift_16s_ease-in-out_infinite]",
            compact && "opacity-10",
          )}
        />
      </div>

      <div className="relative">
        {!compact ? (
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-up-orange">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                {kicker}
              </p>
              <h1 className="mt-2 font-display text-[30px] font-bold leading-[1.05] text-up-on-navy sm:text-[42px]">
                {title ?? (firstName ? `${firstName}'s lists, and the best of UP.` : "Lists people actually use.")}
              </h1>
              <p className="mt-2 max-w-md text-[15px] text-up-on-navy-muted">
                {subtitle}
              </p>
            </div>
            {onCreate ? (
              <button
                type="button"
                onClick={onCreate}
                aria-label="New playlist"
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-up-orange px-3.5 text-sm font-bold text-[#0B1233] transition-transform active:scale-95 sm:px-5"
              >
                <RiAddLine className="h-5 w-5" aria-hidden />
                <span className="hidden sm:inline">New playlist</span>
              </button>
            ) : null}
          </div>
        ) : null}

        <div className={cn("relative", compact ? "" : "mt-6")}>
          <Search
            className={cn(
              "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#5B5847]",
              compact ? "h-4 w-4" : "h-5 w-5 sm:left-5",
            )}
            aria-hidden
          />
          <input
            ref={inputRef}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 120)}
            onKeyDown={(event) => {
              if (!open) return
              if (event.key === "ArrowDown") {
                event.preventDefault()
                setActive((i) => Math.min(i + 1, suggestions.length - 1))
              } else if (event.key === "ArrowUp") {
                event.preventDefault()
                setActive((i) => Math.max(i - 1, -1))
              } else if (event.key === "Enter" && active >= 0) {
                event.preventDefault()
                take(suggestions[active])
              } else if (event.key === "Escape") inputRef.current?.blur()
            }}
            placeholder={placeholder ?? `Try “${examples[example % examples.length]}”`}
            aria-label={searchLabel}
            role="combobox"
            aria-expanded={open}
            aria-controls="playlist-suggestions"
            aria-activedescendant={active >= 0 ? `playlist-suggestion-${active}` : undefined}
            enterKeyHint="search"
            autoComplete="off"
            className={cn(
              "w-full rounded-full border-0 bg-[#FBFAF7] text-[#0B1233] outline-none ring-0 transition-shadow placeholder:text-[#5B5847] focus:shadow-[0_0_0_4px_rgba(255,106,0,0.45)]",
              compact ? "h-11 pl-10 pr-11 text-[15px]" : "h-14 pl-12 pr-14 text-base sm:h-[60px] sm:pl-14 sm:text-lg",
            )}
          />
          {value ? (
            <button
              type="button"
              onClick={() => {
                onChange("")
                inputRef.current?.focus()
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-[#5B5847] hover:bg-[#F2EFE8]"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : null}

          {open ? (
            <ul
              id="playlist-suggestions"
              role="listbox"
              className="absolute inset-x-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-up-xl border border-border bg-card py-1.5 text-foreground shadow-up-pop animate-in fade-in slide-in-from-top-1"
            >
              {suggestions.map((s, i) => (
                <li
                  key={`${s.kind}-${i}`}
                  id={`playlist-suggestion-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => take(s)}
                  className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm", i === active && "bg-up-fill")}
                >
                  {s.kind === "fix" ? (
                    <>
                      <Sparkles className="h-4 w-4 shrink-0 text-up-orange" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">
                        Did you mean <span className="font-semibold">{s.text}</span>?
                      </span>
                    </>
                  ) : s.kind === "category" ? (
                    <>
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-up-orange-tint">
                        <CategoryIcon category={s.category} className="h-3.5 w-3.5 text-up-orange-ink" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-semibold">{s.category.label}</span>
                        <span className="text-muted-foreground"> · {categoryNoun}</span>
                      </span>
                      <span className="text-xs tabular-nums text-muted-foreground">{s.count}</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{s.text}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    </>
                  )}
                </li>
              ))}
              <li className="hidden items-center gap-1.5 border-t border-border px-4 pt-2 text-[11px] text-muted-foreground sm:flex">
                <CornerDownLeft className="h-3 w-3" aria-hidden /> to pick · ↑↓ to move · Esc to close
              </li>
            </ul>
          ) : null}
        </div>

        {tabs.length > 1 ? (
          <nav aria-label="Playlist shelves" className={cn("scrollbar-hide -mx-1 flex gap-1.5 overflow-x-auto px-1", compact ? "mt-2.5" : "mt-5")}>
            {tabs.map((t) => {
              const selected = tab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onTab(t.id)}
                  aria-current={selected ? "page" : undefined}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold transition-colors",
                    compact ? "h-8 px-3 text-[13px]" : "h-9 px-4 text-sm",
                    selected
                      ? "bg-up-orange text-[#0B1233]"
                      : "border border-up-border-on-navy text-up-on-navy-muted hover:bg-up-navy-subtle hover:text-up-on-navy",
                  )}
                >
                  {t.short ? (
                    <>
                      <span className="sm:hidden">{t.short}</span>
                      <span className="hidden sm:inline">{t.label}</span>
                    </>
                  ) : (
                    t.label
                  )}
                  {t.count ? (
                    <span className={cn("text-[11px] tabular-nums", selected ? "opacity-80" : "text-up-on-navy-faint")}>{t.count}</span>
                  ) : null}
                </button>
              )
            })}
          </nav>
        ) : null}
      </div>
    </header>
  )
}

/** One row of category chips (All + every category with lists), wheel and drag scroll on PC. */
export function PlaylistCategoryChips({
  counts,
  value,
  onChange,
}: {
  counts: Record<string, number> | null | undefined
  value: string | null
  onChange: (id: string | null) => void
}) {
  const rows = playlistCategoryRows(counts)
  const { ref, canLeft, canRight, scrollByPage } = useHorizontalScroll<HTMLDivElement>()
  if (rows.length === 0) return null
  const chip = (selected: boolean) =>
    cn(
      "inline-flex h-9 shrink-0 select-none items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors",
      selected ? "bg-up-solid text-up-on-solid" : "border border-border bg-card text-foreground hover:bg-up-fill",
    )
  return (
    <div className="group/chips relative">
      <div ref={ref} className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1 py-1" role="toolbar" aria-label="Playlist categories">
        <button type="button" onClick={() => onChange(null)} aria-pressed={value === null} className={chip(value === null)}>
          All
        </button>
        {rows.map(({ category, count }) => (
          <button
            key={category.id}
            type="button"
            onClick={() => onChange(value === category.id ? null : category.id)}
            aria-pressed={value === category.id}
            className={chip(value === category.id)}
          >
            <CategoryIcon category={category} className="h-3.5 w-3.5" />
            {category.label}
            <span className="text-[11px] tabular-nums opacity-60">{count}</span>
          </button>
        ))}
      </div>
      {canLeft ? <ScrollButton side="left" onClick={() => scrollByPage(-1)} /> : null}
      {canRight ? <ScrollButton side="right" onClick={() => scrollByPage(1)} /> : null}
    </div>
  )
}

function ScrollButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Scroll left" : "Scroll right"}
      className={cn(
        "absolute top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-border bg-card text-foreground shadow-up-pop [@media(hover:hover)]:grid",
        side === "left" ? "-left-3" : "-right-3",
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  )
}

/** A sideways row of cards ("Picked for you"), with the same PC scroll as the chips. */
export function PlaylistRail({ title, kicker, children }: { title: string; kicker?: string; children: React.ReactNode }) {
  const { ref, canLeft, canRight, scrollByPage } = useHorizontalScroll<HTMLDivElement>()
  return (
    <section className="mt-6">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          {kicker ? <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-up-orange-ink">{kicker}</p> : null}
          <h2 className="font-display text-xl font-bold text-foreground">{title}</h2>
        </div>
      </div>
      <div className="relative">
        <div ref={ref} className="scrollbar-hide -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
          {children}
        </div>
        {canLeft ? <ScrollButton side="left" onClick={() => scrollByPage(-1)} /> : null}
        {canRight ? <ScrollButton side="right" onClick={() => scrollByPage(1)} /> : null}
      </div>
    </section>
  )
}

/**
 * One playlist as a card: the cover big, then the name, numbers, its top
 * categories and why it's shown. One corner control: save, or manage for
 * the owner.
 */
export function PlaylistCard({
  playlist,
  index = 0,
  trackImpression,
  byline,
  reason,
  saved,
  onToggleSave,
  onEdit,
  onDelete,
  deleting,
  onPickCategory,
  className,
}: {
  playlist: Playlist
  index?: number
  /** Discover only: marks the card for the impression observer. */
  trackImpression?: boolean
  byline?: string | null
  reason?: string | null
  saved?: boolean
  onToggleSave?: () => void
  onEdit?: () => void
  onDelete?: () => void
  deleting?: boolean
  onPickCategory?: (id: string) => void
  className?: string
}) {
  const collaborators = playlist.collaborators?.filter((c) => c.status === "accepted").length ?? 0
  const categories = (playlist.categories ?? []).map((id) => getCategory(id)).filter((c): c is Category => Boolean(c)).slice(0, 2)
  const views = playlist.metrics?.viewCount ?? 0
  const saves = playlist.saveCount ?? 0
  return (
    <article
      data-playlist-id={trackImpression ? playlist._id : undefined}
      className={cn(
        "group relative flex animate-fade-in-up flex-col",
        deleting && "pointer-events-none opacity-40",
        className,
      )}
      style={{ animationDelay: `${Math.min(index % 20, 8) * 35}ms`, animationFillMode: "both" }}
    >
      <div className="relative">
        <PlaylistCover
          seed={playlist._id}
          types={(playlist.items ?? []).map((item) => item.contentType)}
          empty={(playlist.itemCount || 0) === 0}
          imageUrl={playlist.coverImage}
          images={(playlist as { coverImages?: string[] }).coverImages}
          rounded="rounded-up-xl"
          className="aspect-square h-auto w-full transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-[#0B1233]/80 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#FBFAF7] backdrop-blur">
          {playlist.itemCount || 0} {playlist.itemCount === 1 ? "item" : "items"}
        </span>
        {!playlist.isPublic ? (
          <span className="pointer-events-none absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[#0B1233]/80 text-[#FBFAF7]" title="Private">
            <RiLockLine className="h-3.5 w-3.5" aria-label="Private" />
          </span>
        ) : null}

        <div className="absolute right-2 top-2 z-10">
          {onEdit || onDelete ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-full bg-[#FBFAF7] text-[#0B1233] shadow-up-pop"
                  aria-label={`Actions for ${playlist.name}`}
                >
                  <RiMore2Line className="h-5 w-5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[10rem]">
                {onEdit ? (
                  <DropdownMenuItem onClick={onEdit} className="cursor-pointer rounded-lg">
                    <RiPencilLine className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                ) : null}
                {onEdit && onDelete ? <DropdownMenuSeparator /> : null}
                {onDelete ? (
                  <DropdownMenuItem onClick={onDelete} className="cursor-pointer rounded-lg text-destructive focus:text-destructive">
                    <RiDeleteBinLine className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : onToggleSave ? (
            <button
              type="button"
              onClick={onToggleSave}
              aria-pressed={saved}
              aria-label={saved ? `Unsave ${playlist.name}` : `Save ${playlist.name}`}
              className={cn(
                "grid h-9 w-9 place-items-center rounded-full shadow-up-pop transition-transform active:scale-90",
                saved ? "bg-up-orange text-[#0B1233]" : "bg-[#FBFAF7] text-[#0B1233]",
              )}
            >
              {saved ? <RiBookmarkFill className="h-[18px] w-[18px]" /> : <RiBookmarkLine className="h-[18px] w-[18px]" />}
            </button>
          ) : null}
        </div>
      </div>

      <h3 className="mt-2.5 text-[15px] font-bold leading-snug text-foreground">
        <Link
          href={`/playlists/${playlist._id}`}
          className="line-clamp-2 transition-colors before:absolute before:inset-0 group-hover:text-up-orange-ink"
        >
          {playlist.name}
        </Link>
      </h3>

      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted-foreground">
        {byline ? <span className="max-w-[10rem] truncate">{byline}</span> : null}
        {views > 0 ? (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <RiEyeLine className="h-3.5 w-3.5" aria-hidden />
            {formatCount(views)}
            <span className="sr-only">views</span>
          </span>
        ) : null}
        {saves > 0 ? (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <RiBookmarkLine className="h-3.5 w-3.5" aria-hidden />
            {formatCount(saves)}
            <span className="sr-only">saves</span>
          </span>
        ) : null}
        {collaborators > 0 ? (
          <span className="inline-flex items-center gap-1">
            <RiGroupLine className="h-3.5 w-3.5" aria-hidden />
            {collaborators + 1}
          </span>
        ) : null}
      </p>

      {reason ? <p className="mt-1 text-[12px] font-bold text-up-orange-ink">{reason}</p> : null}

      {categories.length > 0 ? (
        <div className="relative z-10 mt-2 flex flex-wrap gap-1.5">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={onPickCategory ? () => onPickCategory(category.id) : undefined}
              disabled={!onPickCategory}
              className="inline-flex h-6 items-center gap-1 rounded-full bg-up-fill px-2 text-[11px] font-semibold text-foreground enabled:hover:bg-up-orange-tint enabled:hover:text-up-orange-ink"
            >
              <CategoryIcon category={category} className="h-3 w-3" />
              {category.label}
            </button>
          ))}
        </div>
      ) : null}
    </article>
  )
}
