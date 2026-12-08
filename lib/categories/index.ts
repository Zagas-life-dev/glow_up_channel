/**
 * Browse categories for every feed (jobs, events, opportunities, resources).
 *
 * A category is a set of official taxonomy tags; a listing is in it when its
 * `canonicalTags` share any one of them. The list APIs filter by that rule
 * through the `tags` param, and `/api/search/categories` counts by it, so the
 * picker, the filter and the counts always agree.
 *
 * `categories.json` is mirrored byte for byte from the backend
 * (src/taxonomy/categories.json) — lib/categories/categories.test.ts holds the
 * two equal and checks every tag id exists.
 */

import CATEGORIES_JSON from "@/lib/categories/categories.json"

export type CategoryFeed = "jobs" | "events" | "opportunities" | "resources"

export type CategoryGroupId = "fields" | "people" | "kinds"

export type Category = {
  id: string
  label: string
  icon: string
  group: CategoryGroupId
  tags: string[]
  keywords: string[]
}

export type CategoryGroup = { id: CategoryGroupId; label: string }

export const CATEGORY_GROUPS = CATEGORIES_JSON.groups as CategoryGroup[]
export const CATEGORIES = CATEGORIES_JSON.categories as Category[]

const BY_ID = new Map(CATEGORIES.map((category) => [category.id, category]))

export function getCategory(id: string | null | undefined): Category | undefined {
  return id ? BY_ID.get(id) : undefined
}

/** The `tags` list param for a category, or "" for none / unknown. */
export function categoryTagsParam(id: string | null | undefined): string {
  return getCategory(id)?.tags.join(",") ?? ""
}

/** Live counts per feed, as `/api/search/categories` returns them. */
export type CategoryCounts = Partial<
  Record<CategoryFeed, { total: number; categories: Record<string, number> }>
>

/**
 * Categories worth offering on a feed: the ones with something live in them,
 * biggest first inside each group. With no counts yet (first paint, offline)
 * every category is offered in its written order, so the picker never opens
 * empty.
 */
export function categoriesForFeed(
  feed: CategoryFeed | "all",
  counts?: CategoryCounts | null,
): { category: Category; count: number | null }[] {
  const countFor = (id: string): number | null => {
    if (!counts) return null
    if (feed === "all") {
      let sum = 0
      let seen = false
      for (const entry of Object.values(counts)) {
        if (!entry) continue
        seen = true
        sum += entry.categories[id] ?? 0
      }
      return seen ? sum : null
    }
    const entry = counts[feed]
    return entry ? entry.categories[id] ?? 0 : null
  }

  const rows = CATEGORIES.map((category, index) => ({ category, count: countFor(category.id), index }))
  const offered = rows.filter((row) => row.count === null || row.count > 0)
  const groupOrder = new Map(CATEGORY_GROUPS.map((group, i) => [group.id, i]))
  return offered
    .sort(
      (a, b) =>
        (groupOrder.get(a.category.group) ?? 0) - (groupOrder.get(b.category.group) ?? 0) ||
        (b.count ?? 0) - (a.count ?? 0) ||
        a.index - b.index,
    )
    .map(({ category, count }) => ({ category, count }))
}

/** Does a listing's tag list put it in the category? */
export function inCategory(tags: unknown, id: string): boolean {
  const category = getCategory(id)
  if (!category || !Array.isArray(tags)) return false
  return tags.some((tag) => typeof tag === "string" && category.tags.includes(tag))
}
