/**
 * The three boxes at the top of a listing page: "Closes today", "Worth EUR 100,000",
 * "Open in 6 countries". Only what the listing says; a fact it does not have gives its
 * box to the next one.
 */

import { dateZone, locationLine } from "@/lib/content-detail/format"
import { formatListingPrice } from "@/lib/currency/listing-price"
import { resourceKind, resourcePrice, type ResourceLike } from "@/lib/resources/browse"

export type FactBox = { label: string; value: string; /** Orange: soon, or free. */ hot?: boolean }

const DAY = 86_400_000

/** "graduate-trainee" as "Graduate trainee". */
export const readable = (text: string) => {
  const words = text.trim().replace(/[-_]+/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Calendar days from today, in the listing's zone: a deadline stored as midnight still counts today. */
function daysAway(value: string, timeZone?: string | null): number {
  const day = (at: string | number) => Date.parse(new Date(at).toLocaleDateString("en-CA", { timeZone: dateZone(at, timeZone) }))
  return Math.round((day(value) - day(Date.now())) / DAY)
}

function shortDate(value: string, timeZone?: string | null, weekday = false): string {
  const date = new Date(value)
  const zone = dateZone(value, timeZone)
  const year = date.toLocaleDateString("en-GB", { year: "numeric", timeZone: zone })
  const thisYear = new Date().toLocaleDateString("en-GB", { year: "numeric", timeZone: zone })
  const far = year !== thisYear && Math.abs(date.getTime() - Date.now()) > 180 * DAY
  return date
    .toLocaleDateString("en-GB", {
      ...(weekday ? { weekday: "short" as const } : null),
      day: "numeric",
      month: "short",
      ...(far ? { year: "numeric" as const } : null),
      timeZone: zone,
    })
    .replace(",", "")
}

const usable = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value))

function closes(value: unknown): FactBox {
  if (!usable(value)) return { label: "Closes", value: "No date given" }
  const days = daysAway(value)
  if (days < 0) return { label: "Closed", value: shortDate(value) }
  const text = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days <= 14 ? `In ${days} days` : shortDate(value)
  return { label: "Closes", value: text, hot: days <= 3 }
}

type Place = { isRemote?: boolean; remoteCountries?: unknown; country?: string | null; city?: string | null; province?: string | null }

/** "Open in: Nigeria" for something anyone there can apply to, "Where: Lagos" for a place you go to. */
function place(location: Place | null | undefined, remote: string): FactBox | null {
  if (!location) return null
  if (location.isRemote) {
    const countries = Array.isArray(location.remoteCountries) ? location.remoteCountries.length : 0
    if (countries > 1) return { label: "Open in", value: `${countries} countries` }
    return { label: "Where", value: location.country ? `${remote}, ${location.country}` : remote }
  }
  const town = location.city || location.province
  if (town) return { label: "Where", value: town }
  return location.country ? { label: "Open in", value: location.country } : null
}

const three = (boxes: (FactBox | null | undefined | false)[]): FactBox[] => boxes.filter((box): box is FactBox => !!box).slice(0, 3)
const box = (label: string, value: unknown): FactBox | null => (typeof value === "string" && value.trim() ? { label, value: readable(value) } : null)

export function opportunityFacts(item: any): FactBox[] {
  const worth = formatListingPrice(item ?? {}, null, null).primary
  return three([
    closes(item?.dates?.applicationDeadline),
    worth ? { label: "Worth", value: worth === "Paid" ? "Funded" : worth } : box("Kind", item?.type || item?.category),
    place(item?.location, "Online"),
  ])
}

export function jobFacts(item: any): FactBox[] {
  const pay = formatListingPrice(item ?? {}, null, null).primary
  return three([
    closes(item?.dates?.applicationDeadline),
    pay ? { label: "Pay", value: pay } : box("Type", item?.jobType) ?? box("Level", item?.experienceLevel),
    place(item?.location, "Remote"),
  ])
}

export function eventFacts(item: any): FactBox[] {
  const starts = item?.dates?.startDate
  const zone = item?.dates?.timezone
  let date: FactBox = { label: "Date", value: "No date given" }
  if (usable(starts)) {
    const days = daysAway(starts, zone)
    date = {
      label: days < 0 ? "Started" : "Date",
      value: days === 0 ? "Today" : days === 1 ? "Tomorrow" : shortDate(starts, zone, true),
      hot: days >= 0 && days <= 3,
    }
  }
  const price = formatListingPrice(item ?? {}, null, null).primary
  return three([
    date,
    price ? { label: "Ticket", value: price } : { label: "Ticket", value: "Free", hot: false },
    place(item?.location, "Online"),
  ])
}

export function resourceFacts(item: any, where: string | null): FactBox[] {
  const price = resourcePrice(item as ResourceLike)
  const pages = typeof item?.pageCount === "number" && item.pageCount > 0 ? item.pageCount : null
  return three([
    price === "paid" ? { label: "Price", value: "Paid" } : price === "free" ? { label: "Price", value: "Free", hot: true } : null,
    pages ? { label: "Length", value: `${pages} ${pages === 1 ? "page" : "pages"}` } : box("Length", item?.duration),
    box("Kind", resourceKind(item as ResourceLike)),
    where ? { label: "Where", value: where } : null,
  ])
}

/** Does the full place say more than its box can ("Lagos, Nigeria · also Abuja")? */
export function placeNeedsMore(location: any): boolean {
  return Boolean(location?.address) || (Array.isArray(location?.places) && location.places.length > 0 && Boolean(locationLine(location)))
}
