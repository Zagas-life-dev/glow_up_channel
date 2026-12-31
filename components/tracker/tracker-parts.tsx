"use client"

/** Pieces the tracker's two views share: a listing's picture, a row, and the "how did it go?" sheet. */

import { useMemo, type ReactNode } from "react"
import Link from "next/link"
import type { IconType } from "react-icons"
import {
  RiCheckLine,
  RiCloseCircleLine,
  RiEditLine,
  RiMailCloseLine,
  RiSendPlaneLine,
  RiThumbUpLine,
  RiTimeLine,
  RiTrophyLine,
} from "react-icons/ri"
import { ListingPicture } from "@/components/feed/listing-picture"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { Listing } from "@/lib/feed-shelves"
import { hrefFor, isResource, type TrackerEntry, type TrackerStatus } from "@/lib/tracker/types"
import { cn } from "@/lib/utils"

const STOCK = /^https:\/\/([a-z-]+\.)?(unsplash|pexels|pixabay)\.com\//i

/** A tracked entry as the listing it points at, enough to draw its logo, flyer or photo. */
export function EntryPicture({ entry, width, height, eager }: { entry: TrackerEntry; width: number; height: number; eager?: boolean }) {
  const item = useMemo<Listing>(() => {
    const image = entry.contentImage ?? null
    const stock = image !== null && STOCK.test(image)
    return {
      _id: entry.contentId,
      type: entry.contentType,
      title: entry.contentTitle ?? "",
      company: entry.contentProvider ?? undefined,
      url: entry.contentUrl ?? undefined,
      image: stock ? null : image,
      stockImage: stock ? { url: image } : null,
    }
  }, [entry.contentId, entry.contentType, entry.contentTitle, entry.contentProvider, entry.contentUrl, entry.contentImage])
  return <ListingPicture item={item} width={width} height={height} eager={eager} />
}

export const titleOf = (entry: TrackerEntry) => entry.contentTitle || "Untitled listing"

/** How a status reads on a button or a pill. */
export function statusWord(entry: TrackerEntry): string {
  if (entry.status === "pending") return isResource(entry) ? "Did it help?" : entry.contentType === "event" ? "Did you register?" : "Did you apply?"
  const words: Record<Exclude<TrackerStatus, "pending">, string> = {
    started: "Started",
    submitted: entry.contentType === "event" ? "Registered" : "Sent",
    used: "Used it",
    not_useful: "Not useful",
    not_for_me: "Not for me",
    other: "Couldn't apply",
    accepted: "Got it",
    declined: "Not this time",
    no_response: "No reply",
    unknown: "Not answered",
  }
  return words[entry.status]
}

/** One listing on a line, with something to do at the end of it. */
export function EntryRow({ entry, note, children }: { entry: TrackerEntry; note?: string | null; children?: ReactNode }) {
  return (
    <li className="group relative flex items-center gap-3 py-3">
      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-up-fill">
        <EntryPicture entry={entry} width={48} height={48} />
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={hrefFor(entry)}
          className="line-clamp-2 text-[14px] font-bold leading-snug text-foreground before:absolute before:inset-0 group-hover:underline group-hover:underline-offset-[3px] md:text-[15px]"
        >
          {titleOf(entry)}
        </Link>
        <p className="mt-0.5 line-clamp-1 text-[12.5px] text-muted-foreground">{[entry.contentProvider, note].filter(Boolean).join(" · ")}</p>
      </div>
      {children ? <div className="relative z-[1] shrink-0">{children}</div> : null}
    </li>
  )
}

const QUIET = "inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-up-fill px-3.5 text-[13px] font-bold text-foreground transition-colors hover:bg-up-orange-tint"

export function QuietButton({ onClick, className, label, children }: { onClick: () => void; className?: string; label?: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={cn(QUIET, className)}>
      {children}
    </button>
  )
}

const CHOICES: [status: TrackerStatus, icon: IconType, text: string, forEvent?: string][] = [
  ["submitted", RiSendPlaneLine, "I sent it", "I registered"],
  ["started", RiEditLine, "I started it"],
  ["accepted", RiTrophyLine, "I got it", "I got a place"],
  ["declined", RiMailCloseLine, "Not this time"],
  ["no_response", RiTimeLine, "They never replied"],
  ["not_for_me", RiCloseCircleLine, "Not for me"],
]
const RESOURCE_CHOICES: typeof CHOICES = [
  ["used", RiThumbUpLine, "Yes, I used it"],
  ["not_useful", RiCloseCircleLine, "Not useful"],
]

/** Every answer there is, one tap each. */
export function StatusSheet({ entry, open, onClose, onPick }: { entry: TrackerEntry | null; open: boolean; onClose: () => void; onPick: (entry: TrackerEntry, status: TrackerStatus) => void }) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[78dvh] max-w-xl px-4 pt-5 sm:px-6">
        <SheetHeader>
          <SheetTitle>{entry?.status === "pending" ? statusWord(entry) : "How did it go?"}</SheetTitle>
          <SheetDescription className="line-clamp-1 pr-12">{entry ? titleOf(entry) : ""}</SheetDescription>
        </SheetHeader>
        {entry ? (
          <ul className="mt-2">
            {(isResource(entry) ? RESOURCE_CHOICES : CHOICES).map(([status, Icon, text, forEvent]) => {
              const on = entry.status === status
              return (
                <li key={status} className="border-t border-up-hairline first:border-t-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      onClose()
                      if (!on) onPick(entry, status)
                    }}
                    className={cn(
                      "flex min-h-[52px] w-full items-center gap-3 text-left text-[15px] font-semibold hover:text-up-orange-ink",
                      on ? "font-extrabold text-up-orange-ink" : "text-foreground",
                    )}
                  >
                    <Icon className="h-5 w-5 text-up-orange-ink" aria-hidden />
                    {entry.contentType === "event" && forEvent ? forEvent : text}
                    {on ? <RiCheckLine className="ml-auto h-5 w-5" aria-hidden /> : null}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
