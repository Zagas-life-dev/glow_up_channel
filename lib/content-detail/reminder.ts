import type { CalendarItem } from "@/lib/calendar"
import { getSiteUrl } from "@/lib/site-url"

const DAY = 86_400_000

type Reminder = {
  /** "/opportunities/123" */
  path: string
  title: string
  /** The last day to act: closing date, or registration for an event. */
  deadline?: string | null
  /** When an event happens. */
  start?: string | null
  end?: string | null
}

/**
 * What "Remind me" puts in the calendar: the deadline, else the event itself. A listing
 * with no date gets a nudge in a week, and the calendar lets them move it. Null once the
 * date has passed.
 */
export function listingReminder({ path, title, deadline, start, end }: Reminder, now = Date.now()): CalendarItem | null {
  const url = `${getSiteUrl()}${path}`
  const at = (value?: string | null) => (value ? Date.parse(value) : NaN)
  // A deadline is often stored as midnight at the start of its day: it still counts that day.
  if (at(deadline) + DAY > now) return { title: `Deadline: ${title}`, url, start: deadline!, allDay: true }
  if (!Number.isNaN(at(deadline)) && Number.isNaN(at(start))) return null
  if (at(start) > now) return { title, url, start: start!, end: end ?? null }
  if (!Number.isNaN(at(start))) return null
  return { title: `Look at: ${title}`, url, start: new Date(now + 7 * DAY), allDay: true }
}
