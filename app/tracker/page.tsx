"use client"

/**
 * The tracker: everything the person left UP to chase, and where each one ended.
 *
 *   /tracker                 one question at a time, then only what still needs them
 *   /tracker?view=calendar   the same listings on the day they close
 *
 * The calendar's X sits where Search was, and Search moves to where the title was, so
 * the same corner always leads back to the questions.
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import type { IconType } from "react-icons"
import {
  RiArchiveLine,
  RiArrowDownSLine,
  RiCalendarEventLine,
  RiEditLine,
  RiInboxLine,
  RiMore2Line,
  RiSendPlaneLine,
  RiTrophyLine,
} from "react-icons/ri"
import AuthGuard from "@/components/auth-guard"
import { FeedSearchBar, FeedSearchButton } from "@/components/feed/feed-search"
import { BLEED, Row } from "@/components/feed/shelf-parts"
import { PageShell } from "@/components/layout/page-shell"
import { WeeklyGoalCard } from "@/components/progress/weekly-goal-card"
import { QuestionDeck } from "@/components/tracker/question-deck"
import { TrackerCalendar } from "@/components/tracker/tracker-calendar"
import { EntryPicture, EntryRow, QuietButton, StatusSheet, statusWord, titleOf } from "@/components/tracker/tracker-parts"
import { Skeleton } from "@/components/ui/skeleton"
import { useTracker } from "@/contexts/tracker-context"
import { useAuth } from "@/lib/auth-context"
import { understandQuery } from "@/lib/search/fuzzy"
import { getTracker, updateStatus } from "@/lib/tracker/api"
import { BUCKET_ORDER, EMPTY_BUCKETS, REASON_LABELS, hrefFor, issueSummary, type TrackerBuckets, type TrackerEntry, type TrackerStatus } from "@/lib/tracker/types"
import { closesSoon, closingText, questionOrder, searchEntries, withStatus } from "@/lib/tracker/view"
import { trackTrackerOpen, trackTrackerStatusUpdate } from "@/lib/tracking"
import { cn } from "@/lib/utils"

/** What the toast says after an answer. */
const DONE: Partial<Record<TrackerStatus, string>> = {
  submitted: "Sent. It is in Waiting to hear now.",
  started: "It is in Finish these now.",
  accepted: "You got it. Well done!",
  declined: "Noted. On to the next one.",
  no_response: "Noted.",
  not_for_me: "Put away.",
  used: "Good. Glad it helped.",
  not_useful: "Put away.",
}
const HEARD: ReadonlySet<TrackerStatus> = new Set(["accepted", "declined", "no_response"])

function Section({ icon: Icon, title, count, children }: { icon: IconType; title: string; count: number; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2.5 flex items-center gap-2.5 font-display text-[16.5px] font-bold text-foreground md:text-[21px]">
        <Icon className="h-5 w-5 text-up-orange-ink" aria-hidden />
        {title}
        <span className="ml-auto font-sans text-[13.5px] font-bold tabular-nums text-muted-foreground">{count}</span>
      </h2>
      {children}
    </section>
  )
}

const Panel = ({ children }: { children: ReactNode }) => (
  <ul className="divide-y divide-up-hairline rounded-up-xl border border-border bg-card px-3.5">{children}</ul>
)

/** Started and not sent: the next thing to do is on the card. */
function FinishCard({ entry, onMove, onMore }: { entry: TrackerEntry; onMove: (status: TrackerStatus) => void; onMore: () => void }) {
  return (
    <article className="group relative flex w-[206px] shrink-0 snap-start flex-col overflow-hidden rounded-up-xl border border-border bg-card md:w-[230px]">
      <span className="relative block h-[104px] overflow-hidden">
        <EntryPicture entry={entry} width={230} height={104} />
        <span
          className={cn(
            "absolute bottom-2.5 left-2.5 rounded-full px-2.5 py-1.5 text-[12px] font-bold leading-none",
            closesSoon(entry.deadline) ? "bg-up-orange text-[#0B1233]" : "bg-[rgba(11,18,51,0.86)] text-[#FBFAF7]",
          )}
        >
          {closingText(entry.deadline)}
        </span>
      </span>
      <div className="flex flex-1 flex-col p-3">
        <Link href={hrefFor(entry)} className="line-clamp-2 text-[14px] font-bold leading-snug text-foreground before:absolute before:inset-0 group-hover:underline group-hover:underline-offset-[3px]">
          {titleOf(entry)}
        </Link>
        <p className="mb-3 mt-0.5 truncate text-[12.5px] text-muted-foreground">{entry.contentProvider}</p>
        <div className="relative z-[1] mt-auto flex gap-2">
          <QuietButton onClick={() => onMove("submitted")} className="flex-1">
            {entry.contentType === "event" ? "I registered" : "I sent it"}
          </QuietButton>
          <QuietButton onClick={onMore} label={`Other answers for ${titleOf(entry)}`} className="w-11 px-0">
            <RiMore2Line className="h-5 w-5" aria-hidden />
          </QuietButton>
        </div>
      </div>
    </article>
  )
}

/** A row that says where it is and can be corrected. */
function AnsweredRow({ entry, onStatus }: { entry: TrackerEntry; onStatus: (entry: TrackerEntry) => void }) {
  // Their own account of what went wrong, shown back to them. A report filed into
  // silence is one people stop bothering to file.
  const note = entry.status === "not_for_me" && entry.reason ? REASON_LABELS[entry.reason] : issueSummary(entry)
  return (
    <EntryRow entry={entry} note={note}>
      <QuietButton onClick={() => onStatus(entry)} label={`${statusWord(entry)} Change ${titleOf(entry)}`} className={entry.status === "accepted" ? "bg-[#D6FF3F] text-[#0B1233]" : undefined}>
        {statusWord(entry)}
        <RiArrowDownSLine className="-mr-1 h-4 w-4" aria-hidden />
      </QuietButton>
    </EntryRow>
  )
}

function TrackerContent() {
  const { answeredAt } = useTracker()
  const { user } = useAuth()
  const userId = user?._id
  const router = useRouter()
  const calendar = useSearchParams().get("view") === "calendar"
  // Lazy initial state: the cached copy is there on the very first render.
  const [cached] = useState(() => readTrackerCache(userId))
  const [buckets, setBuckets] = useState<TrackerBuckets>(cached ?? EMPTY_BUCKETS)
  const [loading, setLoading] = useState(cached === null)
  const [error, setError] = useState(false)
  /** Null while search is closed. In the calendar the field is always there. */
  const [search, setSearch] = useState<string | null>(null)
  const [asking, setAsking] = useState<TrackerEntry | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  /** Questions answered since the page opened, for the bars above the card. */
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set())
  const [showAway, setShowAway] = useState(false)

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

  // Answering the sheet elsewhere in the app moves an entry between groups,
  // so this page refetches rather than showing an order it no longer has.
  useEffect(() => {
    if (answeredAt > 0) void load()
  }, [answeredAt, load])

  /** The page moves at once and the server follows; if it refuses, the page goes back. */
  const save = useCallback(
    async (entry: TrackerEntry, status: TrackerStatus) => {
      setBuckets((was) => withStatus(was, entry._id, status))
      if (await updateStatus(entry._id, status)) {
        trackTrackerStatusUpdate()
        return true
      }
      // Same id, so it takes the place of "Sent" instead of sitting beside it.
      toast.error("That did not save. Check your connection and try again.", { id: "tracker-move", action: undefined })
      await load()
      return false
    },
    [load],
  )
  const move = useCallback(
    (entry: TrackerEntry, status: TrackerStatus) => {
      const before = entry.status
      if (before === "pending") setAnswered((was) => new Set(was).add(entry._id))
      const saving = save(entry, status)
      void saving.then((saved) => {
        if (saved || before !== "pending") return
        setAnswered((was) => new Set([...was].filter((id) => id !== entry._id)))
      })
      toast(DONE[status] ?? "Updated.", {
        id: "tracker-move",
        action: {
          label: "Undo",
          onClick: () => {
            setAnswered((was) => new Set([...was].filter((id) => id !== entry._id)))
            // After the first save has landed, or the two could arrive the wrong way round.
            void saving.then(() => save(entry, before))
          },
        },
      })
    },
    [save],
  )
  const ask = useCallback((entry: TrackerEntry) => {
    setAsking(entry)
    setSheetOpen(true)
  }, [])

  const pushed = useRef(false)
  const openCalendar = () => {
    pushed.current = true
    setSearch(null)
    router.push("/tracker?view=calendar")
  }
  const closeCalendar = () => {
    setSearch(null)
    // Back, when that is where they came from: otherwise the phone's back button would reopen it.
    if (pushed.current) router.back()
    else router.replace("/tracker")
    pushed.current = false
  }

  const questions = useMemo(() => questionOrder(buckets.needs_answer), [buckets.needs_answer])
  const waiting = useMemo(() => [...buckets.awaiting_answer, ...buckets.submitted], [buckets.awaiting_answer, buckets.submitted])
  const heard = useMemo(() => buckets.closed.filter((entry) => HEARD.has(entry.status)), [buckets.closed])
  const away = useMemo(() => buckets.closed.filter((entry) => !HEARD.has(entry.status)), [buckets.closed])
  const all = useMemo(() => BUCKET_ORDER.flatMap((bucket) => buckets[bucket]), [buckets])
  const text = search?.trim() ?? ""
  const matches = useMemo(() => (text ? searchEntries(all, understandQuery(text)) : all), [all, text])
  const corrected = text ? understandQuery(text).corrected : null

  const header = (
    <div data-no-season-corner="" className={cn(BLEED, "sticky top-0 z-30 flex h-16 items-center gap-2 bg-up-bar pt-[env(safe-area-inset-top,0px)] backdrop-blur-xl [box-sizing:content-box]")}>
      <h1 className={cn("min-w-0 flex-1 truncate font-display text-[21px] font-bold text-foreground md:text-[26px]", (calendar || search !== null) && "sr-only")}>
        {calendar ? "Tracker calendar" : "Tracker"}
      </h1>
      {calendar ? (
        <FeedSearchBar key="calendar" feed="your tracker" text={search ?? ""} onText={setSearch} onClose={closeCalendar} closeLabel="Close calendar" />
      ) : search !== null ? (
        <FeedSearchBar key="search" feed="your tracker" text={search} onText={setSearch} onClose={() => setSearch(null)} />
      ) : (
        <>
          <button
            type="button"
            onClick={openCalendar}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-up-orange px-4 text-[14.5px] font-bold text-[#0B1233] transition-transform active:scale-95"
          >
            <RiCalendarEventLine className="h-[19px] w-[19px]" aria-hidden />
            Calendar
          </button>
          <FeedSearchButton feed="your tracker" onOpen={() => setSearch("")} />
        </>
      )}
    </div>
  )

  if (loading) {
    return (
      <>
        {header}
        <div className="grid gap-8 pt-1 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-12" aria-busy="true" aria-label="Loading your tracker">
          <div>
            <Skeleton className="h-8 w-64" />
            <Skeleton className="mt-9 h-[424px] w-full rounded-[26px]" />
          </div>
          <Skeleton className="h-[240px] w-full rounded-up-xl" />
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        {header}
        <div className="py-20 text-center">
          <p className="text-[15px] text-muted-foreground">We couldn&apos;t load your tracker.</p>
          <QuietButton onClick={() => void load()} className="mt-3">
            Try again
          </QuietButton>
        </div>
      </>
    )
  }

  const sheet = <StatusSheet entry={asking} open={sheetOpen} onClose={() => setSheetOpen(false)} onPick={move} />

  if (all.length === 0) {
    return (
      <>
        {header}
        <div className="py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-up-lg bg-up-fill">
            <RiInboxLine className="h-6 w-6 text-muted-foreground" aria-hidden />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold">Nothing tracked yet</h2>
          <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
            When you tap Apply on a listing, it lands here, and we&apos;ll ask how it went when you get back.
          </p>
          <Link href="/" className="mt-5 inline-flex h-11 items-center rounded-full bg-up-orange px-5 text-[15px] font-bold text-[#0B1233] transition-[filter] hover:brightness-105">
            Find something to apply for
          </Link>
        </div>
      </>
    )
  }

  if (calendar) {
    return (
      <>
        {header}
        <TrackerCalendar entries={matches} searching={Boolean(text)} onStatus={ask} />
        {sheet}
      </>
    )
  }

  if (text) {
    return (
      <>
        {header}
        <h2 className="pt-2 font-display text-[18px] font-bold text-foreground">
          {matches.length} {matches.length === 1 ? "match" : "matches"}
        </h2>
        {corrected ? (
          <p className="mt-1 text-[14px] text-muted-foreground">
            Showing results for <b className="text-foreground">{corrected}</b>
          </p>
        ) : null}
        {matches.length > 0 ? (
          <div className="mt-3">
            <Panel>
              {matches.map((entry) => (
                <AnsweredRow key={entry._id} entry={entry} onStatus={ask} />
              ))}
            </Panel>
          </div>
        ) : (
          <p className="py-10 text-center text-[15px] text-muted-foreground">Nothing in your tracker matches that. Try another word.</p>
        )}
        {sheet}
      </>
    )
  }

  return (
    <>
      {header}
      {/* A card flies off sideways: it must not widen the page. */}
      <div className={cn(BLEED, "grid gap-8 overflow-x-clip pt-1 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-12")}>
        <div className="min-w-0">
          <QuestionDeck entries={questions} answered={answered.size} onAnswer={move} />
        </div>
        <div className="min-w-0 space-y-7">
          {buckets.unfinished.length > 0 ? (
            <Section icon={RiEditLine} title="Finish these" count={buckets.unfinished.length}>
              <Row label="Finish these">
                {buckets.unfinished.map((entry) => (
                  <FinishCard key={entry._id} entry={entry} onMove={(status) => move(entry, status)} onMore={() => ask(entry)} />
                ))}
              </Row>
            </Section>
          ) : null}
          {/* Weekly apply goal and level (lib/progress). */}
          <WeeklyGoalCard />
          {waiting.length > 0 ? (
            <Section icon={RiSendPlaneLine} title="Waiting to hear" count={waiting.length}>
              <Panel>
                {waiting.map((entry) => (
                  <EntryRow key={entry._id} entry={entry}>
                    <QuietButton onClick={() => ask(entry)} label={`Any news on ${titleOf(entry)}?`}>
                      Any news?
                    </QuietButton>
                  </EntryRow>
                ))}
              </Panel>
            </Section>
          ) : null}
          {heard.length > 0 ? (
            <Section icon={RiTrophyLine} title="Heard back" count={heard.length}>
              <Panel>
                {heard.map((entry) => (
                  <AnsweredRow key={entry._id} entry={entry} onStatus={ask} />
                ))}
              </Panel>
            </Section>
          ) : null}
          {away.length > 0 ? (
            <Section icon={RiArchiveLine} title="Put away" count={away.length}>
              {showAway ? (
                <Panel>
                  {away.map((entry) => (
                    <AnsweredRow key={entry._id} entry={entry} onStatus={ask} />
                  ))}
                </Panel>
              ) : (
                <QuietButton onClick={() => setShowAway(true)} className="w-full">
                  Show {away.length === 1 ? "it" : `all ${away.length}`}
                  <RiArrowDownSLine className="h-4 w-4" aria-hidden />
                </QuietButton>
              )}
            </Section>
          ) : null}
        </div>
      </div>
      {sheet}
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
        <Suspense fallback={null}>
          <TrackerContent />
        </Suspense>
      </PageShell>
    </AuthGuard>
  )
}
