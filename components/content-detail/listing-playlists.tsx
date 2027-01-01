"use client"

/**
 * "In these playlists" on a listing page.
 *
 * Lists every playlist the listing sits in — the viewer's own first (private and
 * Saved included), then other people's public ones — and each row opens that
 * playlist scrolled to this listing, which pulses briefly. The add-to-playlist
 * button stays at the top, so adding it to another list is one tap away.
 *
 * PC only on listing pages (the rail). Gifts mount it twice; the fetch is shared.
 */

import { useEffect, useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { ChevronRight, Lock } from "lucide-react"

import { PlaylistCover } from "@/components/playlists/playlist-cover"
import { usePlaylist } from "@/contexts/playlist-context"
import { useAuth } from "@/lib/auth-context"
import {
  containingPlaylistMeta,
  fetchContainingPlaylists,
  membershipSignature,
  mineFromContext,
  playlistItemLink,
  type ContainingPlaylist,
  type ContainingPlaylists,
  type ListingPlaylistType,
} from "@/lib/playlists/listing-playlists"

/** Rows shown per group before "Show all". */
const COLLAPSED_ROWS = 4

// Both mounts ask at once; one request answers them.
const inflight = new Map<string, Promise<ContainingPlaylists>>()
function sharedFetch(type: ListingPlaylistType, id: string, key: string) {
  let p = inflight.get(key)
  if (!p) {
    p = fetchContainingPlaylists(type, id)
    inflight.set(key, p)
    const clear = () => setTimeout(() => inflight.delete(key), 3000)
    p.then(clear, clear)
  }
  return p
}

export interface ListingPlaylistsProps {
  type: ListingPlaylistType
  id: string
  /** The square add-to-playlist button; omitted for signed-out visitors. */
  addButton?: ReactNode
  className?: string
}

export function ListingPlaylists({ type, id, addButton, className }: ListingPlaylistsProps) {
  const { isAuthenticated } = useAuth()
  const { playlists, sharedPlaylists } = usePlaylist()
  const ownLists = useMemo(() => [...playlists, ...sharedPlaylists], [playlists, sharedPlaylists])
  const signature = useMemo(() => membershipSignature(ownLists, id), [ownLists, id])

  const [data, setData] = useState<ContainingPlaylists | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!id) return
    let live = true
    const key = `${type}:${id}:${isAuthenticated ? "in" : "out"}:${signature}`
    sharedFetch(type, id, key)
      .then((d) => {
        if (!live) return
        setData(d)
        setFailed(false)
      })
      .catch(() => {
        if (live) setFailed(true)
      })
    return () => {
      live = false
    }
  }, [type, id, isAuthenticated, signature])

  // Own lists: the endpoint's answer, or the context's copy when it could not answer.
  const mine = failed || !data ? (isAuthenticated ? mineFromContext(ownLists, id) : []) : data.mine
  const others = data?.public ?? []
  const inMine = mine.length > 0

  if (!addButton && !inMine && others.length === 0) return null

  return (
    <div className={className}>
      {addButton ? (
        <div className="flex items-center gap-3">
          {addButton}
          <p className="text-[13px] leading-snug text-muted-foreground">
            {inMine ? "Add it to another playlist." : "Save it to a playlist to come back to it."}
          </p>
        </div>
      ) : null}

      <PlaylistGroup title="In your playlists" rows={mine} listingId={id} />
      <PlaylistGroup title={inMine ? "Also in" : "In playlists"} rows={others} listingId={id} />
    </div>
  )
}

function PlaylistGroup({ title, rows, listingId }: { title: string; rows: ContainingPlaylist[]; listingId: string }) {
  const [expanded, setExpanded] = useState(false)
  if (rows.length === 0) return null
  const shown = expanded ? rows : rows.slice(0, COLLAPSED_ROWS)

  return (
    <section className="mt-4 first:mt-0">
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {title} <span className="tabular-nums">· {rows.length}</span>
      </p>
      <ul className="-mx-2">
        {shown.map((p) => (
          <li key={p._id}>
            <Link
              href={playlistItemLink(p._id, listingId)}
              className="group flex items-center gap-3 rounded-up-md px-2 py-2 transition-colors hover:bg-up-fill focus-visible:bg-up-fill focus-visible:outline-none"
            >
              <PlaylistCover
                seed={p._id}
                types={p.types}
                empty={p.itemCount === 0}
                imageUrl={p.coverImage}
                images={p.coverImages}
                rounded="rounded-up-sm"
                className="h-10 w-10 shrink-0"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-bold text-foreground group-hover:text-up-orange-ink">
                  {p.name}
                </span>
                <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                  {p.mine && !p.isPublic ? <Lock className="h-3 w-3 shrink-0" aria-hidden /> : null}
                  {containingPlaylistMeta(p)}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {rows.length > COLLAPSED_ROWS ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-[13px] font-bold text-foreground underline-offset-2 hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      ) : null}
    </section>
  )
}

export default ListingPlaylists
