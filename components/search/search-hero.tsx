"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowUpRight, CornerDownLeft, Search, Sparkles, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { SearchTab } from "@/hooks/use-search-feed"
import { categoriesForFeed, type Category } from "@/lib/categories"
import { autocomplete, searchCategories, understandQuery } from "@/lib/search/fuzzy"
import { useCategoryData } from "@/hooks/use-category-data"
import { CategoryIcon } from "@/components/categories/category-picker"

export const SEARCH_TABS: { id: SearchTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "opportunities", label: "Opportunities" },
  { id: "events", label: "Events" },
  { id: "jobs", label: "Jobs" },
  { id: "resources", label: "Resources" },
]

const EXAMPLES = [
  "fully funded scholarships",
  "remote design jobs",
  "tech events in Lagos",
  "grants for founders",
  "free courses with certificates",
  "internships for students",
]

type Suggestion =
  | { kind: "fix"; text: string }
  | { kind: "category"; category: Category; count: number | null }
  | { kind: "word"; text: string }

/**
 * The search page's header: a navy panel with one big search field.
 *
 * Big and calm before a search (the Discover state), then it tightens into a
 * sticky bar once there are results, so the box and the type switch stay in
 * reach while scrolling.
 *
 * While typing, a panel under the field suggests — instantly and locally, no
 * request — the typo fix, matching categories and word completions from live
 * titles. Arrow keys move through them, Enter takes one.
 */
export function SearchHero({
  value,
  onChange,
  tab,
  onTab,
  tabCounts,
  compact,
  onPickCategory,
  firstName,
}: {
  value: string
  onChange: (value: string) => void
  tab: SearchTab
  onTab: (tab: SearchTab) => void
  /** Results per type, shown on the type pills once a search has run. */
  tabCounts?: Partial<Record<SearchTab, number>>
  compact: boolean
  onPickCategory: (id: string) => void
  /** Signed-in reader's first name, for the greeting. */
  firstName?: string | null
}) {
  const data = useCategoryData()
  const inputRef = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)
  const [example, setExample] = useState(0)

  // A placeholder that cycles through real things people look for.
  useEffect(() => {
    if (value) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) return
    const timer = window.setInterval(() => setExample((i) => (i + 1) % EXAMPLES.length), 2600)
    return () => window.clearInterval(timer)
  }, [value])

  const trimmed = value.trim()
  const suggestions = useMemo<Suggestion[]>(() => {
    if (!trimmed) return []
    const out: Suggestion[] = []
    const fix = understandQuery(trimmed).corrected
    if (fix && fix.toLowerCase() !== trimmed.toLowerCase()) out.push({ kind: "fix", text: fix })
    const feed = tab === "all" ? "all" : tab
    for (const row of searchCategories(categoriesForFeed(feed, data?.counts), trimmed).slice(0, 3)) {
      out.push({ kind: "category", category: row.category, count: row.count })
    }
    const words = trimmed.split(/\s+/)
    const last = words[words.length - 1] ?? ""
    const head = words.slice(0, -1).join(" ")
    for (const word of autocomplete(last, 4)) {
      out.push({ kind: "word", text: head ? `${head} ${word}` : word })
    }
    return out.slice(0, 7)
  }, [trimmed, tab, data])

  useEffect(() => setActive(-1), [trimmed])

  const open = focused && suggestions.length > 0

  const take = (s: Suggestion) => {
    if (s.kind === "category") {
      onPickCategory(s.category.id)
      onChange("")
    } else {
      onChange(s.text)
    }
    setActive(-1)
    inputRef.current?.blur()
  }

  return (
    <header
      className={cn(
        "relative z-30 overflow-visible rounded-up-2xl bg-up-navy text-up-on-navy transition-[padding] duration-300",
        compact ? "sticky top-2 px-3 py-3 sm:px-4 shadow-up-pop" : "mt-3 px-5 pb-5 pt-7 sm:mt-4 sm:px-8 sm:pb-7 sm:pt-10",
      )}
    >
      {/* One slow orange glow, the only colour beside navy. Motion, not palette. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-up-2xl">
        <div
          className={cn(
            "absolute -right-24 -top-24 h-72 w-72 rounded-full bg-up-orange opacity-25 blur-3xl motion-safe:animate-[up-drift_14s_ease-in-out_infinite]",
            compact && "opacity-10",
          )}
        />
      </div>

      <div className="relative">
        {!compact ? (
          <>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-up-orange">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Discover
            </p>
            <h1 className="mt-2 font-display text-[30px] font-bold leading-[1.05] text-up-on-navy sm:text-[44px]">
              {firstName ? `Hey ${firstName}, what's next?` : "Find your next move."}
            </h1>
            <p className="mt-2 max-w-md text-[15px] text-up-on-navy-muted">
              {firstName
                ? "Search everything on UP — your fields come first. Typos are fine."
                : "Jobs, scholarships, events and free courses — one search. Typos are fine."}
            </p>
          </>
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
              } else if (event.key === "Escape") {
                inputRef.current?.blur()
              }
            }}
            placeholder={`Try “${EXAMPLES[example]}”`}
            aria-label="Search listings"
            role="combobox"
            aria-expanded={open}
            aria-controls="search-suggestions"
            aria-activedescendant={active >= 0 ? `search-suggestion-${active}` : undefined}
            enterKeyHint="search"
            autoComplete="off"
            className={cn(
              "w-full rounded-full border-0 bg-[#FBFAF7] text-[#0B1233] outline-none ring-0 transition-shadow placeholder:text-[#5B5847] focus:shadow-[0_0_0_4px_rgba(255,106,0,0.45)]",
              compact ? "h-11 pl-10 pr-11 text-[15px]" : "h-14 pl-12 pr-14 text-base sm:h-16 sm:pl-14 sm:text-lg",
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
              id="search-suggestions"
              role="listbox"
              className="absolute inset-x-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-up-xl border border-border bg-card py-1.5 text-foreground shadow-up-pop animate-in fade-in slide-in-from-top-1"
            >
              {suggestions.map((s, i) => (
                <li
                  key={`${s.kind}-${i}`}
                  id={`search-suggestion-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => take(s)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm",
                    i === active && "bg-up-fill",
                  )}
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
                        <span className="text-muted-foreground"> · category</span>
                      </span>
                      {s.count !== null ? (
                        <span className="text-xs tabular-nums text-muted-foreground">{s.count}</span>
                      ) : null}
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

        <nav
          aria-label="Type of listing"
          className={cn("scrollbar-hide -mx-1 flex gap-1.5 overflow-x-auto px-1", compact ? "mt-2.5" : "mt-5")}
        >
          {SEARCH_TABS.map((t) => {
            const selected = tab === t.id
            const count = tabCounts?.[t.id]
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTab(t.id)}
                aria-pressed={selected}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold transition-colors",
                  compact ? "h-8 px-3 text-[13px]" : "h-9 px-4 text-sm",
                  selected
                    ? "bg-up-orange text-[#0B1233]"
                    : "border border-up-border-on-navy text-up-on-navy-muted hover:bg-up-navy-subtle hover:text-up-on-navy",
                )}
              >
                {t.label}
                {count !== undefined ? (
                  <span className={cn("tabular-nums text-[11px]", selected ? "opacity-80" : "text-up-on-navy-faint")}>
                    {count}
                  </span>
                ) : null}
              </button>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
