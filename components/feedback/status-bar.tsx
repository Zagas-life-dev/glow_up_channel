"use client"

/** Received → Looking into it → Done, as three bars. Closed threads show all three, greyed. */

import { cn } from "@/lib/utils"
import { STATUS_STEPS, statusLabel, statusStep, type FeedbackStatus } from "@/lib/feedback"

export function FeedbackStatusPill({ status, className }: { status: FeedbackStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold",
        status === "done" && "bg-up-solid text-up-on-solid",
        status === "looking" && "bg-up-orange text-white",
        status === "received" && "bg-up-fill text-foreground",
        status === "closed" && "bg-up-fill text-muted-foreground",
        className,
      )}
    >
      {statusLabel(status)}
    </span>
  )
}

export function FeedbackStatusBar({ status, showLabels = false }: { status: FeedbackStatus; showLabels?: boolean }) {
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
              i < step ? (closed ? "bg-muted-foreground/40" : "bg-up-orange") : "bg-up-hairline",
            )}
          />
        ))}
      </div>
      {showLabels ? (
        <div className="mt-1.5 flex text-[11px] text-muted-foreground">
          {STATUS_STEPS.map((s, i) => (
            <span key={s.status} className={cn("flex-1", i === step - 1 && !closed && "font-semibold text-foreground", i === 1 && "text-center", i === 2 && "text-right")}>
              {s.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
