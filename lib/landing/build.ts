/**
 * Everything the landing page shows that is real: worked out on the server from every
 * live listing, held for ten minutes, and sent as small as it goes. The page never
 * loads the listings themselves.
 */

import { unstable_cache } from "next/cache"
import { normalizeFeedListItem } from "@/lib/feed-content-type"
import { dateOf, seenBy, spread, stillOpen, type Listing } from "@/lib/feed-shelves"
import type { CategoryFeed } from "@/lib/categories"
import { picturesFor, type Picture } from "@/lib/listing-pictures"
import { createReelPhotoPicker } from "@/lib/reel-photo"
import { SENTENCES, indexOf, type Pick3 } from "@/lib/landing/words"

const DAY = 24 * 60 * 60 * 1000
export const FRESH_SECONDS = 600
export const LANDING_FEEDS = ["opportunities", "jobs", "events", "resources"] as const

export type LandingCard = {
  id: string
  type: "opportunity" | "job" | "event" | "resource"
  title: string
  href: string
  /** "Closes today", "8 days left", "Free". */
  tag: string | null
  hot: boolean
  seen: number
  saves: number
  likes: number
  /** Best first; the next one is used when one fails to load. */
  pictures: Picture[]
}

export type LandingData = {
  /** When it was worked out. */
  at: number
  members: number | null
  open: number
  /** How many listings each possible sentence leaves, and how many of those close today. */
  counts: number[]
  closing: number[]
  /** Sentences the page plays through until someone touches it. */
  demo: { pick: Pick3; cards: LandingCard[] }[]
  /** What closes today, or this week on a quiet day. */
  soon: { count: number; when: "today" | "this week"; cards: LandingCard[] }
  feeds: { feed: CategoryFeed; count: number; cards: LandingCard[] }[]
}

const DEMO: Pick3[] = [
  [1, 1, 1],
  [2, 2, 1],
  [4, 3, 0],
  [7, 0, 1],
  [3, 1, 0],
  [2, 7, 1],
]

/** Only what this file reads, so the held copy stays small. */
function slim(row: Listing): Listing {
  const keep = ["_id", "title", "type", "image", "stockImage", "company", "organizer", "organization", "provider", "author", "url", "applicationLink", "externalUrl", "dates", "deadline", "canonicalTags", "metrics", "category", "isPremium", "price", "pricing"]
  const out = Object.fromEntries(keep.filter((key) => row[key] != null).map((key) => [key, row[key]])) as Listing
  const at = row.location as { country?: string; isRemote?: boolean; remoteCountries?: string[]; places?: { country?: string }[] } | null | undefined
  out.countries = [at?.country, ...(at?.remoteCountries ?? []), ...(at?.places ?? []).map((place) => place.country)].filter(Boolean)
  out.anywhere = !at || !at.country || at.country === "Global" || (at.isRemote === true && !at.remoteCountries?.length)
  return out
}

async function page(feed: CategoryFeed, n: number) {
  const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/${feed}?limit=50&page=${n}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`${feed} page ${n}: ${response.status}`)
  const body = (await response.json()) as { data?: Record<string, unknown> & { pagination?: { hasMore?: boolean } } }
  return { rows: (body.data?.[feed] as Record<string, unknown>[] | undefined) ?? [], more: Boolean(body.data?.pagination?.hasMore) }
}

async function loadFeed(feed: CategoryFeed): Promise<Listing[]> {
  const byId = new Map<string, Listing>()
  // Three at a time: quick, without a burst that trips the backend's limit.
  for (let n = 1, more = true; more && n <= 30; n += 3) {
    const pages = await Promise.all([page(feed, n), page(feed, n + 1), page(feed, n + 2)])
    for (const { rows } of pages) {
      for (const row of rows) {
        const item = slim(normalizeFeedListItem(feed, row) as unknown as Listing)
        if (item._id) byId.set(item._id, item)
      }
    }
    more = pages[2].more && pages[2].rows.length > 0
  }
  return [...byId.values()]
}

// One entry per feed: each stays under the cache's 2 MB limit. A failed load throws, so it is never held.
const heldFeed = unstable_cache(loadFeed, ["landing-feed"], { revalidate: FRESH_SECONDS })

async function countMembers(): Promise<number | null> {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/feed/member-count`, { next: { revalidate: FRESH_SECONDS }, signal: AbortSignal.timeout(8_000) })
    const members = ((await response.json()) as { data?: { members?: unknown } }).data?.members
    return typeof members === "number" && members > 0 ? members : null
  } catch {
    return null
  }
}

const has = (item: Listing, ...tags: string[]) => Array.isArray(item.canonicalTags) && item.canonicalTags.some((tag) => tags.includes(tag as string))

const IS_WHAT: ((item: Listing) => boolean)[] = [
  () => true,
  (item) => item.type !== "resource" && has(item, "type:scholarship"),
  (item) => item.type === "job",
  (item) => has(item, "type:internship", "type:apprenticeship", "type:graduate-trainee"),
  (item) => item.type !== "resource" && has(item, "type:grant"),
  (item) => item.type !== "resource" && has(item, "type:fellowship"),
  (item) => item.type !== "resource" && has(item, "type:competition", "type:award", "type:hackathon"),
  (item) => item.type === "event",
  (item) => item.type === "resource" && !isPaid(item),
]
const IS_WHO: ((item: Listing) => boolean)[] = [
  () => true,
  (item) => has(item, "level:student"),
  (item) => has(item, "level:entry", "type:graduate-trainee"),
  (item) => has(item, "community:founders", "skill:entrepreneurship"),
  (item) => has(item, "community:women"),
  (item) => has(item, "community:researchers", "skill:research"),
  (item) => has(item, "community:creatives", "industry:media-creative"),
  (item) => has(item, "community:tech", "industry:technology", "industry:data-ai"),
]
const COUNTRY = [null, "Nigeria", "Kenya", "Ghana", "South Africa"]
const IS_WHERE = COUNTRY.map((country) => (item: Listing) => !country || item.anywhere === true || (item.countries as string[]).includes(country))

function isPaid(item: Listing): boolean {
  const pricing = item.pricing as { isFree?: boolean } | null | undefined
  return item.isPremium === true || Number(item.price ?? 0) > 0 || pricing?.isFree === false
}

export function matches(item: Listing, [what, who, where]: Pick3): boolean {
  return IS_WHAT[what](item) && IS_WHO[who](item) && IS_WHERE[where](item)
}

/** Whole days until it closes (or starts), by the calendar: 0 is today. */
export function daysUntil(item: Listing, now: number): number | null {
  const date = item.type === "resource" ? null : dateOf(item)
  return date === null ? null : Math.max(0, Math.floor(date / DAY) - Math.floor(now / DAY))
}

function tagOf(item: Listing, now: number): { tag: string | null; hot: boolean } {
  if (item.type === "resource") return isPaid(item) ? { tag: "Paid", hot: false } : { tag: "Free", hot: true }
  const days = daysUntil(item, now)
  if (days === null) return { tag: "Open", hot: false }
  const event = item.type === "event"
  const tag = days === 0 ? (event ? "Today" : "Closes today") : days === 1 ? (event ? "Tomorrow" : "1 day left") : event ? `In ${days} days` : `${days} days left`
  return { tag, hot: days <= 7 }
}

const metric = (item: Listing, key: string) => Number((item.metrics as Record<string, unknown> | undefined)?.[key] ?? 0) || 0
const ownPicture = (item: Listing) => typeof item.image === "string" && item.image.startsWith("https://")

/** Real flyers first, then what most people have seen, and no organiser or photo beside itself. */
function best(items: Listing[], n: number): Listing[] {
  const order = [...items].sort((a, b) => Number(a.type === "resource") - Number(b.type === "resource") || Number(ownPicture(b)) - Number(ownPicture(a)) || seenBy(b) - seenBy(a))
  return spread(order.slice(0, n * 4), n).slice(0, n)
}

/** One row of cards. No picture shows twice in a row. */
export function cardsFor(items: Listing[], n: number, now: number): LandingCard[] {
  const photo = createReelPhotoPicker({ remember: false })
  const used = new Set<string>()
  return best(items, n).map((item) => {
    const all = picturesFor(item, 210, 262, photo)
    const pictures = [...all.filter((picture) => !used.has(picture.src)), ...all.filter((picture) => used.has(picture.src))].slice(0, 3)
    used.add(pictures[0].src)
    const type = item.type as LandingCard["type"]
    return {
      id: item._id,
      type,
      title: item.title.length > 90 ? `${item.title.slice(0, 88).trim()}…` : item.title,
      href: `/${type === "opportunity" ? "opportunities" : `${type}s`}/${item._id}`,
      ...tagOf(item, now),
      seen: seenBy(item),
      saves: metric(item, "saveCount"),
      likes: metric(item, "likeCount"),
      pictures,
    }
  })
}

async function openListings(now: number): Promise<Listing[]> {
  const feeds = await Promise.all(LANDING_FEEDS.map((feed) => heldFeed(feed)))
  return feeds.flat().filter((item) => stillOpen(item, now))
}

export function buildLanding(items: Listing[], members: number | null, now: number): LandingData {
  const counts = new Array<number>(SENTENCES).fill(0)
  const closing = new Array<number>(SENTENCES).fill(0)
  const closesIn = (item: Listing, days: number) => {
    const left = item.type === "event" ? null : daysUntil(item, now)
    return left !== null && left <= days
  }
  for (const item of items) {
    const today = closesIn(item, 0)
    const [whats, whos, wheres] = [IS_WHAT, IS_WHO, IS_WHERE].map((tests) => tests.flatMap((test, i) => (test(item) ? [i] : [])))
    for (const what of whats) for (const who of whos) for (const where of wheres) {
      const at = indexOf([what, who, where])
      counts[at] += 1
      if (today) closing[at] += 1
    }
  }
  const today = items.filter((item) => closesIn(item, 0))
  const soon = today.length >= 5 ? today : items.filter((item) => closesIn(item, 7))
  return {
    at: now,
    members,
    open: items.length,
    counts,
    closing,
    demo: DEMO.filter((pick) => counts[indexOf(pick)] >= 5).map((pick) => ({ pick, cards: cardsFor(items.filter((item) => matches(item, pick)), 6, now) })),
    soon: { count: soon.length, when: soon === today ? "today" : "this week", cards: cardsFor(soon, 10, now) },
    feeds: LANDING_FEEDS.map((feed) => {
      const type = feed === "opportunities" ? "opportunity" : feed.slice(0, -1)
      const own = items.filter((item) => item.type === type)
      return { feed, count: own.length, cards: cardsFor(own, 5, now) }
    }),
  }
}

/** The page's data, or null when the backend cannot be reached: the page has a version without it. */
export async function getLanding(): Promise<LandingData | null> {
  try {
    const now = Date.now()
    const [items, members] = await Promise.all([openListings(now), countMembers()])
    return items.length ? buildLanding(items, members, now) : null
  } catch (error) {
    console.error("landing data:", error instanceof Error ? error.message : error)
    return null
  }
}

/** The cards for one sentence. */
export async function getSentence(pick: Pick3): Promise<LandingCard[]> {
  const now = Date.now()
  return cardsFor((await openListings(now)).filter((item) => matches(item, pick)), 8, now)
}

