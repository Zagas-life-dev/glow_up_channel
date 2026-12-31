/**
 * The Opportunities, Jobs, Events and Resources feeds as shelves: one row per
 * category, and a sentence with blanks to search by. Pure rules; the UI is
 * components/feed/shelf-feed.tsx and components/feed/feed-search.tsx.
 *
 * Everything works on the feed's whole list, loaded once (hooks/use-feed-pool.ts),
 * so each count is exact and picking a category or a word never waits.
 */

import { CATEGORIES, getCategory, inCategory, type Category, type CategoryFeed } from "@/lib/categories"
import { isExtremePromotion, isPromoted } from "@/lib/promotion-boost"
import { actingDateOf } from "@/lib/public-hub-order"
import { seenOf } from "@/lib/listing-seen"
import { relevance, understandQuery } from "@/lib/search/fuzzy"

export type Listing = { _id: string; title: string; type: string; [key: string]: unknown }

const DAY = 24 * 60 * 60 * 1000

/** Shelves in the order they are shown, under "Most seen now". Too few listings hides one. */
const PLAN: Record<CategoryFeed, string[]> = {
  opportunities: ["soon", "scholarships", "funding", "training", "students", "tech", "internships", "health", "social-impact", "climate", "creative", "agriculture"],
  jobs: ["soon", "remote", "internships", "entry-level", "tech", "marketing", "data-ai", "finance", "hr-admin", "creative", "engineering", "health"],
  events: ["soon", "conferences", "expos-festivals", "networking", "tech", "climate", "engineering", "entrepreneurship", "health", "creative"],
  resources: ["training", "career-development", "business", "finance", "marketing", "entrepreneurship", "data-ai", "creative"],
}

const MIN_ON_SHELF = 3
const PER_SHELF = 12
const TOP_SHELF = 10

export const NOUN: Record<CategoryFeed, string> = { opportunities: "opportunity", jobs: "job", events: "event", resources: "resource" }

export function countOf(feed: CategoryFeed, n: number): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? NOUN[feed] : feed}`
}

/** "top" and "soon" are shelves without being categories. */
export function shelfTitle(feed: CategoryFeed, id: string): string {
  if (id === "top") return "Most seen now"
  if (id === "soon") return feed === "events" ? "Happening next" : "Closing this week"
  return getCategory(id)?.label ?? "Everything"
}

export function seenBy(item: Listing): number {
  return seenOf(item.metrics as Parameters<typeof seenOf>[0])
}

const time = (value: unknown) => (typeof value === "string" ? Date.parse(value) || 0 : 0)

/** The date a listing is about: when an event starts, when anything else closes. */
export function dateOf(item: Listing): number | null {
  const start = item.type === "event" ? time((item.dates as { startDate?: unknown } | null)?.startDate) : 0
  return start || actingDateOf(item)
}

/** Open listings only: a passed deadline or a finished event has no place on a shelf. */
export function stillOpen(item: Listing, now: number): boolean {
  const ends = item.type === "event" ? time((item.dates as { endDate?: unknown } | null)?.endDate) : 0
  const date = ends || dateOf(item)
  if (date === null) return true
  // A date with no time means the whole day.
  return date + (date % DAY === 0 ? DAY : 0) > now
}

export function daysLeft(item: Listing, now: number): number | null {
  const date = dateOf(item)
  if (date === null) return null
  return Math.max(0, Math.ceil((date + (date % DAY === 0 ? DAY : 0) - now) / DAY) - (date % DAY === 0 ? 1 : 0))
}

function closesSoon(item: Listing, now: number): boolean {
  const days = daysLeft(item, now)
  return days !== null && days >= 0 && days <= 7
}

const place = (item: Listing) => dateOf(item) ?? Number.MAX_SAFE_INTEGER

export type SortId = "seen" | "soon" | "new"

export function sortListings(items: Listing[], sort: SortId): Listing[] {
  const by = {
    seen: (a: Listing, b: Listing) => seenBy(b) - seenBy(a),
    soon: (a: Listing, b: Listing) => place(a) - place(b),
    new: (a: Listing, b: Listing) => time(b.publishedAt ?? b.createdAt) - time(a.publishedAt ?? a.createdAt),
  }[sort]
  return [...items].sort(by)
}

const organiser = (item: Listing) => String(item.company || item.organizer || item.organization || item.provider || item.author || "")
const pictureOf = (item: Listing) => String(item.image || (item.stockImage as { url?: string } | null)?.url || "")

/**
 * The same order, but no organiser or picture right beside itself: a repeat waits
 * until `gap` others have passed.
 */
export function spread(items: Listing[], gap = 5): Listing[] {
  const out: Listing[] = []
  const wait = [...items]
  while (wait.length) {
    const near = out.slice(-gap)
    const at = wait.findIndex(
      (item) =>
        !near.some(
          (other) =>
            (organiser(item) && organiser(item) === organiser(other)) || (pictureOf(item) && pictureOf(item) === pictureOf(other)),
        ),
    )
    out.push(wait.splice(Math.max(at, 0), 1)[0])
  }
  return out
}

/** The listings on one shelf, best first. */
export function shelfListings(feed: CategoryFeed, items: Listing[], id: string, now: number): Listing[] {
  if (id === "top") return sortListings(items, "seen")
  if (id === "soon") {
    if (feed === "resources") return []
    // Events: whatever comes next, however far off. The rest: what shuts within a week.
    if (feed === "events") return sortListings(items.filter((item) => (dateOf(item) ?? 0) + DAY > now), "soon").slice(0, 24)
    return sortListings(items.filter((item) => closesSoon(item, now)), "soon")
  }
  return items
    .filter((item) => inCategory(item.canonicalTags, id))
    .sort((a, b) => Number(b.score ?? 0) - Number(a.score ?? 0) || seenBy(b) - seenBy(a))
}

export type Shelf = { id: string; title: string; category: Category | null; total: number; items: Listing[] }

export type Shelves = {
  /** The extreme promotion: always first, on its own (docs/extreme promotion rules). */
  lead: Listing[]
  /** Every other paid placement, labelled. */
  sponsored: Listing[]
  shelves: Shelf[]
}

export function buildShelves(feed: CategoryFeed, items: Listing[], now: number): Shelves {
  const lead = items.filter((item) => isExtremePromotion(item))
  const sponsored = items.filter((item) => !isExtremePromotion(item) && isPromoted(item))
  // A listing gets one early spot; later shelves show it only when they run short.
  const used = new Set([...lead, ...sponsored].map((item) => item._id))
  const shelves: Shelf[] = []
  for (const id of ["top", ...PLAN[feed]]) {
    const all = shelfListings(feed, items, id, now)
    // Too few to be a row, or everything there is under another name.
    if (all.length < MIN_ON_SHELF || (getCategory(id) && all.length > items.length * 0.95)) continue
    const fresh = all.filter((item) => !used.has(item._id))
    const limit = id === "top" ? TOP_SHELF : PER_SHELF
    // What closes this week, and what is seen most, are facts: they keep their exact order.
    const row = id === "top" ? fresh : id === "soon" ? all : [...fresh, ...all.filter((item) => used.has(item._id))]
    const shown = (id === "top" ? row : spread(row.slice(0, limit * 3))).slice(0, limit)
    if (shown.length < MIN_ON_SHELF) continue
    for (const item of shown) used.add(item._id)
    shelves.push({ id, title: shelfTitle(feed, id), category: getCategory(id) ?? null, total: id === "top" ? items.length : all.length, items: shown })
  }
  return { lead, sponsored, shelves }
}

/** Categories with something in them, biggest first. */
export function categoryCounts(items: Listing[], pick: (category: Category) => boolean): { category: Category; count: number }[] {
  return CATEGORIES.filter(pick)
    .map((category) => ({ category, count: items.filter((item) => inCategory(item.canonicalTags, category.id)).length }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
}

/** Ways to narrow an open shelf: the other kinds, people and fields its listings fall in. */
export function narrowBy(items: Listing[], openId: string): { category: Category; count: number }[] {
  const open = getCategory(openId)
  return categoryCounts(items, (c) => c.id !== openId && (!open || c.group !== open.group || open.group === "fields"))
    .filter((row) => row.count > 1 && row.count < items.length)
    .slice(0, 14)
}

// ---------------------------------------------------------------------------
// "Show me [what] for [who] in [field]"

/** One category id per blank, or "" for any. */
export type Words = [what: string, who: string, field: string]
export const NO_WORDS: Words = ["", "", ""]

const WHAT: Record<CategoryFeed, string[]> = {
  opportunities: ["scholarships", "funding", "training", "internships", "conferences"],
  jobs: ["internships", "remote", "freelancers"],
  events: ["conferences", "expos-festivals", "networking", "training"],
  resources: ["funding"],
}
const WHO = ["students", "entry-level", "experienced", "women"]

const SAY: Record<string, string> = {
  remote: "remote jobs",
  freelancers: "freelance jobs",
  internships: "internships",
  scholarships: "scholarships",
  funding: "grants and prizes",
  training: "courses and training",
  conferences: "conferences",
  "expos-festivals": "expos and festivals",
  networking: "meetups",
  students: "students",
  "entry-level": "beginners",
  experienced: "experienced people",
  women: "women",
}

/** What a blank reads as in the sentence. */
export function wordLabel(feed: CategoryFeed, blank: number, id: string): string {
  if (!id) return [`all ${feed}`, "anyone", "any field"][blank]
  return blank === 2 ? getCategory(id)?.label ?? "any field" : SAY[id] ?? getCategory(id)?.label ?? id
}

/** Is this item in that category? Playlists answer it their own way (lib/playlist-shelves.ts). */
export type Has<T> = (item: T, categoryId: string) => boolean
const listingHas: Has<{ canonicalTags?: unknown }> = (item, id) => inCategory(item.canonicalTags, id)

export function matchWords<T extends object>(items: T[], words: Words, has: Has<T> = listingHas): T[] {
  return items.filter((item) => words.every((id) => !id || has(item, id)))
}

/**
 * The choices for one blank, with how many listings each leaves. The sentence filters
 * from the top down: a blank is narrowed by the ones before it and never by the ones
 * after it, so a field already picked does not hide any choice of what or who.
 */
export function wordOptions(feed: CategoryFeed, items: Listing[], words: Words, blank: number): { id: string; label: string; count: number }[] {
  const pool = matchWords(items, words.map((id, i) => (i < blank ? id : "")) as Words)
  const ids = blank === 0 ? WHAT[feed] : blank === 1 ? WHO : CATEGORIES.filter((c) => c.group === "fields").map((c) => c.id)
  const rows = ids
    .map((id) => ({ id, label: wordLabel(feed, blank, id), count: pool.filter((item) => inCategory(item.canonicalTags, id)).length }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
  return [{ id: "", label: wordLabel(feed, blank, ""), count: pool.length }, ...rows]
}

/** Fill one blank. Later blanks stay, unless the new choice leaves them with nothing to show. */
export function pickWord<T extends object>(items: T[], words: Words, blank: number, id: string, has: Has<T> = listingHas): Words {
  const next = words.map((word, i) => (i === blank ? id : word)) as Words
  for (let i = blank + 1; i < next.length; i++) {
    if (next[i] && matchWords(items, next.map((word, at) => (at <= i ? word : "")) as Words, has).length === 0) next[i] = ""
  }
  return next
}

/** Sentences worth offering ready-made: a kind and a field with plenty in both. */
export function readyMade(feed: CategoryFeed, items: Listing[]): { words: Words; label: string; count: number }[] {
  const fields = categoryCounts(items, (c) => c.group === "fields").slice(0, 9)
  const rows = WHAT[feed].flatMap((what) => {
    const some = items.filter((item) => inCategory(item.canonicalTags, what))
    return fields.map(({ category }) => ({
      words: [what, "", category.id] as Words,
      label: `${SAY[what]} in ${category.label.split(/,? & /)[0]}`,
      count: some.filter((item) => inCategory(item.canonicalTags, category.id)).length,
    }))
  })
  return rows.filter((row) => row.count > 2).sort((a, b) => b.count - a.count).slice(0, 8)
}

/** A word must land in the title, tags, organiser or place, or squarely in the text. */
const MIN_RELEVANCE = 27

/** Typed search over the loaded list, best match first. Typos are fixed. */
export function searchListings(items: Listing[], text: string): { items: Listing[]; corrected: string | null } {
  const query = understandQuery(text)
  if (query.terms.length === 0) return { items, corrected: null }
  const hits = items
    .map((item) => ({ item, score: relevance(item, query) }))
    .filter((hit) => hit.score >= MIN_RELEVANCE)
    .sort((a, b) => b.score - a.score || seenBy(b.item) - seenBy(a.item))
  return { items: hits.map((hit) => hit.item), corrected: query.corrected }
}
