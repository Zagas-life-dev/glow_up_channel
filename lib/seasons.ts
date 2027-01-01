/**
 * Seasonal themes — the platform dresses itself for the year's big moments on
 * its own, from the calendar, with no deploy or admin switch needed.
 *
 * Windows (local date of the reader's device), checked in this order so the
 * bigger celebration wins when two overlap:
 *   - Christmas: 1 - 31 December.
 *   - Halloween: all of October.
 *   - New Year: 1 - 3 January, ending at midnight as the 4th starts (after
 *     Eid, which wins on the rare years it falls in those days).
 *   - Eid al-Fitr: the week of celebration that ends Ramadan — the day before
 *     1 Shawwal through 6 Shawwal. The date moves ~11 days earlier every year
 *     and is read from the Umm al-Qura Islamic calendar built into the
 *     browser (Intl), so it tracks the real Hijri date with no table to keep
 *     up. Moon sighting can put Eid a day either side of the computed date;
 *     the day-before start absorbs an early Eid, and NEXT_PUBLIC_EID_DATE
 *     (YYYY-MM-DD) pins the confirmed date once it is announced.
 *   - Valentine's Day: 12-16 February (2 days either side of the 14th).
 *   - Workers' Day: 29 April - 3 May (2 days either side of 1 May).
 *   - Easter: 14 days before Easter Sunday to 7 days after it, computed
 *     (Gregorian computus), never hardcoded.
 *
 * Overrides, strongest first:
 *   1. `?season=<name>|off` on any URL — kept for the browser tab
 *      (sessionStorage) so designers can preview a season out of its window.
 *      `?season=auto` clears it.
 *   2. `NEXT_PUBLIC_SEASON_OVERRIDE` — the same values, set at build time to
 *      force a season on or turn the whole system off.
 */

export const SEASONS = ["christmas", "newyear", "halloween", "eid", "valentines", "workers", "easter"] as const
export type Season = (typeof SEASONS)[number]
export type SeasonSetting = Season | "off" | "auto"

/** Easter Sunday for a Gregorian year (Anonymous Gregorian / Meeus algorithm). Month is 0-based. */
export function easterSunday(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31) // 3 = March, 4 = April
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

const DAY_MS = 24 * 60 * 60 * 1000
export const EASTER_DAYS_BEFORE = 14
export const EASTER_DAYS_AFTER = 7
export const EID_DAYS_BEFORE = 1
export const EID_DAYS_AFTER = 6
/** Valentine's and Workers' Day run this many days either side of the day. */
export const SHORT_EVENT_PAD = 2
/** The New Year theme's last day in January. */
export const NEW_YEAR_LAST_DAY = 3

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / DAY_MS)
}

let hijriFormat: Intl.DateTimeFormat | null | undefined
function hijri(): Intl.DateTimeFormat | null {
  if (hijriFormat === undefined) {
    try {
      hijriFormat = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", day: "numeric" })
    } catch {
      hijriFormat = null
    }
  }
  return hijriFormat
}

const eidCache = new Map<number, Date | null>()

/**
 * 1 Shawwal (Eid al-Fitr) in a Gregorian year, from the Umm al-Qura calendar,
 * or a pinned date from NEXT_PUBLIC_EID_DATE when it is in that year. Null
 * when the runtime has no Islamic calendar.
 */
export function eidAlFitr(year: number): Date | null {
  const pinned = process.env.NEXT_PUBLIC_EID_DATE
  if (pinned && /^\d{4}-\d{2}-\d{2}$/.test(pinned) && Number(pinned.slice(0, 4)) === year) {
    const [y, m, d] = pinned.split("-").map(Number)
    return new Date(y, m - 1, d)
  }
  if (eidCache.has(year)) return eidCache.get(year) ?? null
  const fmt = hijri()
  let found: Date | null = null
  if (fmt) {
    for (let d = new Date(year, 0, 1, 12); d.getFullYear() === year; d = new Date(d.getTime() + DAY_MS)) {
      const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]))
      if (parts.month === "10" && parts.day === "1") {
        found = new Date(d.getFullYear(), d.getMonth(), d.getDate())
        break
      }
    }
  }
  eidCache.set(year, found)
  return found
}

/** The season the calendar puts `date` in, or null outside every window. */
export function seasonForDate(date: Date): Season | null {
  const month = date.getMonth()
  const year = date.getFullYear()
  if (month === 11) return "christmas"
  if (month === 9) return "halloween"

  const eid = eidAlFitr(year)
  if (eid) {
    const d = daysBetween(date, eid)
    if (d >= -EID_DAYS_BEFORE && d <= EID_DAYS_AFTER) return "eid"
  }

  if (month === 0 && date.getDate() <= NEW_YEAR_LAST_DAY) return "newyear"

  if (Math.abs(daysBetween(date, new Date(year, 1, 14))) <= SHORT_EVENT_PAD) return "valentines"
  if (Math.abs(daysBetween(date, new Date(year, 4, 1))) <= SHORT_EVENT_PAD) return "workers"

  const e = daysBetween(date, easterSunday(year))
  if (e >= -EASTER_DAYS_BEFORE && e <= EASTER_DAYS_AFTER) return "easter"

  return null
}

export function parseSeasonSetting(value: string | null | undefined): SeasonSetting | null {
  const v = value?.trim().toLowerCase()
  if (!v) return null
  if (v === "off" || v === "auto") return v
  return (SEASONS as readonly string[]).includes(v) ? (v as Season) : null
}

/** Resolves overrides against the calendar. `override` null/"auto" means use the date. */
export function resolveSeason(date: Date, override: SeasonSetting | null): Season | null {
  if (override === "off") return null
  if (override && override !== "auto") return override
  return seasonForDate(date)
}

/** A stable key per season instance, so per-season state resets next year. */
export function seasonKey(season: Season, date: Date): string {
  // Christmas that started in December belongs to that year, also on 1-6 Jan.
  const year = season === "christmas" && date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear()
  return `${season}-${year}`
}
