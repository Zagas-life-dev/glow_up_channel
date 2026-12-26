"use client"

import { RiCalendarEventLine } from "react-icons/ri"
import { toast } from "sonner"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { downloadIcs, googleCalendarUrl, type CalendarItem } from "@/lib/calendar"

/**
 * "Add to calendar": Google Calendar or an .ics for Apple / Outlook. Inline, so it
 * can sit inside the "Closes 12 Sep" caption under the apply button.
 */
export function AddToCalendar({
  item,
  className = "",
  variant = "inline",
}: {
  item: CalendarItem
  className?: string
  /** "button": the full-size "Remind me" pill on the listing pages. */
  variant?: "inline" | "button"
}) {
  const google = googleCalendarUrl(item)
  if (!google) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={
          variant === "button"
            ? `inline-flex h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-border bg-card px-4 text-[15px] font-bold text-foreground transition-colors hover:border-up-border-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-up-orange ${className}`
            : `inline-flex items-center gap-1 font-semibold text-up-orange underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-up-orange/40 ${className}`
        }
      >
        <RiCalendarEventLine className={variant === "button" ? "h-[18px] w-[18px]" : "h-3.5 w-3.5"} aria-hidden />
        {variant === "button" ? "Remind me" : "Add to calendar"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center">
        <DropdownMenuItem onSelect={() => window.open(google, "_blank", "noopener,noreferrer")}>Google Calendar</DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            if (downloadIcs(item)) toast.success("Calendar file saved. Open it to add the reminder.")
          }}
        >
          Apple / Outlook (.ics)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** "Closes 12 Sep · Add to calendar" for the apply caption. */
export function DeadlineNote({ label, item }: { label: string; item: CalendarItem }) {
  return (
    <>
      {label} <span aria-hidden>·</span> <AddToCalendar item={item} />
    </>
  )
}
