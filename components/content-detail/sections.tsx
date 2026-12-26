"use client"

/**
 * The building blocks of a content detail body.
 *
 * Small on purpose. Each page composes its own sections out of these rather
 * than passing a config object to one generic renderer — an event's agenda and
 * a job's benefits have nothing structural in common, and pretending otherwise
 * would produce a component with fifteen optional props.
 */

import Link from "next/link"
import { useState, type ReactNode } from "react"
import { RiArrowDownSLine, RiCheckboxCircleFill, RiCheckboxCircleLine, RiCheckLine, RiErrorWarningLine } from "react-icons/ri"
import { cn } from "@/lib/utils"
import type { CheckPoint } from "@/lib/content-detail/format"

/** Quiet uppercase label above a block. */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
      {children}
    </p>
  )
}

/** A titled block. Renders nothing at all when it has no content to show. */
export function DetailSection({
  label,
  children,
  className,
}: {
  label: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn("space-y-2.5", className)}>
      <SectionLabel>{label}</SectionLabel>
      {children}
    </section>
  )
}

/** The closing or start date under the action. Orange in its last three days. */
export function ClosingNote({ line }: { line: { text: string; urgent: boolean } }) {
  return (
    // Counted against today, which can move between the cached server render and now.
    <span
      suppressHydrationWarning
      className={cn("text-[15px] font-bold", line.urgent ? "text-up-orange-ink" : "text-foreground")}
    >
      {line.text}
    </span>
  )
}

/** Wraps a run of `Fold`s so they read as one list with hairlines between. */
export function FoldList({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border border-y border-border empty:hidden">{children}</div>
}

/**
 * A titled block that stays shut until someone wants it.
 *
 * A native `<details>`, so the text is in the first HTML for crawlers and
 * find-in-page, and it works before the page hydrates.
 */
export function Fold({
  label,
  children,
  defaultOpen = false,
}: {
  label: ReactNode
  children: ReactNode
  /** For the one block a sparse listing has, so the page is never all headings. */
  defaultOpen?: boolean
}) {
  return (
    <details className="group" open={defaultOpen}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-up-sm text-[15px] font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-up-orange [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">{label}</span>
        <RiArrowDownSLine
          className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  )
}

/**
 * The one card a listing page leads with: who can apply, or what a job asks for.
 * Long lists show the first `max`; the rest are in the page, one tap away.
 */
export function CheckCard({ title, items, max = 5 }: { title: string; items: CheckPoint[]; max?: number }) {
  const [expanded, setExpanded] = useState(false)
  if (items.length === 0) return null
  // One line over the limit is not worth a button.
  const limit = items.length <= max + 1 ? items.length : max

  return (
    <section className="rounded-up-xl border border-border bg-card p-4 lg:px-[22px] lg:py-5">
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      <ul className="mt-4 space-y-3">
        {items.map((item, i) => (
          <li
            key={i}
            hidden={!expanded && i >= limit}
            className="flex gap-3 text-[15px] leading-snug text-foreground [&[hidden]]:hidden"
          >
            <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-up-fill text-foreground">
              <RiCheckLine className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="min-w-0">
              {item.label ? <span className="text-muted-foreground">{item.label}: </span> : null}
              {item.text}
            </span>
          </li>
        ))}
      </ul>
      {items.length > limit ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mt-2 min-h-11 text-[14px] font-bold text-foreground underline-offset-2 hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${items.length}`}
        </button>
      ) : null}
    </section>
  )
}

/** Body prose — the reading size, matched across all four pages. */
export function DetailProse({ children }: { children: ReactNode }) {
  return (
    <p className="whitespace-pre-wrap text-[17px] leading-[1.6] text-foreground">{children}</p>
  )
}

/** A labelled fact with an icon, e.g. "Deadline: 12 Sep 2026". */
export function Fact({
  icon: Icon,
  label,
  iconClassName = "text-up-orange-ink",
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  iconClassName?: string
  children: ReactNode
}) {
  return (
    <li className="flex gap-2.5">
      <Icon className={cn("mt-0.5 h-4 w-4 flex-shrink-0", iconClassName)} aria-hidden />
      <span className="min-w-0">
        <strong className="font-bold text-foreground">{label}:</strong>{" "}
        <span className="text-muted-foreground">{children}</span>
      </span>
    </li>
  )
}

/** Wrapper for a run of `Fact` rows. */
export function FactList({ children }: { children: ReactNode }) {
  return <ul className="space-y-2 text-[15px]">{children}</ul>
}

/** Plain bulleted list, for requirements and benefits. */
export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-inside list-disc space-y-1 text-[15px] text-muted-foreground">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  )
}

/**
 * Trust signals, rendered only when the backend actually sends them.
 *
 * An unchecked link must never be shown as a checked one, so the caller is
 * responsible for passing nothing rather than a default.
 */
export function TrustBar({ parts }: { parts: string[] }) {
  if (parts.length === 0) return null
  return (
    <div className="flex items-center gap-2.5 rounded-up-lg bg-up-lime-tint px-4 py-3 text-[15px] font-semibold text-foreground">
      <RiCheckboxCircleFill className="h-5 w-5 flex-shrink-0" aria-hidden />
      <span className="min-w-0">{parts.join(" · ")}</span>
    </div>
  )
}

/**
 * "Why you're seeing this".
 *
 * The score and reasons are recomputed on the page rather than read off the
 * listing, because these endpoints return content with no notion of who is
 * reading it. `lib/ranking` is the same scorer the feed runs over its rows, and
 * `useContentRanking` feeds it the same reader and the same server base score,
 * so the number here is the number on the card that was tapped — and the
 * reasons below it are that number, itemised.
 *
 * It is labelled the way the card labels it, for the same reason: one listing
 * showing "61 glow" here and "100% match" there reads as two systems
 * disagreeing, which is precisely what it used to be.
 */
export function WhyCard({
  reasons,
  match,
  caveat,
  bare = false,
}: {
  reasons: string[]
  /** 0–100, the same match the feed card shows. */
  match: number | null
  /** Shown as an amber row under the reasons, e.g. a missing closing date. */
  caveat?: string | null
  /** Only the reasons, for use inside a `Fold` that already carries the title. */
  bare?: boolean
}) {
  if (reasons.length === 0) return null

  const list = (
    <ul className={cn("space-y-3", !bare && "mt-4")}>
      {reasons.map((reason, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-snug text-foreground">
          <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-up-lime-tint text-foreground">
            <RiCheckboxCircleLine className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span className="min-w-0">{reason}</span>
        </li>
      ))}
      {caveat && (
        <li className="flex gap-3 text-[15px] leading-snug text-foreground">
          <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-up-orange-tint text-up-orange-ink">
            <RiErrorWarningLine className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span className="min-w-0 text-muted-foreground">{caveat}</span>
        </li>
      )}
    </ul>
  )
  if (bare) return list

  return (
    <section className="rounded-up-xl border border-border bg-card p-4 lg:px-[22px] lg:py-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-bold text-foreground">Why you&apos;re seeing this</h2>
        {match !== null && (
          <span className="shrink-0 rounded-full bg-up-orange-tint px-2.5 py-1 text-xs font-bold text-up-orange-ink">
            <b className="font-display">{match}</b>% match
          </span>
        )}
      </div>
      {list}
    </section>
  )
}

export type SimilarRow = {
  _id: string
  title: string
  /** Line under the title, e.g. "NGN 500,000". */
  meta?: string | null
  /** Short date on the right, e.g. "Sep 12". */
  date?: string | null
}

/** Rendered in the flow on phones, and in the sticky rail on desktop. */
export function SimilarList({
  items,
  basePath,
  label = "Similar, also open",
  className,
}: {
  items: SimilarRow[]
  /** Route prefix, e.g. "/events". */
  basePath: string
  label?: string
  className?: string
}) {
  if (items.length === 0) return null

  return (
    <section className={cn("space-y-2.5", className)}>
      <SectionLabel>{label}</SectionLabel>
      <ul className="divide-y divide-border">
        {items.map((row) => (
          <li key={row._id}>
            <Link
              href={`${basePath}/${row._id}`}
              className="group flex min-h-12 items-center justify-between gap-4 py-3 text-[15px] leading-snug text-foreground"
            >
              <span className="min-w-0">
                <span className="line-clamp-2 transition-colors group-hover:text-up-orange-ink">{row.title}</span>
                {row.meta && <span className="mt-0.5 block text-[13px] text-muted-foreground">{row.meta}</span>}
              </span>
              {row.date && <span className="shrink-0 text-[13px] text-muted-foreground">{row.date}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Hashtag row under the hero subtitle. */
export function TagRow({ tags, className }: { tags: string[]; className?: string }) {
  if (tags.length === 0) return null
  return (
    <div className={cn("flex flex-wrap gap-x-3 gap-y-1.5", className)}>
      {tags.map((tag, i) => (
        <span key={i} className="text-[13px] font-medium text-muted-foreground">
          #{tag}
        </span>
      ))}
    </div>
  )
}
