"use client"

/**
 * The tracker: everything the user left UP to chase, and where each one ended.
 *
 * Grouped by status rather than by date, because the question a person brings
 * to this page is "what still needs me?", not "what did I click last Tuesday".
 * Inside each group the order is deadline-ascending, set by the backend.
 *
 * Same look as search and playlists: a navy header with the numbers that
 * matter and a typo-tolerant search, then what closes soon, then the groups.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Search, Sparkles, X } from "lucide-react"
import { RiArrowDownSLine, RiCheckLine, RiInboxLine, RiTimeLine } from "react-icons/ri"
import AuthGuard from "@/components/auth-guard"
import { PageShell } from "@/components/layout/page-shell"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useTracker } from "@/contexts/tracker-context"
import { useAuth } from "@/lib/auth-context"
import { getTracker, updateStatus } from "@/lib/tracker/api"
import { trackTrackerOpen, trackTrackerStatusUpdate } from "@/lib/tracking"
import {
  BUCKET_LABELS,
  BUCKET_ORDER,
  EMPTY_BUCKETS,
  REASON_LABELS,
  STATUS_LABELS,
  hrefFor,
  issueSummary,
  type TrackerBucket,
  type TrackerBuckets,
  type TrackerEntry,
  type TrackerStatus,
} from "@/lib/tracker/types"
import { JOURNEY, closingSoon, daysLeft, journeyOf, searchEntries, trackerStats } from "@/lib/tracker/view"
import { understandQuery } from "@/lib/search/fuzzy"
import { cn } from "@/lib/utils"
import { thumbUrl } from "@/lib/media/thumb"
import { DeadlinePill, KindChip, toUpKind } from "@/components/up/kind"
import { WeeklyGoalCard } from "@/components/progress/weekly-goal-card"
import { useHorizontalScroll } from "@/hooks/use-horizontal-scroll"

/** What a person can move an entry to from this page, per bucket. */
const NEXT_STATUSES: Partial<Record<TrackerBucket, TrackerStatus[]>> = {
  needs_answer: ["submitted", "started", "not_for_me"],
  unfinished: ["submitted", "not_for_me"],
  submitted: ["accepted", "declined", "no_response"],
  awaiting_answer: ["accepted", "declined", "no_response"],
}

const BUCKET_HINTS: Record<TrackerBucket, string> = {
  needs_answer: "You left for these and never said how it went.",
  unfinished: "Started but not sent. These are the ones with time left on them.",
  submitted: "In, and still open.",
  awaiting_answer: "Closed on their end. Waiting to hear back.",
  closed: "Done, one way or another.",
}

function deadlineLabel(deadline: string | null): string | null {
  const days = daysLeft(deadline)
  if (days === null) return null
  if (days < 0) return `Closed ${Math.abs(days)}d ago`
  if (days === 0) return "Closes today"
  if (days === 1) return "Closes tomorrow"
  if (days <= 7) return `Closes in ${days} days`
  return `Closes ${new Date(deadline as string).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`
}

/** Urgency is earned by the calendar, never by the status. */
function isUrgent(deadline: string | null): boolean {
  const days = daysLeft(deadline)
  return days !== null && days >= 0 && days <= 3
}

/** Four dots: how far along this one is. Ended early shows as a muted stop. */
function Journey({ entry }: { entry: TrackerEntry }) {
  const { step, ended } = journeyOf(entry)
  const label = ended ? `Stopped after ${JOURNEY[step - 1]}` : JOURNEY[step - 1]
  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span className="flex items-center gap-[3px]" aria-hidden>
        {JOURNEY.map((name, i) => (
          <span
            key={name}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i < step ? (ended ? "w-3 bg-muted-foreground/50" : "w-3 bg-up-orange") : "w-1.5 bg-up-hairline",
            )}
          />
        ))}
      </span>
      <span className="text-[11px] font-semibold text-muted-foreground">{label}</span>
    </span>
  )
}

function StatusMenu({
  entry,
  onStatusChange,
}: {
  entry: TrackerEntry
  onStatusChange: (entryId: string, status: TrackerStatus) => void
}) {
  const options = NEXT_STATUSES[entry.bucket] ?? []
  if (options.length === 0) return null
  const needsAnswer = entry.bucket === "needs_answer"
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "relative z-10 inline-flex h-[34px] flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors",
          needsAnswer
            ? "bg-up-orange text-up-navy hover:brightness-105"
            : "bg-card text-foreground shadow-[inset_0_0_0_1.5px_hsl(var(--border))] hover:shadow-[inset_0_0_0_1.5px_var(--up-border-hover)]",
        )}
      >
        {needsAnswer ? "How did it go?" : STATUS_LABELS[entry.status] ?? "Update"}
        <RiArrowDownSLine className="h-4 w-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {options.map((status) => (
          <DropdownMenuItem key={status} onClick={() => onStatusChange(entry._id, status)} className="gap-2">
            {entry.status === status && <RiCheckLine className="h-4 w-4" aria-hidden />}
            {STATUS_LABELS[status]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function EntryRow({
  entry,
  onStatusChange,
}: {
  entry: TrackerEntry
  onStatusChange: (entryId: string, status: TrackerStatus) => void
}) {
  const label = deadlineLabel(entry.deadline)
  const meta = [
    entry.contentProvider,
    entry.status === "not_for_me" && entry.reason ? REASON_LABELS[entry.reason] : null,
    entry.bucket === "closed" ? STATUS_LABELS[entry.status] : null,
    // Their own account of what went wrong, shown back to them. A report filed
    // into silence is one people stop bothering to file.
    issueSummary(entry),
  ].filter(Boolean)

  return (
    <li className="group relative flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-up-fill sm:px-[18px]">
      {entry.contentImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbUrl(entry.contentImage, 56)}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-14 w-14 shrink-0 rounded-up-md bg-up-fill object-cover"
        />
      ) : (
        <KindChip kind={toUpKind(entry.contentType)} className="hidden xs:inline-grid" />
      )}
      <div className="min-w-0 flex-1">
        <Link
          href={hrefFor(entry)}
          className="line-clamp-2 text-[15px] font-bold leading-snug text-foreground transition-colors before:absolute before:inset-0 group-hover:text-up-orange-ink sm:line-clamp-1"
        >
          {entry.contentTitle || "Untitled listing"}
        </Link>
        {meta.length > 0 && <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">{meta.join(" · ")}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Journey entry={entry} />
          {entry.status === "accepted" ? (
            <DeadlinePill tone="ok" className="px-2 py-0.5 text-[11px]">
              Accepted
            </DeadlinePill>
          ) : label && entry.bucket !== "closed" ? (
            <DeadlinePill
              tone={isUrgent(entry.deadline) ? "soon" : "upcoming"}
              icon
              className="px-2 py-0.5 text-[11px] [&>svg]:h-3 [&>svg]:w-3"
            >
              {label}
            </DeadlinePill>
          ) : null}
        </div>
      </div>
      <StatusMenu entry={entry} onStatusChange={onStatusChange} />
    </li>
  )
}

/** The navy header: greeting, the four numbers, search and group pills. */
function TrackerHero({
  firstName,
  stats,
  search,
  onSearch,
  bucket,
  onBucket,
  counts,
}: {
  firstName: string | null
  stats: ReturnType<typeof trackerStats>
  search: string
  onSearch: (value: string) => void
  bucket: TrackerBucket | null
  onBucket: (bucket: TrackerBucket | null) => void
  counts: Record<TrackerBucket, number>
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const headline =
    stats.total === 0
      ? "Your applications live here."
      : stats.needs > 0
        ? `${firstName ? `${firstName}, ` : ""}${stats.needs} ${stats.needs === 1 ? "needs" : "need"} your answer.`
        : `All caught up${firstName ? `, ${firstName}` : ""}.`

  const tiles: { label: string; value: number; target: TrackerBucket | null; hot?: boolean }[] = [
    { label: "Need an answer", value: stats.needs, target: "needs_answer", hot: stats.needs > 0 },
    { label: "Sent", value: stats.sent, target: "submitted" },
    { label: "Waiting to hear", value: stats.waiting, target: "awaiting_answer" },
    { label: "Accepted", value: stats.accepted, target: "closed" },
  ]

  return (
    <header className="relative z-20 mt-3 overflow-hidden rounded-up-2xl bg-up-navy px-5 pb-5 pt-7 text-up-on-navy sm:mt-4 sm:px-8 sm:pb-7 sm:pt-9">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -right-24 -top-28 h-72 w-72 rounded-full bg-up-orange opacity-25 blur-3xl motion-safe:animate-[up-drift_15s_ease-in-out_infinite]" />
      </div>
      <div className="relative">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-up-orange">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Tracker
        </p>
        <h1 className="mt-2 font-display text-[28px] font-bold leading-[1.08] text-up-on-navy sm:text-[40px]">{headline}</h1>
        <p className="mt-2 max-w-lg text-[15px] text-up-on-navy-muted">
          Everything you left UP to apply for. We can&apos;t see other sites, so this is built from what you tell us on
          the way back.
        </p>

        {stats.total > 0 ? (
          <>
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {tiles.map((tile) => {
                const selected = bucket !== null && bucket === tile.target
                return (
                  <button
                    key={tile.label}
                    type="button"
                    onClick={() => onBucket(selected ? null : tile.target)}
                    aria-pressed={selected}
                    className={cn(
                      "rounded-up-lg px-3.5 py-3 text-left transition-colors",
                      selected
                        ? "bg-up-orange text-[#0B1233]"
                        : tile.hot
                          ? "bg-up-navy-subtle ring-1 ring-inset ring-up-orange"
                          : "bg-up-navy-subtle hover:ring-1 hover:ring-inset hover:ring-up-border-on-navy",
                    )}
                  >
                    <span
                      className={cn(
                        "block font-display text-[28px] font-bold leading-none tabular-nums",
                        !selected && tile.hot && "text-up-orange",
                      )}
                    >
                      {tile.value}
                    </span>
                    <span className={cn("mt-1 block text-[12px] font-semibold", selected ? "opacity-80" : "text-up-on-navy-muted")}>
                      {tile.label}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="relative mt-5">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B5847]" aria-hidden />
              <input
                ref={inputRef}
                value={search}
                onChange={(event) => onSearch(event.target.value)}
                placeholder="Find one — a title or organisation, typos are fine"
                aria-label="Search your tracker"
                enterKeyHint="search"
                autoComplete="off"
                className="h-12 w-full rounded-full border-0 bg-[#FBFAF7] pl-11 pr-11 text-[15px] text-[#0B1233] outline-none placeholder:text-[#5B5847] focus:shadow-[0_0_0_4px_rgba(255,106,0,0.45)]"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    onSearch("")
                    inputRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-[#5B5847] hover:bg-[#F2EFE8]"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              ) : null}
            </div>

            <nav aria-label="Tracker groups" className="scrollbar-hide -mx-1 mt-4 flex gap-1.5 overflow-x-auto px-1">
              {[null, ...BUCKET_ORDER].map((id) => {
                const selected = bucket === id
                const count = id === null ? stats.total : counts[id]
                if (id !== null && count === 0) return null
                return (
                  <button
                    key={id ?? "all"}
                    type="button"
                    // Tapping the open group again goes back to All, like the tiles above:
                    // it used to do nothing ("Needs an answer" was flagged as a dead click).
                    onClick={() => onBucket(selected ? null : id)}
                    aria-pressed={selected}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
                      selected
                        ? "bg-up-orange text-[#0B1233]"
                        : "border border-up-border-on-navy text-up-on-navy-muted hover:bg-up-navy-subtle hover:text-up-on-navy",
                    )}
                  >
                    {id === null ? "All" : BUCKET_LABELS[id]}
                    <span className={cn("text-[11px] tabular-nums", selected ? "opacity-80" : "text-up-on-navy-faint")}>{count}</span>
                  </button>
                )
              })}
            </nav>
          </>
        ) : null}
      </div>
    </header>
  )
}

/** "Closing soon": what still has time on it, as a row of countdown cards. */
function ClosingSoon({
  entries,
  onStatusChange,
}: {
  entries: TrackerEntry[]
  onStatusChange: (entryId: string, status: TrackerStatus) => void
}) {
  const { ref, canLeft, canRight, scrollByPage } = useHorizontalScroll<HTMLDivElement>()
  if (entries.length === 0) return null
  return (
    <section>
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-up-orange-ink">Before it&apos;s too late</p>
      <h2 className="font-display text-xl font-bold text-foreground">Closing this week</h2>
      <div className="relative mt-3">
        <div ref={ref} className="scrollbar-hide -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
          {entries.map((entry) => {
            const days = daysLeft(entry.deadline) ?? 0
            return (
              <article
                key={entry._id}
                className="group relative flex w-[240px] shrink-0 snap-start flex-col rounded-up-xl border border-border bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex items-baseline gap-1 rounded-full px-2.5 py-1 font-display font-bold tabular-nums",
                      days <= 3 ? "bg-up-orange text-[#0B1233]" : "bg-up-fill text-foreground",
                    )}
                  >
                    <RiTimeLine className="h-3.5 w-3.5 self-center" aria-hidden />
                    {days === 0 ? "Today" : days === 1 ? "1 day" : `${days} days`}
                  </span>
                  <KindChip kind={toUpKind(entry.contentType)} />
                </div>
                <Link
                  href={hrefFor(entry)}
                  className="mt-3 line-clamp-2 text-[15px] font-bold leading-snug text-foreground before:absolute before:inset-0 group-hover:text-up-orange-ink"
                >
                  {entry.contentTitle || "Untitled listing"}
                </Link>
                {entry.contentProvider ? (
                  <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">{entry.contentProvider}</p>
                ) : null}
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <Journey entry={entry} />
                  <StatusMenu entry={entry} onStatusChange={onStatusChange} />
                </div>
              </article>
            )
          })}
        </div>
        {canLeft ? (
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            aria-label="Scroll left"
            className="absolute -left-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-border bg-card shadow-up-pop [@media(hover:hover)]:grid"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
        {canRight ? (
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            aria-label="Scroll right"
            className="absolute -right-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-border bg-card shadow-up-pop [@media(hover:hover)]:grid"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>
    </section>
  )
}

function TrackerContent() {
  const { answeredAt } = useTracker()
  const { user } = useAuth()
  const userId = user?._id
  // Lazy initial state: the cached copy is there on the very first render.
  const [cached] = useState(() => readTrackerCache(userId))
  const [buckets, setBuckets] = useState<TrackerBuckets>(cached ?? EMPTY_BUCKETS)
  const [loading, setLoading] = useState(cached === null)
  const [error, setError] = useState(false)
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [bucketFilter, setBucketFilter] = useState<TrackerBucket | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 150)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const load = useCallback(async () => {
    try {
      // Every setState here sits after the await on purpose: setting state
      // synchronously in an effect body cascades an extra render.
      const data = await getTracker(true)
      setBuckets(data)
      setError(false)
      writeTrackerCache(userId, data)
    } catch {
      // With a cached copy on screen, a failed refresh keeps it rather than
      // replacing a working page with an error.
      if (!cached) setError(true)
    } finally {
      setLoading(false)
    }
  }, [userId, cached])

  useEffect(() => {
    void load()
    // Checking your own applications is using the product, so it reports. It is
    // secondary tier: opening the page once is not a session on its own.
    trackTrackerOpen()
  }, [load])

  // Answering the sheet elsewhere in the app moves an entry between buckets,
  // so this page refetches rather than showing an order it no longer has.
  useEffect(() => {
    if (answeredAt > 0) void load()
  }, [answeredAt, load])

  const handleStatusChange = useCallback(
    async (entryId: string, status: TrackerStatus) => {
      // No optimistic move here on purpose: changing an entry's status can
      // change which bucket it belongs to, and guessing that reshuffle on the
      // client would only be undone a moment later by the refetch.
      try {
        await updateStatus(entryId, status)
        trackTrackerStatusUpdate()
      } finally {
        await load()
      }
    },
    [load],
  )

  const understood = useMemo(() => understandQuery(search), [search])
  const stats = useMemo(() => trackerStats(buckets), [buckets])
  const soon = useMemo(() => closingSoon(buckets), [buckets])
  const counts = useMemo(
    () => Object.fromEntries(BUCKET_ORDER.map((b) => [b, buckets[b].length])) as Record<TrackerBucket, number>,
    [buckets],
  )
  const shown = useMemo(
    () =>
      BUCKET_ORDER.filter((b) => bucketFilter === null || b === bucketFilter).map((b) => ({
        bucket: b,
        entries: search ? searchEntries(buckets[b], understood) : buckets[b],
      })),
    [buckets, bucketFilter, search, understood],
  )
  const shownTotal = shown.reduce((sum, group) => sum + group.entries.length, 0)
  const firstName = user?.firstName?.trim() || null

  if (loading) {
    return (
      <div className="space-y-4 pt-4">
        <Skeleton className="h-[280px] w-full rounded-up-2xl" />
        {[0, 1].map((i) => (
          <div key={i} className="space-y-2.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-[148px] w-full rounded-up-xl" />
          </div>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="py-20 text-center">
        <p className="text-body-sm text-muted-foreground">We couldn&apos;t load your tracker.</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 rounded-full border border-border px-4 py-2 text-body-sm font-medium transition-colors hover:bg-accent"
        >
          Try again
        </button>
      </div>
    )
  }

  const hero = (
    <TrackerHero
      firstName={firstName}
      stats={stats}
      search={searchInput}
      onSearch={setSearchInput}
      bucket={bucketFilter}
      onBucket={setBucketFilter}
      counts={counts}
    />
  )

  if (stats.total === 0) {
    return (
      <>
        {hero}
        <div className="py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-up-lg bg-up-fill">
            <RiInboxLine className="h-6 w-6 text-muted-foreground" aria-hidden />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold">Nothing tracked yet</h2>
          <p className="mx-auto mt-2 max-w-xs text-body-sm leading-relaxed text-muted-foreground">
            When you tap Apply on a listing, it lands here — and we&apos;ll ask how it went when you get back.
          </p>
          <Link
            href="/search"
            className="mt-5 inline-flex h-11 items-center rounded-full bg-primary px-5 text-[15px] font-bold text-primary-foreground transition-[filter] hover:brightness-105"
          >
            Find something to apply for
          </Link>
        </div>
      </>
    )
  }

  const browsing = !search && bucketFilter === null

  return (
    <>
      {hero}
      <div className="space-y-[26px] pt-6">
        {browsing ? <ClosingSoon entries={soon} onStatusChange={handleStatusChange} /> : null}
        {/* Weekly apply goal and level (lib/progress). */}
        {browsing ? <WeeklyGoalCard /> : null}

        {search ? (
          <div>
            <h2 className="font-display text-xl font-bold text-foreground">
              {shownTotal} {shownTotal === 1 ? "match" : "matches"} for “{search}”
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

        {shownTotal === 0 ? (
          <div className="rounded-up-xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <h2 className="font-display text-lg font-bold">Nothing here matches</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Try another word, or show every group.</p>
            <button
              type="button"
              onClick={() => {
                setSearchInput("")
                setBucketFilter(null)
              }}
              className="mt-4 min-h-11 rounded-full px-5 text-sm font-bold text-up-orange-ink hover:bg-up-orange-tint"
            >
              Show everything
            </button>
          </div>
        ) : null}

        {shown.map(({ bucket, entries }) => {
          if (entries.length === 0) return null
          return (
            <section key={bucket}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-foreground">{BUCKET_LABELS[bucket]}</h2>
                <span className="font-display text-[13px] font-bold tabular-nums text-muted-foreground">{entries.length}</span>
              </div>
              <p className="mb-3 mt-0.5 text-[13px] text-muted-foreground">{BUCKET_HINTS[bucket]}</p>

              {/* "Needs an answer" is the one highlighted bucket: an orange ring
                  around its panel. The others stay quiet white panels. */}
              <ul
                className={cn(
                  "divide-y divide-up-hairline overflow-hidden rounded-up-xl border bg-card",
                  bucket === "needs_answer" ? "border-up-orange shadow-[0_0_0_3px_var(--up-orange-tint)]" : "border-border",
                )}
              >
                {entries.map((entry) => (
                  <EntryRow key={entry._id} entry={entry} onStatusChange={handleStatusChange} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}

/**
 * The last tracker this account loaded on this device. /tracker was the slowest page
 * (p75 4.9 s to show): the header waited for sign-in, then the fetch. With a copy
 * here the page paints at once and refreshes underneath. Keyed by account, so a
 * shared device never shows one person another's list; dropped after a week.
 */
const TRACKER_CACHE_PREFIX = "up:tracker:"
const TRACKER_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

function readTrackerCache(userId: string | undefined): TrackerBuckets | null {
  if (!userId || typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(TRACKER_CACHE_PREFIX + userId)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { savedAt: number; buckets: TrackerBuckets }
    if (!parsed?.buckets || Date.now() - parsed.savedAt > TRACKER_CACHE_MAX_AGE_MS) return null
    return { ...EMPTY_BUCKETS, ...parsed.buckets }
  } catch {
    return null
  }
}

function writeTrackerCache(userId: string | undefined, buckets: TrackerBuckets) {
  if (!userId || typeof window === "undefined") return
  try {
    window.localStorage.setItem(TRACKER_CACHE_PREFIX + userId, JSON.stringify({ savedAt: Date.now(), buckets }))
  } catch {
    // Full or blocked storage: the page still works, just without the head start.
  }
}

export default function TrackerPage() {
  return (
    <AuthGuard>
      <PageShell>
        <div className="mx-auto w-full max-w-[820px] pb-10">
          <TrackerContent />
        </div>
      </PageShell>
    </AuthGuard>
  )
}
