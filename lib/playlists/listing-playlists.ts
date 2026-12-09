/**
 * Listing ↔ playlist links.
 *
 * A listing page shows every playlist the listing is in; tapping one opens the
 * playlist at that listing (`?item=<listingId>`), which scrolls to the row and
 * pulses it. The helpers here are the pure parts of both ends.
 */

export type ListingPlaylistType = "opportunity" | "job" | "event" | "resource" | "gift"

/** One playlist chip, as `GET /api/playlists/containing/:type/:id` returns it. */
export interface ContainingPlaylist {
  _id: string
  name: string
  isPublic: boolean
  isGroup?: boolean
  coverImage: string | null
  coverImages?: string[]
  itemCount: number
  types: string[]
  /** 1-based position of the listing in the list; null if it could not be found. */
  position: number | null
  itemId: string | null
  mine: boolean
  ownerName: string | null
}

export interface ContainingPlaylists {
  mine: ContainingPlaylist[]
  public: ContainingPlaylist[]
}

/** The query param that carries the listing to highlight. */
export const HIGHLIGHT_PARAM = "item"

/** How long the highlight pulse stays on a row, in ms. Matches the CSS animation. */
export const HIGHLIGHT_MS = 2400

/** The playlist page, opened at one listing. */
export function playlistItemLink(playlistId: string, listingId: string): string {
  return `/playlists/${encodeURIComponent(playlistId)}?${HIGHLIGHT_PARAM}=${encodeURIComponent(listingId)}`
}

/** DOM id of a playlist row, so the page can scroll to it. */
export function playlistRowDomId(itemId: string): string {
  return `playlist-item-${itemId}`
}

/**
 * The row to highlight for an `?item=` value: matched on the listing id (what the
 * listing page sends) and, as a fallback, on the playlist entry's own id.
 */
export function findHighlightItem<T extends { _id: string; contentId: string | { toString(): string } }>(
  items: readonly T[],
  param: string | null | undefined,
): T | null {
  const wanted = (param || "").trim()
  if (!wanted) return null
  return (
    items.find((item) => String(item.contentId) === wanted) ??
    items.find((item) => String(item._id) === wanted) ??
    null
  )
}

/**
 * "#3 of 12" plus who owns it, for a chip's second line.
 * Own lists say Private when they are; other people's say whose they are.
 */
export function containingPlaylistMeta(p: ContainingPlaylist): string {
  const parts: string[] = []
  if (p.mine) {
    if (!p.isPublic) parts.push("Private")
  } else if (p.ownerName) {
    parts.push(`by ${p.ownerName}`)
  }
  if (p.position) parts.push(`#${p.position} of ${p.itemCount}`)
  else parts.push(`${p.itemCount} ${p.itemCount === 1 ? "item" : "items"}`)
  return parts.join(" · ")
}

/**
 * Fallback for the viewer's own lists when the endpoint is unreachable (older
 * backend, network blip): the playlist context already holds them with items.
 */
export function mineFromContext(
  lists: readonly {
    _id: string
    name: string
    isPublic: boolean
    isGroup?: boolean
    coverImage?: string | null
    coverImages?: string[]
    items: readonly { _id: string; contentId: string; contentType: string }[]
  }[],
  listingId: string,
): ContainingPlaylist[] {
  const seen = new Set<string>()
  const out: ContainingPlaylist[] = []
  for (const list of lists) {
    if (seen.has(list._id)) continue
    const items = list.items ?? []
    const index = items.findIndex((i) => String(i.contentId) === listingId)
    if (index < 0) continue
    seen.add(list._id)
    out.push({
      _id: list._id,
      name: list.name,
      isPublic: list.isPublic,
      isGroup: list.isGroup,
      coverImage: list.coverImage ?? null,
      coverImages: list.coverImages,
      itemCount: items.length,
      types: items.slice(0, 6).map((i) => i.contentType),
      position: index + 1,
      itemId: items[index]._id,
      mine: true,
      ownerName: null,
    })
  }
  return out
}

/**
 * A stable signature of which own lists hold the listing, so the chips refetch
 * after the add-to-playlist modal adds or removes it.
 */
export function membershipSignature(
  lists: readonly { _id: string; items?: readonly { contentId: string }[] }[],
  listingId: string,
): string {
  return lists
    .filter((l) => (l.items ?? []).some((i) => String(i.contentId) === listingId))
    .map((l) => l._id)
    .sort()
    .join(",")
}

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080"

/** Playlists holding a listing. Throws on a failed request so the caller can fall back. */
export async function fetchContainingPlaylists(
  type: ListingPlaylistType,
  id: string,
  signal?: AbortSignal,
): Promise<ContainingPlaylists> {
  const headers: Record<string, string> = {}
  const token = typeof window !== "undefined" ? window.localStorage.getItem("accessToken") : null
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(
    `${API_BASE_URL}/api/playlists/containing/${encodeURIComponent(type)}/${encodeURIComponent(id)}`,
    { headers, signal, cache: "no-store" },
  )
  if (!res.ok) throw new Error(`containing ${res.status}`)
  const body = (await res.json()) as { success?: boolean; data?: Partial<ContainingPlaylists> }
  return {
    mine: Array.isArray(body.data?.mine) ? body.data!.mine! : [],
    public: Array.isArray(body.data?.public) ? body.data!.public! : [],
  }
}
