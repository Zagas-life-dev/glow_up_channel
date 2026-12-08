"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  BadgeCheck,
  BarChart3,
  BookOpen,
  Briefcase,
  Code2,
  Coins,
  FlaskConical,
  Globe,
  GraduationCap,
  HandHeart,
  Handshake,
  Headset,
  HeartPulse,
  Home,
  Laptop,
  LayoutGrid,
  Leaf,
  Lightbulb,
  Megaphone,
  Mic,
  Palette,
  Rocket,
  Scale,
  School,
  Search,
  Sparkles,
  Sprout,
  Star,
  Tent,
  Trophy,
  Truck,
  Users,
  UtensilsCrossed,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import {
  CATEGORY_GROUPS,
  categoriesForFeed,
  getCategory,
  type Category,
  type CategoryFeed,
} from "@/lib/categories"
import { searchCategories, understandQuery } from "@/lib/search/fuzzy"
import { useCategoryData } from "@/hooks/use-category-data"

const ICONS: Record<string, LucideIcon> = {
  rocket: Rocket,
  code: Code2,
  chart: BarChart3,
  lightbulb: Lightbulb,
  briefcase: Briefcase,
  coins: Coins,
  megaphone: Megaphone,
  palette: Palette,
  school: School,
  heart: HeartPulse,
  wrench: Wrench,
  leaf: Leaf,
  sprout: Sprout,
  flask: FlaskConical,
  hands: HandHeart,
  scale: Scale,
  users: Users,
  headset: Headset,
  truck: Truck,
  utensils: UtensilsCrossed,
  sparkles: Sparkles,
  home: Home,
  trophy: Trophy,
  graduation: GraduationCap,
  seedling: Sprout,
  star: Star,
  female: Users,
  laptop: Laptop,
  globe: Globe,
  badge: BadgeCheck,
  book: BookOpen,
  mic: Mic,
  tent: Tent,
  handshake: Handshake,
}

export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  const Icon = ICONS[category.icon] ?? LayoutGrid
  return <Icon className={className} aria-hidden />
}

/** The search page's tab id for a feed, for "search all listings" links. */
const SEARCH_TAB: Record<CategoryFeed | "all", string | null> = {
  all: null,
  jobs: "jobs",
  events: "events",
  opportunities: "opportunities",
  resources: "resources",
}

export interface CategoryPickerProps {
  /** Which feed's counts to show and filter. "all" sums every feed. */
  feed: CategoryFeed | "all"
  value: string | null
  onChange: (id: string | null) => void
  className?: string
  /** Smaller pill for tight bars (the home tab bar). */
  compact?: boolean
  /** Opened from outside, e.g. by the first-visit tutorial. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/**
 * The "Categories" button and the sheet it opens.
 *
 * The sheet has its own search box: it filters the categories on every
 * keystroke, locally (no request), and forgives typos — "enterprenur",
 * "codding" and "scholarhip" all find their chip. Typing something that is no
 * category offers to search every listing for it instead.
 */
export function CategoryPicker({
  feed,
  value,
  onChange,
  className,
  compact = false,
  open: openProp,
  onOpenChange,
}: CategoryPickerProps) {
  const router = useRouter()
  const data = useCategoryData()
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = (next: boolean) => {
    setOpenState(next)
    onOpenChange?.(next)
  }
  const [query, setQuery] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) setQuery("")
  }, [open])

  const rows = useMemo(() => categoriesForFeed(feed, data?.counts), [feed, data])
  const matches = useMemo(() => searchCategories(rows, query), [rows, query])
  const selected = getCategory(value)
  const trimmed = query.trim()
  const corrected = useMemo(() => (trimmed ? understandQuery(trimmed).corrected : null), [trimmed])

  const pick = (id: string | null) => {
    onChange(id)
    setOpen(false)
  }

  const searchListings = () => {
    const params = new URLSearchParams({ q: corrected ?? trimmed })
    const tab = SEARCH_TAB[feed]
    if (tab) params.set("tab", tab)
    setOpen(false)
    router.push(`/search?${params.toString()}`)
  }

  return (
    <>
      <div className={cn("inline-flex shrink-0 items-center", className)} data-tour="category-button">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={selected ? `Category: ${selected.label}. Change category` : "Browse categories"}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border font-semibold transition-colors",
            compact ? "h-9 px-3 text-[13px]" : "h-10 px-4 text-sm",
            selected
              ? "border-transparent bg-up-solid text-up-on-solid"
              : "border-border bg-card text-foreground hover:border-up-border-hover",
          )}
        >
          {selected ? (
            <CategoryIcon category={selected} className="h-4 w-4" />
          ) : (
            <LayoutGrid className="h-4 w-4 text-up-orange" aria-hidden />
          )}
          <span className={cn("max-w-[9.5rem] truncate", compact && !selected && "hidden sm:inline")}>
            {selected ? selected.label : "Categories"}
          </span>
        </button>
        {selected ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Clear category"
            className="-ml-1 grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-up-fill hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-w-2xl px-4 pt-5 sm:px-6"
          onOpenAutoFocus={(event) => {
            // Focus the box, not the close button, so typing starts at once.
            event.preventDefault()
            inputRef.current?.focus()
          }}
        >
          <SheetHeader className="text-left">
            <SheetTitle>Browse by category</SheetTitle>
            <SheetDescription className="text-sm text-muted-foreground">
              Pick one, or type to find it. Typos are fine.
            </SheetDescription>
          </SheetHeader>

          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                event.preventDefault()
                if (matches[0] && trimmed) pick(matches[0].category.id)
                else if (trimmed) searchListings()
              }}
              placeholder="Tech, career, startups, scholarships…"
              aria-label="Search categories"
              className="h-12 w-full rounded-full border border-border bg-background pl-11 pr-11 text-base outline-none placeholder:text-muted-foreground focus:border-up-orange"
              enterKeyHint="search"
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("")
                  inputRef.current?.focus()
                }}
                aria-label="Clear"
                className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-up-fill"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>

          <div className="mt-4 pb-2">
            {trimmed ? (
              <>
                {matches.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {matches.map(({ category, count }) => (
                      <CategoryChip
                        key={category.id}
                        category={category}
                        count={count}
                        active={category.id === value}
                        onClick={() => pick(category.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No category called &ldquo;{trimmed}&rdquo;
                    {corrected ? (
                      <>
                        {" "}
                        — did you mean <span className="font-semibold text-foreground">{corrected}</span>?
                      </>
                    ) : null}
                  </p>
                )}
                <button
                  type="button"
                  onClick={searchListings}
                  className="mt-4 flex w-full items-center gap-3 rounded-up-lg border border-dashed border-border px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors hover:border-up-border-hover hover:bg-up-fill"
                >
                  <Search className="h-4 w-4 shrink-0 text-up-orange" aria-hidden />
                  <span className="min-w-0 truncate">
                    Search all listings for &ldquo;{corrected ?? trimmed}&rdquo;
                  </span>
                </button>
              </>
            ) : (
              <div className="space-y-5">
                {value ? (
                  <button
                    type="button"
                    onClick={() => pick(null)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                    Show everything
                  </button>
                ) : null}
                {CATEGORY_GROUPS.map((group) => {
                  const inGroup = rows.filter((row) => row.category.group === group.id)
                  if (inGroup.length === 0) return null
                  return (
                    <section key={group.id}>
                      <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                        {group.label}
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {inGroup.map(({ category, count }) => (
                          <CategoryChip
                            key={category.id}
                            category={category}
                            count={count}
                            active={category.id === value}
                            onClick={() => pick(category.id)}
                          />
                        ))}
                      </div>
                    </section>
                  )
                })}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

function CategoryChip({
  category,
  count,
  active,
  onClick,
}: {
  category: Category
  count: number | null
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
        active
          ? "border-transparent bg-up-solid text-up-on-solid"
          : "border-border bg-card text-foreground hover:border-up-border-hover hover:bg-up-fill",
      )}
    >
      <CategoryIcon category={category} className={cn("h-4 w-4", active ? "" : "text-up-orange")} />
      {category.label}
      {count !== null ? (
        <span className={cn("tabular-nums text-xs", active ? "opacity-80" : "text-muted-foreground")}>{count}</span>
      ) : null}
    </button>
  )
}
