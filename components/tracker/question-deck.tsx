"use client"

/**
 * "Did you apply for this?", one listing at a time.
 *
 * Swipe right for yes and left for no, or use the buttons. The next two cards wait
 * behind the one in front. The card really flies off, on every computer: the movement
 * is what says where the answer went.
 */

import { useEffect, useRef, useState, type PointerEvent } from "react"
import Link from "next/link"
import { RiCheckLine } from "react-icons/ri"
import { Counts, SeenPill } from "@/components/feed/listing-poster"
import { EntryPicture, titleOf } from "@/components/tracker/tracker-parts"
import { seenBy, type Listing } from "@/lib/feed-shelves"
import { answersFor, hrefFor, type TrackerEntry, type TrackerStatus } from "@/lib/tracker/types"
import { closesSoon, closingText } from "@/lib/tracker/view"
import { cn } from "@/lib/utils"

const FLY_MS = 280
/** How far a card must be pulled to count as an answer. */
const FAR_PX = 90
const FLICK = 0.5

/** What people did with a listing. The tracker does not carry it, so each card looks its own up. */
const looked = new Map<string, Listing | null>()

function useNumbers(entry: TrackerEntry): Listing | null {
  const path = hrefFor(entry)
  const [item, setItem] = useState<Listing | null>(() => looked.get(path) ?? null)
  useEffect(() => {
    if (looked.has(path)) return
    let live = true
    fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL ?? ""}/api${path}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { data?: Record<string, Listing> } | null) => {
        const found = Object.values(body?.data ?? {}).find((value) => value && typeof value === "object" && "metrics" in value) ?? null
        looked.set(path, found)
        if (live) setItem(found)
      })
      // No numbers: the card still asks its question.
      .catch(() => {})
    return () => {
      live = false
    }
  }, [path])
  return item
}

const ASK: Record<TrackerEntry["contentType"], { question: string; yes: string; no: string }> = {
  opportunity: { question: "Did you apply for this?", yes: "Yes, I sent it", no: "Not for me" },
  job: { question: "Did you apply for this?", yes: "Yes, I sent it", no: "Not for me" },
  event: { question: "Did you register for this?", yes: "Yes, I registered", no: "Not for me" },
  resource: { question: "Did this help you?", yes: "Yes, I used it", no: "Not useful" },
}

function QuestionCard({ entry, place, onAnswer }: { entry: TrackerEntry; place: number; onAnswer: (entry: TrackerEntry, status: TrackerStatus) => void }) {
  const card = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; moved: number; on: boolean; lastX: number; lastAt: number; speed: number } | null>(null)
  const dragged = useRef(false)
  const gone = useRef(false)
  const numbers = useNumbers(entry)
  const front = place === 0
  const ask = ASK[entry.contentType]
  const answers = answersFor(entry.contentType)
  const hot = closesSoon(entry.deadline)

  const fly = (status: TrackerStatus) => {
    const el = card.current
    if (!el || gone.current) return
    gone.current = true
    el.style.transition = `transform ${FLY_MS}ms cubic-bezier(.4,.1,.7,.6), opacity ${FLY_MS}ms ease-in`
    el.style.transform = status === answers.positive ? "translateX(130%) rotate(14deg)" : status === answers.negative ? "translateX(-130%) rotate(-14deg)" : "translateY(115%)"
    el.style.opacity = "0"
    window.setTimeout(() => onAnswer(entry, status), FLY_MS)
  }

  const down = (event: PointerEvent) => {
    dragged.current = false
    if (!front || gone.current || event.button !== 0) return
    drag.current = { id: event.pointerId, x: event.clientX, moved: 0, on: false, lastX: event.clientX, lastAt: event.timeStamp, speed: 0 }
  }
  const move = (event: PointerEvent) => {
    const d = drag.current
    const el = card.current
    if (!d || !el || d.id !== event.pointerId) return
    if (!d.on) {
      if (Math.abs(event.clientX - d.x) < 8) return
      d.on = true
      d.x = event.clientX
      el.setPointerCapture(event.pointerId)
      el.style.transition = "none"
    }
    const ms = event.timeStamp - d.lastAt
    if (ms > 0) {
      d.speed = 0.6 * ((event.clientX - d.lastX) / ms) + 0.4 * d.speed
      d.lastX = event.clientX
      d.lastAt = event.timeStamp
    }
    d.moved = event.clientX - d.x
    el.style.transform = `translateX(${d.moved}px) rotate(${d.moved / 22}deg)`
  }
  const up = (event: PointerEvent) => {
    const d = drag.current
    const el = card.current
    drag.current = null
    if (!d?.on || !el) return
    dragged.current = true
    // Held still before letting go, or taken over by the page's own scroll: not a flick.
    const speed = event.timeStamp - d.lastAt > 80 ? 0 : d.speed
    const sure = event.type !== "pointercancel" && (Math.abs(d.moved) > FAR_PX || (Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(d.moved)))
    if (sure) {
      fly(d.moved > 0 ? answers.positive : answers.negative)
      return
    }
    el.style.transition = ""
    el.style.transform = ""
  }

  const answer = "inline-flex h-11 items-center justify-center rounded-full bg-white/[0.13] text-[14.5px] font-bold transition-colors hover:bg-white/20 active:scale-[0.98]"
  return (
    <div
      ref={card}
      inert={!front}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDragStart={(event) => event.preventDefault()}
      // Letting go of a drag over the title must not open it.
      onClickCapture={(event) => {
        if (!dragged.current) return
        dragged.current = false
        event.preventDefault()
        event.stopPropagation()
      }}
      style={{ zIndex: 3 - place }}
      className={cn(
        // "dark": the card is navy in light mode too, so everything on it is drawn for navy.
        "dark absolute inset-0 flex origin-bottom touch-pan-y select-none flex-col overflow-hidden rounded-[26px] bg-up-navy text-[#FBFAF7] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]",
        "transition-[transform,filter,opacity] duration-300 ease-out",
        front && "cursor-grab active:cursor-grabbing",
        place === 1 && "translate-y-3 scale-95 brightness-150 saturate-[.7]",
        place === 2 && "translate-y-6 scale-90 brightness-200 saturate-[.6]",
      )}
    >
      <div className="relative h-[168px] shrink-0 overflow-hidden md:h-[210px]">
        <EntryPicture entry={entry} width={460} height={210} eager />
        <span className={cn("absolute left-3 top-3 rounded-full px-2.5 py-1.5 text-[13px] font-bold leading-none", hot ? "bg-up-orange text-[#0B1233]" : "bg-[rgba(11,18,51,0.86)]")}>
          {closingText(entry.deadline)}
        </span>
        {numbers && seenBy(numbers) > 0 ? <SeenPill item={numbers} className="absolute bottom-3 left-3" /> : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-[18px] pb-[18px] pt-3.5">
        <Link href={hrefFor(entry)} draggable={false} className="line-clamp-2 font-display text-[16.5px] font-bold leading-[1.3] hover:underline hover:underline-offset-[3px] md:text-[19px]">
          {titleOf(entry)}
        </Link>
        {entry.contentProvider ? <p className="mt-1 truncate text-[13.5px] text-white/70">{entry.contentProvider}</p> : null}
        {numbers ? <Counts item={numbers} className="mt-2.5 text-[#FBFAF7]" /> : null}
        <div className="mt-auto grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fly(answers.positive)}
            className="col-span-2 inline-flex h-[50px] items-center justify-center gap-2 rounded-full bg-up-orange text-[16px] font-bold text-[#0B1233] transition-[filter] hover:brightness-105 active:scale-[0.98]"
          >
            <RiCheckLine className="h-5 w-5" aria-hidden />
            {ask.yes}
          </button>
          {answers.middle ? (
            <button type="button" onClick={() => fly(answers.middle as TrackerStatus)} className={answer}>
              I started it
            </button>
          ) : null}
          <button type="button" onClick={() => fly(answers.negative)} className={cn(answer, !answers.middle && "col-span-2")}>
            {ask.no}
          </button>
        </div>
      </div>
    </div>
  )
}

/** A short stack has a bar per question; a long one has a single bar that fills. */
const MOST_BARS = 12

export function QuestionDeck({ entries, answered, onAnswer }: { entries: TrackerEntry[]; /** Answered since the page opened. */ answered: number; onAnswer: (entry: TrackerEntry, status: TrackerStatus) => void }) {
  if (entries.length === 0) {
    return (
      <div className="rounded-[26px] bg-[#D6FF3F] px-[22px] py-7 text-[#0B1233]">
        <h2 className="font-display text-[23px] font-bold leading-tight md:text-[28px]">All answered.</h2>
        <p className="mt-2 text-[15px] font-semibold">Your tracker is up to date. Next time you tap Apply, UP will ask here.</p>
      </div>
    )
  }
  const total = entries.length + answered
  return (
    <section aria-label="Questions">
      <h2 className="font-display text-[25px] font-bold leading-[1.15] text-foreground md:text-[30px]" aria-live="polite">
        {ASK[entries[0].contentType].question}
      </h2>
      <div className="my-3.5 flex items-center gap-3">
        <div className="flex flex-1 gap-[5px]" role="img" aria-label={`${answered} of ${total} answered`}>
          {total <= MOST_BARS ? (
            Array.from({ length: total }, (_, i) => <span key={i} className={cn("h-[5px] flex-1 rounded-full transition-colors duration-300", i < answered ? "bg-up-orange" : "bg-up-fill")} />)
          ) : (
            <span className="h-[5px] flex-1 overflow-hidden rounded-full bg-up-fill">
              <span className="block h-full rounded-full bg-up-orange transition-[width] duration-300" style={{ width: `${(answered / total) * 100}%` }} />
            </span>
          )}
        </div>
        <span className="text-[13px] font-bold tabular-nums text-muted-foreground">{entries.length} left</span>
      </div>
      <div className="relative mb-10 h-[424px] md:h-[474px]">
        {entries.slice(0, 3).map((entry, i) => (
          <QuestionCard key={entry._id} entry={entry} place={i} onAnswer={onAnswer} />
        ))}
      </div>
    </section>
  )
}
