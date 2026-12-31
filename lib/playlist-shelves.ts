/**
 * Playlists as shelves: which rows there are, what sits on each, and the search
 * sentence. The same rules as the feeds (lib/feed-shelves.ts), for lists instead of
 * listings. Pure; the UI is components/playlists/playlist-shelves.tsx.
 */

import type { Playlist } from "@/contexts/playlist-context"
import { CATEGORIES, getCategory, type Category } from "@/lib/categories"
import { matchWords, wordLabel, type Has, type Words } from "@/lib/feed-shelves"
import { pickedForYou } from "@/lib/playlist-search"

/** The server names up to three categories per list, from the listings inside it. */
export const listHas: Has<Playlist> = (list, id) => (list.categories ?? []).includes(id)

const savesOf = (list: Playlist) => list.saveCount ?? 0
const opensOf = (list: Playlist) => list.metrics?.viewCount ?? 0

export type ListSort = "saved" | "opened" | "new" | "soon"

/** `closing`: ids of listings that close within a week (hooks/use-closing-soon.ts). */
export function sortLists(lists: Playlist[], sort: ListSort, closing: ReadonlySet<string> | null = null): Playlist[] {
  const by = {
    saved: (a: Playlist, b: Playlist) => savesOf(b) - savesOf(a) || opensOf(b) - opensOf(a),
    opened: (a: Playlist, b: Playlist) => opensOf(b) - opensOf(a) || savesOf(b) - savesOf(a),
    new: (a: Playlist, b: Playlist) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0),
    soon: (a: Playlist, b: Playlist) => closingIn(b, closing) - closingIn(a, closing) || savesOf(b) - savesOf(a),
  }[sort]
  return [...lists].sort(by)
}

/** How many of the list's first listings close this week (Discover sends the first six). */
export function closingIn(list: Playlist, closing: ReadonlySet<string> | null): number {
  if (!closing) return 0
  return (list.items ?? []).filter((item) => closing.has(String(item.contentId))).length
}

/** "3 close this week", or "3+" when only part of the list was looked at. */
export function closingLabel(list: Playlist, closing: ReadonlySet<string> | null): string | null {
  const n = closingIn(list, closing)
  if (n === 0) return null
  const part = list.itemCount > (list.items?.length ?? 0)
  return `${n}${part ? "+" : ""} ${n === 1 && !part ? "closes" : "close"} this week`
}

/** One closing listing is true of nearly every list at a month's end. Two make it worth opening now. */
const MIN_CLOSING = 2

/** Made by a person, not by UP itself. */
export const byPerson = (list: Playlist) => (list.createdBy?.firstName ?? "").trim().toLowerCase() !== "up"

const PLACE =
  /\b(africans?|nigerians?|lagos|abuja|ibadan|port harcourt|enugu|kano|kaduna|kenyans?|nairobi|mombasa|ghanaians?|ghana|accra|kumasi|south africans?|cape town|johannesburg|uganda|kampala|rwanda|kigali|tanzania|ethiopia|egypt|cairo|morocco|senegal|cameroon|zambia|zimbabwe|botswana|namibia|malawi|nigeria|kenya|africa|uk|usa|canada|germany|europe)\b/i

/** Shelves in the order they are shown. The ones with a name of their own first. */
const PLAN: [id: string, title: string][] = [
  ["top", "Most saved now"],
  ["soon", "Closing this week"],
  ["you", "Picked for you"],
  ["students", "For students"],
  ["remote", "Work from anywhere"],
  ["people", "Made by people on UP"],
  ["funding", "Money for your idea"],
  ["scholarships", "Scholarships"],
  ["internships", "Internships"],
  ["entry-level", "Your first job"],
  ["places", "By country"],
  ["tech", "Tech"],
  ["conferences", "Conferences and summits"],
  ["creative", "Creative work"],
  ["marketing", "Marketing"],
]
const TITLES = new Map(PLAN)

export function listShelfTitle(id: string): string {
  return TITLES.get(id) ?? getCategory(id)?.label ?? "Playlists"
}

/** Can `?cat=` open this? A category, or one of the shelves above. */
export const isListShelf = (id: string | null): id is string => Boolean(id && (TITLES.has(id) || getCategory(id)))

export type ListContext = {
  /** Ids of listings closing within a week; null while that is loading or unknown. */
  closing: ReadonlySet<string> | null
  /** The reader's strongest category ids. */
  mine: string[]
}

/** The lists on one shelf, best first. The server's order already ranks by fit and quality. */
export function listsOn(lists: Playlist[], id: string, { closing, mine }: ListContext): Playlist[] {
  if (id === "top") return sortLists(lists, "saved")
  if (id === "soon") return sortLists(lists.filter((list) => closingIn(list, closing) >= MIN_CLOSING), "soon", closing)
  if (id === "you") return pickedForYou(lists, mine, 24)
  if (id === "people") return sortLists(lists.filter(byPerson), "opened")
  if (id === "places") return lists.filter((list) => PLACE.test(list.name))
  return lists.filter((list) => listHas(list, id))
}

const MIN_ON_SHELF = 3
const PER_SHELF = 10

export type ListShelf = { id: string; title: string; category: Category | null; total: number; lists: Playlist[] }

export function buildListShelves(lists: Playlist[], context: ListContext): ListShelf[] {
  // A list gets one early spot; later shelves show it again only when they run short.
  const used = new Set<string>()
  const shelves: ListShelf[] = []
  for (const [id, title] of PLAN) {
    const all = listsOn(lists, id, context)
    if (all.length < MIN_ON_SHELF) continue
    // Most saved and closing soonest are facts: they keep their exact order.
    const row = id === "top" || id === "soon" ? all : [...all.filter((list) => !used.has(list._id)), ...all.filter((list) => used.has(list._id))]
    const shown = row.slice(0, PER_SHELF)
    // "Closing this week" cuts across everything, so being on it uses up no other spot.
    if (id !== "soon") for (const list of shown) used.add(list._id)
    shelves.push({ id, title, category: getCategory(id) ?? null, total: all.length, lists: shown })
  }
  return shelves
}

/** Categories with lists in them, most lists first. */
export function listCategories(lists: Playlist[], pick: (category: Category) => boolean = () => true): { category: Category; count: number }[] {
  return CATEGORIES.filter(pick)
    .map((category) => ({ category, count: lists.filter((list) => listHas(list, category.id)).length }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
}

// ---------------------------------------------------------------------------
// "Show me [what] for [who] in [field]"

const WHAT = ["scholarships", "internships", "remote", "funding", "conferences", "training"]
const WHO = ["students", "entry-level", "experienced", "women"]
const SAY: Record<string, string> = { remote: "remote work" }

export function listWordLabel(blank: number, id: string): string {
  if (!id && blank === 0) return "all playlists"
  return SAY[id] ?? wordLabel("opportunities", blank, id)
}

/** The choices for one blank, narrowed by the blanks before it and never by those after. */
export function listWordOptions(lists: Playlist[], words: Words, blank: number): { id: string; label: string; count: number }[] {
  const pool = matchWords(lists, words.map((id, i) => (i < blank ? id : "")) as Words, listHas)
  const ids = blank === 0 ? WHAT : blank === 1 ? WHO : CATEGORIES.filter((c) => c.group === "fields").map((c) => c.id)
  const rows = ids
    .map((id) => ({ id, label: listWordLabel(blank, id), count: pool.filter((list) => listHas(list, id)).length }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
  return [{ id: "", label: listWordLabel(blank, ""), count: pool.length }, ...rows]
}

/** Sentences worth offering ready-made: a kind and a reader with several lists in both. */
export function readyLists(lists: Playlist[]): { words: Words; label: string; count: number }[] {
  return WHAT.flatMap((what) =>
    WHO.map((who) => ({
      words: [what, who, ""] as Words,
      label: `${listWordLabel(0, what)} for ${listWordLabel(1, who)}`,
      count: lists.filter((list) => listHas(list, what) && listHas(list, who)).length,
    })),
  )
    .filter((row) => row.count > 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
}
