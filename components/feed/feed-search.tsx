"use client"

/**
 * Searching one feed, in two parts that open together:
 *
 *   FeedSearchBar   takes the "where you are" line in the header. Tap it to type.
 *   FeedSentence    drops down under the header and pushes the shelves down:
 *                   "Show me [internships] for [students] in [Tech]".
 *
 * Opening it does not bring the keyboard up: most people only need the blanks.
 */

import { useState } from "react"
import { RiArrowDownSLine, RiCheckLine, RiCloseLine, RiSearchLine } from "react-icons/ri"
import { CategoryIcon } from "@/components/categories/category-picker"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { getCategory, type CategoryFeed } from "@/lib/categories"
import { NO_WORDS, pickWord, readyMade, wordLabel, wordOptions, type Listing, type Words } from "@/lib/feed-shelves"
import { cn } from "@/lib/utils"

export type FeedSearchState = { text: string; words: Words }
export const EMPTY_SEARCH: FeedSearchState = { text: "", words: NO_WORDS }

export function isSearching(search: FeedSearchState | null): search is FeedSearchState {
  return search !== null && (search.text.trim() !== "" || search.words.some(Boolean))
}

export function FeedSearchButton({ feed, onOpen }: { feed: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Search ${feed}`}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-up-border-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-up-orange"
    >
      <RiSearchLine className="h-[18px] w-[18px]" aria-hidden />
    </button>
  )
}

export function FeedSearchBar({
  feed,
  text,
  onText,
  onClose,
  closeLabel = "Close search",
}: {
  feed: string
  text: string
  onText: (text: string) => void
  onClose: () => void
  closeLabel?: string
}) {
  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        // Done typing: put the keyboard away so the results show.
        ;(document.activeElement as HTMLElement | null)?.blur()
      }}
      className="flex w-full origin-right items-center gap-2 duration-200 animate-in fade-in-0 slide-in-from-right-8 motion-reduce:animate-none"
    >
      <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full border-[1.5px] border-border bg-card px-4 transition-colors focus-within:border-up-orange hover:border-up-border-hover">
        <RiSearchLine className="h-5 w-5 shrink-0 text-up-orange-ink" aria-hidden />
        <input
          type="search"
          value={text}
          onChange={(event) => onText(event.target.value)}
          onKeyDown={(event) => event.key === "Escape" && onClose()}
          placeholder={`Type to search ${feed}`}
          aria-label={`Search ${feed}`}
          enterKeyHint="search"
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-up-fill text-foreground transition-colors hover:bg-up-orange-tint focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-up-orange"
      >
        <RiCloseLine className="h-5 w-5" aria-hidden />
      </button>
    </form>
  )
}

const QUESTION = ["What are you after?", "Who is it for?", "Which field?"]
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export type SentenceOption = { id: string; label: string; count: number }
export type ReadyPick = { key: string; label: string; count: number; on: boolean; onPick: () => void }

/** "Show me [ ] for [ ] in [ ]": three blanks, how many are left, and ready-made picks. */
export function Sentence({
  words,
  label,
  options,
  onPick,
  count,
  countLabel,
  onReset,
  ready,
}: {
  words: Words
  /** What a blank reads as now. */
  label: (blank: number) => string
  options: (blank: number) => SentenceOption[]
  onPick: (blank: number, id: string) => void
  /** How many match everything asked so far. */
  count: number
  countLabel: string
  /** Null while nothing is asked. */
  onReset: (() => void) | null
  ready: ReadyPick[]
}) {
  const [blank, setBlank] = useState<number | null>(null)
  // The sheet keeps its words while it slides away.
  const [shown, setShown] = useState(0)

  const word = (i: number) => (
    <button
      type="button"
      onClick={() => {
        setShown(i)
        setBlank(i)
      }}
      aria-haspopup="dialog"
      aria-label={`${QUESTION[i]} Now: ${label(i)}`}
      className={cn(
        "inline rounded-[10px] px-2.5 pb-[5px] pt-1 leading-[1.3] transition-colors [-webkit-box-decoration-break:clone] [box-decoration-break:clone] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6FF3F]",
        words[i] ? "bg-up-orange text-[#0B1233]" : "bg-white/[0.14] text-[#FBFAF7] hover:bg-white/20",
      )}
    >
      {label(i)}
      <RiArrowDownSLine className="ml-0.5 inline-block h-[0.95em] w-[0.95em] align-[-0.12em]" aria-hidden />
    </button>
  )

  return (
    <section aria-label="Fill in the blanks" className="pb-5">
      <div className="rounded-[24px] bg-up-navy px-[18px] pb-4 pt-5 text-[#FBFAF7] md:px-8 md:pt-7 dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]">
        <p className="font-display text-[20px] font-bold leading-[1.85] md:text-[27px]">
          Show me {word(0)} for {word(1)} in {word(2)}
        </p>
        <div className="mt-3.5 flex items-baseline gap-2.5 border-t border-white/[0.14] pt-3.5 text-[14px] font-semibold text-[#FBFAF7]" aria-live="polite">
          <b className="font-display text-[30px] font-extrabold leading-none tabular-nums text-[#D6FF3F]">{count.toLocaleString("en-US")}</b>
          <span className="opacity-80">{countLabel}</span>
          {onReset ? (
            <button
              type="button"
              onClick={onReset}
              className="ml-auto min-h-9 text-[13.5px] font-bold underline underline-offset-[3px] hover:text-up-orange"
            >
              Start over
            </button>
          ) : null}
        </div>
      </div>

      {ready.length > 0 ? (
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 [&::-webkit-scrollbar]:hidden">
          {ready.map((row) => (
            <button
              key={row.key}
              type="button"
              aria-pressed={row.on}
              onClick={row.onPick}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-bold transition-colors",
                row.on ? "bg-up-solid text-up-on-solid" : "bg-up-fill text-foreground hover:bg-up-orange-tint",
              )}
            >
              {capital(row.label)}
              <span className="text-[12px] font-semibold tabular-nums opacity-70">{row.count}</span>
            </button>
          ))}
        </div>
      ) : null}

      <Sheet open={blank !== null} onOpenChange={(open) => !open && setBlank(null)}>
        <SheetContent side="bottom" className="mx-auto max-h-[78dvh] max-w-xl px-4 pt-5 sm:px-6">
          <SheetHeader>
            <SheetTitle>{QUESTION[shown]}</SheetTitle>
            <SheetDescription className="sr-only">Pick one to change the sentence.</SheetDescription>
          </SheetHeader>
          <ul className="mt-2">
            {(blank === null && !shown ? [] : options(shown)).map((option) => {
              const category = getCategory(option.id)
              const on = words[shown] === option.id
              return (
                <li key={option.id} className="border-t border-up-hairline first:border-t-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      onPick(shown, option.id)
                      setBlank(null)
                    }}
                    className={cn(
                      "flex min-h-[50px] w-full items-center gap-3 text-left text-[15px] font-semibold hover:text-up-orange-ink",
                      on ? "font-extrabold text-up-orange-ink" : "text-foreground",
                    )}
                  >
                    {category ? (
                      <CategoryIcon category={category} className="h-5 w-5 text-up-orange-ink" />
                    ) : (
                      <RiCheckLine className={cn("h-5 w-5 text-up-orange-ink", !on && "opacity-0")} aria-hidden />
                    )}
                    {capital(option.label)}
                    <span className="ml-auto text-[14px] font-bold tabular-nums text-muted-foreground">{option.count.toLocaleString("en-US")}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </section>
  )
}

export function FeedSentence({
  feed,
  items,
  search,
  onSearch,
  count,
}: {
  feed: CategoryFeed
  items: Listing[]
  search: FeedSearchState
  onSearch: (search: FeedSearchState) => void
  /** Listings matching everything asked so far. */
  count: number
}) {
  const { words } = search
  return (
    <Sentence
      words={words}
      label={(i) => wordLabel(feed, i, words[i])}
      options={(i) => wordOptions(feed, items, words, i)}
      onPick={(i, id) => onSearch({ ...search, words: pickWord(items, words, i, id) })}
      count={count}
      countLabel={feed === "resources" ? "to use" : "open now"}
      onReset={isSearching(search) ? () => onSearch(EMPTY_SEARCH) : null}
      ready={readyMade(feed, items).map((row) => {
        const on = row.words.every((id, i) => id === words[i])
        return { key: row.words.join(), label: row.label, count: row.count, on, onPick: () => onSearch({ ...search, words: on ? NO_WORDS : row.words }) }
      })}
    />
  )
}
