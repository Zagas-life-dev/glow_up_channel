"use client"

/**
 * The tracker's calendar: everything not finished, on the day it closes.
 *
 * Each card's main button puts it in the person's own calendar. Where the feeds show
 * how many people have seen a listing, this shows where the person is with it, and
 * tapping that changes it.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { RiArrowDownSLine } from "react-icons/ri"
import { AddToCalendar } from "@/components/add-to-calendar"
import { BLEED, NO_BAR } from "@/components/feed/shelf-parts"
import { EntryPicture, QuietButton, statusWord, titleOf } from "@/components/tracker/tracker-parts"
import { slideLeft } from "@/hooks/use-reel-swipe"
import { getSiteUrl } from "@/lib/site-url"
import { hrefFor, type TrackerEntry } from "@/lib/tracker/types"
import { calendarItemOf, dayKey, trackerDays } from "@/lib/tracker/view"
import { cn } from "@/lib/utils"

/** The strip runs four weeks, or on to the last thing with a date, up to this many days. */
const MOST_DAYS = 92

function DayCard({ entry, today, onStatus }: { entry: TrackerEntry; today: boolean; onStatus: (entry: TrackerEntry) => void }) {
  const item = calendarItemOf(entry, getSiteUrl())
  const over = entry.deadline !== null && !today && Date.parse(entry.deadline) < Date.now()
  return (
    <article className={cn("group relative rounded-up-lg border bg-card p-3", today ? "border-[1.5px] border-up-orange" : "border-border")}>
      <div className="flex gap-3">
        <span className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-xl bg-up-fill">
          <EntryPicture entry={entry} width={52} height={52} />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            href={hrefFor(entry)}
            className="line-clamp-2 text-[14px] font-bold leading-snug text-foreground before:absolute before:inset-0 group-hover:underline group-hover:underline-offset-[3px] md:text-[15px]"
          >
            {titleOf(entry)}
          </Link>
          {entry.contentProvider ? <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">{entry.contentProvider}</p> : null}
        </div>
      </div>
      <div className="relative z-[1] mt-3 flex flex-wrap gap-2">
        <QuietButton onClick={() => onStatus(entry)} label={`${statusWord(entry)} Update ${titleOf(entry)}`} className="flex-auto px-2.5 md:px-4 md:text-[14px]">
          {statusWord(entry)}
          <RiArrowDownSLine className="-mr-0.5 h-4 w-4 max-[389px]:hidden" aria-hidden />
        </QuietButton>
        {item && !over ? <AddToCalendar item={item} variant="solid" className="flex-auto" /> : null}
      </div>
    </article>
  )
}

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short" })
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" })
const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" })

export function TrackerCalendar({ entries, searching, onStatus }: { entries: TrackerEntry[]; searching: boolean; onStatus: (entry: TrackerEntry) => void }) {
  const [now] = useState(() => new Date())
  const today = dayKey(now)
  const { days, undated, past } = useMemo(() => trackerDays(entries, now), [entries, now])
  const [day, setDay] = useState(today)
  const [note, setNote] = useState<string | null>(null)
  const strip = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  /** Set while a tapped day is being scrolled to: the strip already shows it. */
  const moving = useRef(0)

  const last = days[days.length - 1]?.date
  const shown = useMemo(() => {
    const span = last ? Math.round((last.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000) + 1 : 0
    const counts = new Map(days.map((row) => [row.key, row.entries.length]))
    return Array.from({ length: Math.min(MOST_DAYS, Math.max(28, span)) }, (_, i) => {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
      const key = dayKey(date)
      return { date, key, count: counts.get(key) ?? 0 }
    })
  }, [days, last, now])

  /** The bottom of everything stuck to the top of the screen. */
  const stuck = useCallback(() => holder.current?.getBoundingClientRect().bottom ?? 0, [])

  // The strip follows the list: the day at the top of the screen is the one lit.
  useEffect(() => {
    const onScroll = () => {
      if (moving.current) return
      const line = stuck() + 40
      const sections = [...document.querySelectorAll<HTMLElement>("[data-day]")]
      const at = sections.filter((el) => el.getBoundingClientRect().top < line).pop() ?? sections[0]
      if (at) setDay(Number(at.dataset.day))
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(moving.current)
    }
  }, [stuck])
  useEffect(() => {
    const el = strip.current
    const chip = el?.querySelector<HTMLElement>(`[data-chip="${day}"]`)
    if (el && chip) el.scrollLeft = chip.offsetLeft - (el.clientWidth - chip.clientWidth) / 2
  }, [day])

  const jump = (key: number) => {
    setDay(key)
    const target = days.find((row) => row.key >= key)
    setNote(target?.key === key ? null : target ? `Nothing closes that day. Next is ${LONG.format(target.date)}.` : "Nothing closes on or after that day.")
    const el = target && document.querySelector<HTMLElement>(`[data-day="${target.key}"]`)
    if (!el) return
    // Moved by hand, like the reels: the browser's own smooth scroll is a jump on many computers.
    cancelAnimationFrame(moving.current)
    const to = Math.min(window.scrollY + el.getBoundingClientRect().top - stuck() - 4, document.documentElement.scrollHeight - window.innerHeight)
    const from = window.scrollY - to
    const start = performance.now()
    const tick = (time: number) => {
      const left = slideLeft(from, 0, Math.max(0, time - start))
      window.scrollTo({ top: to + left, behavior: "instant" })
      // One more frame at rest, so the scroll it causes does not relight the strip.
      moving.current = Math.abs(left) > 0.5 ? requestAnimationFrame(tick) : requestAnimationFrame(() => (moving.current = 0))
    }
    moving.current = requestAnimationFrame(tick)
  }

  const cards = (list: TrackerEntry[], isToday = false) => (
    <div className="grid min-w-0 grid-cols-1 content-start gap-2.5 lg:grid-cols-2">
      {list.map((entry) => (
        <DayCard key={entry._id} entry={entry} today={isToday} onStatus={onStatus} />
      ))}
    </div>
  )

  return (
    <div>
      <div ref={holder} className={cn(BLEED, "sticky top-[calc(4rem+env(safe-area-inset-top,0px))] z-20 border-b border-border bg-up-bar backdrop-blur-xl")}>
        <div ref={strip} className={cn(BLEED, NO_BAR, "relative flex gap-1.5 overflow-x-auto pb-3")}>
          {shown.map(({ date, key, count }, i) => {
            const on = key === day
            return (
              <button
                key={key}
                type="button"
                data-chip={key}
                onClick={() => jump(key)}
                aria-pressed={on}
                aria-label={`${LONG.format(date)}, ${count} closing`}
                className={cn(
                  "grid h-[72px] w-[50px] shrink-0 content-center justify-items-center gap-1 rounded-up-lg text-[11.5px] font-bold leading-none transition-colors md:w-[58px]",
                  on ? "bg-up-solid text-up-on-solid" : "bg-up-fill text-muted-foreground hover:bg-up-orange-tint",
                )}
              >
                {i === 0 ? "Today" : date.getDate() === 1 ? MONTH.format(date) : WEEKDAY.format(date)}
                <b className={cn("font-display text-[19px] leading-none tabular-nums", !on && "text-foreground")}>{date.getDate()}</b>
                <span className="flex h-1.5 gap-[3px]" aria-hidden>
                  {Array.from({ length: Math.min(3, count) }, (_, k) => (
                    <span key={k} className="h-1.5 w-1.5 rounded-full bg-up-orange" />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <p role="status" className={cn("text-[14px] font-semibold text-muted-foreground", note && "pt-4")}>
        {note}
      </p>

      {days.map(({ key, date, entries: list }) => (
        <section key={key} data-day={key} aria-label={LONG.format(date)} className="grid grid-cols-[42px_minmax(0,1fr)] gap-x-2.5 pt-[18px] md:grid-cols-[64px_minmax(0,1fr)] md:gap-x-4">
          <div className="text-center">
            <p className={cn("font-display text-[24px] font-bold leading-none md:text-[30px]", key === today ? "text-up-orange-ink" : "text-foreground")}>{date.getDate()}</p>
            <p className="mt-1.5 text-[12px] font-bold leading-tight text-muted-foreground md:text-[13px]">
              {key === today ? (
                "Today"
              ) : (
                <>
                  {WEEKDAY.format(date)} <span className="block">{MONTH.format(date)}</span>
                </>
              )}
            </p>
          </div>
          {cards(list, key === today)}
        </section>
      ))}

      {days.length === 0 ? (
        <p className="py-10 text-center text-[15px] text-muted-foreground">
          {searching ? "Nothing with a closing date matches that." : "Nothing in your tracker has a closing date coming up."}
        </p>
      ) : null}

      {undated.length > 0 ? (
        <section className="pt-8">
          <h2 className="mb-3 font-display text-[16.5px] font-bold text-foreground md:text-[21px]">No closing date</h2>
          {cards(undated)}
        </section>
      ) : null}
      {past.length > 0 ? (
        <section className="pt-8">
          <h2 className="mb-3 font-display text-[16.5px] font-bold text-foreground md:text-[21px]">Closed before you answered</h2>
          {cards(past)}
        </section>
      ) : null}
    </div>
  )
}
