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
export function AddToCalendar({ item, className = "" }: { item: CalendarItem; className?: string }) {
  const google = googleCalendarUrl(item)
  if (!google) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={`inline-flex items-center gap-1 font-semibold text-up-orange underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-up-orange/40 ${className}`}
      >
        <RiCalendarEventLine className="h-3.5 w-3.5" aria-hidden />
        Add to calendar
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
