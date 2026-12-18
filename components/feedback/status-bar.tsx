"use client"

/**
 * Talk to UP building blocks, in UP's design language (same treatments as the Tracker):
 * navy hero with the orange glow, orange eyebrow, display headings, Ri icons on tinted
 * tiles. Never emojis.
 */

import type { IconType } from "react-icons"
import { RiChat3Line } from "react-icons/ri"
import { cn } from "@/lib/utils"
import { FEEDBACK_TYPES, STATUS_STEPS, statusLabel, statusStep, type FeedbackStatus, type FeedbackType } from "@/lib/feedback"

/** Received / Looking into it / Done / Closed. "Looking into it" is the hot one: orange with navy text. */
export function FeedbackStatusPill({ status, className, onNavy = false }: { status: FeedbackStatus; className?: string; onNavy?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold",
        status === "looking" && "bg-up-orange text-[#0B1233]",
        status === "done" && (onNavy ? "bg-up-on-navy text-up-navy" : "bg-up-solid text-up-on-solid"),
        status === "received" && (onNavy ? "bg-up-navy-subtle text-up-on-navy" : "bg-up-fill text-foreground"),
        status === "closed" && (onNavy ? "bg-up-navy-subtle text-up-on-navy-muted" : "bg-up-fill text-muted-foreground"),
        className,
      )}
    >
      {statusLabel(status)}
    </span>
  )
}

/** Received → Looking into it → Done as three bars (like the Tracker journey). Closed shows greyed. */
export function FeedbackStatusBar({ status, showLabels = false, onNavy = false }: { status: FeedbackStatus; showLabels?: boolean; onNavy?: boolean }) {
  const step = statusStep(status)
  const closed = status === "closed"
  return (
    <div>
      <div className="flex gap-1" role="img" aria-label={`Status: ${statusLabel(status)}`}>
        {STATUS_STEPS.map((s, i) => (
          <span
            key={s.status}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              i < step
                ? closed
                  ? onNavy ? "bg-up-on-navy-faint" : "bg-muted-foreground opacity-40"
                  : "bg-up-orange"
                : onNavy ? "bg-up-navy-subtle" : "bg-up-hairline",
            )}
          />
        ))}
      </div>
      {showLabels ? (
        <div className={cn("mt-2 flex text-[12px]", onNavy ? "text-up-on-navy-muted" : "text-muted-foreground")}>
          {STATUS_STEPS.map((s, i) => (
            <span
              key={s.status}
              className={cn(
                "flex-1",
                i === step - 1 && !closed && (onNavy ? "font-bold text-up-on-navy" : "font-bold text-foreground"),
                i === 1 && "text-center",
                i === 2 && "text-right",
              )}
            >
              {s.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function feedbackIcon(type: FeedbackType): IconType {
  return FEEDBACK_TYPES.find((t) => t.type === type)?.icon ?? RiChat3Line
}

/** The type's icon on a tinted tile (the Ri-icon stand-in for a thumbnail). */
export function FeedbackTypeTile({ type, className }: { type: FeedbackType; className?: string }) {
  const Icon = feedbackIcon(type)
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-11 w-11 shrink-0 place-items-center rounded-up-md",
        type === "listing_report" || type === "bug" ? "bg-up-orange-tint text-up-orange-ink" : "bg-up-fill text-foreground",
        className,
      )}
    >
      <Icon className="h-5 w-5" />
    </span>
  )
}

/** Navy page header with the drifting orange glow, as on the Tracker. */
export function TalkHero({
  eyebrow = "Talk to UP",
  title,
  children,
  className,
}: {
  eyebrow?: React.ReactNode
  title: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn("relative mt-3 overflow-hidden rounded-up-2xl bg-up-navy px-5 pb-5 pt-6 text-up-on-navy sm:mt-4 sm:px-8 sm:pb-7 sm:pt-8", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -right-24 -top-28 h-72 w-72 rounded-full bg-up-orange opacity-25 blur-3xl motion-safe:animate-[up-drift_15s_ease-in-out_infinite]" />
      </div>
      <div className="relative">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-up-orange">
          <RiChat3Line className="h-3.5 w-3.5" aria-hidden />
          {eyebrow}
        </p>
        <h1 className="mt-2 font-display text-[26px] font-bold leading-[1.1] text-up-on-navy sm:text-[36px]">{title}</h1>
        {children}
      </div>
    </header>
  )
}

/** Small orange uppercase label over a section, as used across the platform. */
export function SectionEyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-[11px] font-bold uppercase tracking-[0.12em] text-up-orange-ink", className)}>{children}</p>
}
