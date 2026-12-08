"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, Clock, Globe, History, LayoutGrid, Sparkles, Star, TrendingUp } from "lucide-react"
import { clearRecentSearches, readRecentSearches } from "@/lib/search/recent"
import { cn } from "@/lib/utils"
import type { SearchTab } from "@/hooks/use-search-feed"
import { categoriesForFeed } from "@/lib/categories"
import { useCategoryData } from "@/hooks/use-category-data"
import { CategoryIcon } from "@/components/categories/category-picker"

// Title words too generic to be worth suggesting as a search.
const GENERIC = new Set(
  "africa african programme program 2025 2026 2027 opportunity opportunities apply applications application call open international global annual world".split(" "),
)

export type QuickPick = "closing" | "new" | "remote"

/**
 * What the search page shows before anything is typed: three quick picks,
 * the biggest categories for the chosen type as tiles, and the words live
 * listings use most, as one-tap searches. Everything here is one tap from a
 * result list.
 */
export function DiscoverPanel({
  tab,
  onSearch,
  onPickCategory,
  onQuick,
  onSeeAllCategories,
  signedIn,
  firstName,
  tagWeights,
}: {
  tab: SearchTab
  onSearch: (term: string) => void
  onPickCategory: (id: string) => void
  onQuick: (pick: QuickPick) => void
  onSeeAllCategories: () => void
  signedIn: boolean
  firstName?: string | null
  /** The reader's interest tags (tag id → 0..1), from their profile. */
  tagWeights?: Map<string, number> | null
}) {
  const data = useCategoryData()
  const [recent, setRecent] = useState<string[]>([])
  useEffect(() => setRecent(readRecentSearches()), [])

  // Categories that fit the reader's profile: each scores the sum of its
  // tags' weights in their interests, skills and communities.
  const forYou = useMemo(() => {
    if (!signedIn || !tagWeights || tagWeights.size === 0) return []
    return categoriesForFeed(tab === "all" ? "all" : tab, data?.counts)
      .map((row) => ({ ...row, score: row.category.tags.reduce((sum, tag) => sum + (tagWeights.get(tag) ?? 0), 0) }))
      .filter((row) => row.score > 0.2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
  }, [signedIn, tagWeights, tab, data])
  const tiles = useMemo(
    () => categoriesForFeed(tab === "all" ? "all" : tab, data?.counts).filter((row) => row.category.group !== "people").slice(0, 9),
    [tab, data],
  )
  const trending = useMemo(
    () =>
      (data?.vocab ?? [])
        .filter(([word]) => word.length >= 4 && !GENERIC.has(word))
        .slice(0, 14)
        .map(([word]) => word),
    [data],
  )

  const picks: { id: QuickPick; title: string; hint: string; icon: typeof Clock; tone: string }[] = [
    { id: "closing", title: "Closing this week", hint: "Apply before it's gone", icon: Clock, tone: "bg-up-orange text-[#0B1233]" },
    { id: "new", title: "Just added", hint: "Posted in the last 7 days", icon: Sparkles, tone: "bg-up-navy text-up-on-navy" },
    { id: "remote", title: "Remote & online", hint: "From anywhere", icon: Globe, tone: "border border-border bg-card text-foreground" },
  ]

  return (
    <div className="space-y-8">
      {recent.length > 0 ? (
        <section aria-labelledby="recent-searches" className="-mb-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 id="recent-searches" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
              <History className="h-3.5 w-3.5" aria-hidden />
              Recent
            </h2>
            <button
              type="button"
              onClick={() => {
                clearRecentSearches()
                setRecent([])
              }}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          </div>
          <div className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1">
            {recent.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSearch(q)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-up-fill px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-up-orange-tint"
              >
                <History className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                {q}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="quick-picks">
        <h2 id="quick-picks" className="sr-only">Quick picks</h2>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {picks.map((pick, i) => (
            <button
              key={pick.id}
              type="button"
              onClick={() => onQuick(pick.id)}
              style={{ animationDelay: `${i * 60}ms`, animationFillMode: "both" }}
              className={cn(
                "group flex min-h-[112px] flex-col justify-between rounded-up-xl p-3.5 text-left transition-transform duration-200 animate-fade-in-up hover:-translate-y-0.5 sm:min-h-[128px] sm:p-4",
                pick.tone,
              )}
            >
              <pick.icon className="h-5 w-5" aria-hidden />
              <span>
                <span className="block font-display text-[15px] font-bold leading-tight sm:text-lg">{pick.title}</span>
                <span className="mt-0.5 hidden text-xs opacity-75 sm:block">{pick.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {forYou.length > 0 ? (
        <section aria-labelledby="for-you" className="rounded-up-2xl bg-up-navy p-4 text-up-on-navy sm:p-5">
          <h2 id="for-you" className="flex items-center gap-1.5 font-display text-lg font-bold text-up-on-navy">
            <Star className="h-4 w-4 text-up-orange" aria-hidden />
            Picked for you{firstName ? `, ${firstName}` : ""}
          </h2>
          <p className="mt-0.5 text-xs text-up-on-navy-muted">From the interests and skills on your profile.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {forYou.map(({ category, count }) => (
              <button
                key={category.id}
                type="button"
                onClick={() => onPickCategory(category.id)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-up-border-on-navy bg-up-navy-subtle px-3.5 text-[13px] font-semibold text-up-on-navy transition-colors hover:border-up-orange"
              >
                <CategoryIcon category={category} className="h-4 w-4 text-up-orange" />
                {category.label}
                {count !== null ? <span className="text-xs tabular-nums text-up-on-navy-faint">{count}</span> : null}
              </button>
            ))}
          </div>
        </section>
      ) : !signedIn ? (
        <section className="flex items-center gap-3 rounded-up-xl border border-dashed border-border bg-card px-4 py-3.5">
          <Star className="h-5 w-5 shrink-0 text-up-orange" aria-hidden />
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">Get picks made for you.</span> Sign in and search puts
            your fields first.
          </p>
          <Link
            href="/login?callbackUrl=%2Fsearch"
            className="shrink-0 rounded-full bg-up-solid px-4 py-2 text-sm font-semibold text-up-on-solid"
          >
            Sign in
          </Link>
        </section>
      ) : null}

      <section aria-labelledby="browse-categories">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 id="browse-categories" className="font-display text-xl font-bold text-foreground">
            Browse by category
          </h2>
          <button
            type="button"
            onClick={onSeeAllCategories}
            className="inline-flex items-center gap-1 text-sm font-semibold text-up-orange-ink hover:underline"
          >
            <LayoutGrid className="h-4 w-4" aria-hidden />
            See all
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {tiles.map(({ category, count }, i) => (
            <button
              key={category.id}
              type="button"
              onClick={() => onPickCategory(category.id)}
              style={{ animationDelay: `${120 + i * 40}ms`, animationFillMode: "both" }}
              className={cn(
                "group relative flex flex-col justify-between overflow-hidden rounded-up-xl border border-border bg-card p-4 text-left transition-all duration-200 animate-fade-in-up hover:-translate-y-0.5 hover:border-up-border-hover hover:shadow-up-pop",
                i === 0 ? "col-span-2 min-h-[140px] sm:row-span-2 sm:min-h-0" : "min-h-[112px]",
              )}
            >
              <span
                className={cn(
                  "grid place-items-center rounded-full bg-up-orange-tint text-up-orange-ink transition-transform duration-300 group-hover:scale-110",
                  i === 0 ? "h-12 w-12" : "h-9 w-9",
                )}
              >
                <CategoryIcon category={category} className={i === 0 ? "h-6 w-6" : "h-[18px] w-[18px]"} />
              </span>
              <span className="mt-4">
                <span className={cn("block font-semibold leading-tight text-foreground", i === 0 ? "font-display text-2xl" : "text-[15px]")}>
                  {category.label}
                </span>
                {count !== null ? (
                  <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    {count} live
                    <ArrowRight className="h-3 w-3 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
                  </span>
                ) : null}
              </span>
              {/* A large faint icon in the corner of the lead tile. */}
              {i === 0 ? (
                <CategoryIcon
                  category={category}
                  className="pointer-events-none absolute -bottom-6 -right-6 h-32 w-32 text-up-orange opacity-[0.07]"
                />
              ) : null}
            </button>
          ))}
        </div>
      </section>

      {trending.length > 0 ? (
        <section aria-labelledby="trending">
          <h2 id="trending" className="mb-3 flex items-center gap-1.5 font-display text-xl font-bold text-foreground">
            <TrendingUp className="h-5 w-5 text-up-orange" aria-hidden />
            On UP right now
          </h2>
          <div className="flex flex-wrap gap-2">
            {trending.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => onSearch(word)}
                className="h-9 rounded-full border border-border bg-card px-3.5 text-[13px] font-semibold capitalize text-foreground transition-colors hover:border-up-orange hover:bg-up-orange-tint"
              >
                {word}
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
