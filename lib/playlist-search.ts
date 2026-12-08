/**
 * Playlist search and personal picks, on the same engine as the search page
 * (lib/search/fuzzy): typos fixed, similar words counted, the name first.
 *
 * Discover is searched and ranked on the server (playlistRankingService); this
 * is for the reader's own shelves (Saved, Mine, Shared), which are already
 * loaded and filter in place.
 */

import type { Playlist } from "@/contexts/playlist-context"
import { CATEGORIES, getCategory, type Category } from "@/lib/categories"
import { relevance, understandQuery, type UnderstoodQuery } from "@/lib/search/fuzzy"

/** A playlist read as a listing: name as title, hashtags as tags, item titles in the body. */
function asRankable(playlist: Playlist): Record<string, unknown> {
  const itemTitles = (playlist.items ?? []).map((item) => item.title).filter((t): t is string => typeof t === "string")
  return {
    title: playlist.name ?? "",
    tags: [...(playlist.hashtags ?? []), ...(playlist.categories ?? []).map((id) => getCategory(id)?.label ?? "")],
    company: playlist.createdBy?.firstName ?? "",
    description: [playlist.description ?? "", ...itemTitles].join(" "),
  }
}

/** A shelf narrowed to a search, best match first; ties keep shelf order. */
export function searchShelf(lists: Playlist[], term: string | UnderstoodQuery): Playlist[] {
  const query = typeof term === "string" ? understandQuery(term) : term
  if (query.terms.length === 0) return lists
  return lists
    .map((playlist, index) => ({ playlist, index, match: relevance(asRankable(playlist), query) }))
    .filter((entry) => entry.match >= 25)
    .sort((a, b) => b.match - a.match || a.index - b.index)
    .map((entry) => entry.playlist)
}

/** Playlist categories with lists in them, most lists first. */
export function playlistCategoryRows(counts: Record<string, number> | null | undefined): { category: Category; count: number }[] {
  if (!counts) return []
  return CATEGORIES.map((category) => ({ category, count: counts[category.id] ?? 0 }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
}

/** The reader's strongest categories, from their profile's tag weights. */
export function topCategoriesFor(tagWeights: Map<string, number> | null | undefined, limit = 4): string[] {
  if (!tagWeights || tagWeights.size === 0) return []
  return CATEGORIES.map((category) => ({
    id: category.id,
    score: category.tags.reduce((sum, tag) => sum + (tagWeights.get(tag) ?? 0), 0),
  }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((row) => row.id)
}

/**
 * Discover lists that sit in the reader's categories, best fit first, keeping
 * the server's order on a tie (it already ranks by quality and freshness).
 */
export function pickedForYou(lists: Playlist[], categoryIds: string[], limit = 8): Playlist[] {
  if (categoryIds.length === 0) return []
  const weight = new Map(categoryIds.map((id, i) => [id, categoryIds.length - i]))
  return lists
    .map((playlist, index) => ({
      playlist,
      index,
      fit: (playlist.categories ?? []).reduce((sum, id) => sum + (weight.get(id) ?? 0), 0),
    }))
    .filter((entry) => entry.fit > 0)
    .sort((a, b) => b.fit - a.fit || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.playlist)
}
