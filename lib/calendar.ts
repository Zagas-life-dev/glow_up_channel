/**
 * "Add to calendar" for deadlines and events: a Google Calendar link and an .ics
 * file (Apple Calendar, Outlook, anything else). A calendar reminder reaches people
 * who have no push and skip email, so a deadline is not missed.
 *
 * A deadline is an all-day event on its day with alarms 3 days and 1 day before.
 * An event with a start time is a timed event (end = endDate, else start + 2h).
 */

export interface CalendarItem {
  title: string
  /** Absolute link back to the listing on UP. */
  url: string
  start: string | Date
  end?: string | Date | null
  /** Deadline: all-day on its date. Otherwise a timed event. */
  allDay?: boolean
  details?: string
}

const pad = (n: number) => String(n).padStart(2, "0")

/** 20261212 (all-day) or 20261212T093000Z (UTC). */
function stamp(d: Date, allDay: boolean): string {
  if (allDay) return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
}

function range(item: CalendarItem): { start: Date; end: Date; allDay: boolean } | null {
  const start = new Date(item.start)
  if (Number.isNaN(start.getTime())) return null
  const allDay = !!item.allDay
  if (allDay) {
    const day = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()))
    return { start: day, end: new Date(day.getTime() + 864e5), allDay }
  }
  const end = item.end ? new Date(item.end) : null
  return { start, end: end && end > start ? end : new Date(start.getTime() + 2 * 3600e3), allDay }
}

function describe(item: CalendarItem): string {
  return [item.details, `Open on UP: ${item.url}`].filter(Boolean).join("\n\n")
}

export function googleCalendarUrl(item: CalendarItem): string | null {
  const r = range(item)
  if (!r) return null
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: item.title,
    dates: `${stamp(r.start, r.allDay)}/${stamp(r.end, r.allDay)}`,
    details: describe(item),
  })
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}

/** RFC 5545 text escaping. */
function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1")
}

/** RFC 5545 lines are at most 75 octets; continuation lines start with a space. */
function fold(line: string): string {
  const out: string[] = []
  let rest = line
  while (rest.length > 74) {
    out.push(rest.slice(0, 74))
    rest = " " + rest.slice(74)
  }
  out.push(rest)
  return out.join("\r\n")
}

export function icsContent(item: CalendarItem, now = new Date()): string | null {
  const r = range(item)
  if (!r) return null
  const when = r.allDay
    ? [`DTSTART;VALUE=DATE:${stamp(r.start, true)}`, `DTEND;VALUE=DATE:${stamp(r.end, true)}`]
    : [`DTSTART:${stamp(r.start, false)}`, `DTEND:${stamp(r.end, false)}`]
  const alarms = (r.allDay ? ["-P3D", "-P1D"] : ["-P1D", "-PT2H"]).flatMap((t) => [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(item.title)}`,
    `TRIGGER:${t}`,
    "END:VALARM",
  ])
  const uid = `${stamp(r.start, r.allDay)}-${item.url.replace(/[^a-zA-Z0-9]/g, "").slice(-40)}@up`
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UP//Deadlines//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp(now, false)}`,
    ...when,
    `SUMMARY:${esc(item.title)}`,
    `DESCRIPTION:${esc(describe(item))}`,
    `URL:${item.url}`,
    ...alarms,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n")
}

/** Save the .ics: Apple Calendar / Outlook open it straight away on phones. */
export function downloadIcs(item: CalendarItem): boolean {
  const body = icsContent(item)
  if (!body || typeof document === "undefined") return false
  const blob = new Blob([body], { type: "text/calendar;charset=utf-8" })
  const href = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = href
  a.download = `${item.title.replace(/[^\w\- ]+/g, "").trim().slice(0, 60) || "deadline"}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
  return true
}
