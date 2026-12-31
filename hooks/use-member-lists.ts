"use client"

/**
 * Someone else's public playlists, with their covers and how often each was saved and
 * opened. The profile endpoint sends only names, so the rest comes from the playlists
 * already loaded for browsing, and from the list itself when it is not among them.
 */

import { useEffect, useMemo, useState } from "react"
import type { Playlist } from "@/contexts/playlist-context"
import { usePlaylistPool } from "@/hooks/use-playlist-pool"

const API = process.env.NEXT_PUBLIC_BACKEND_URL ?? ""
const PAGE = 50
const MAX_PAGES = 4
/** Lists asked for one by one, at most. */
const MAX_SINGLE = 12

async function get<T>(path: string): Promise<T> {
  const token = localStorage.getItem("accessToken")
  const response = await fetch(`${API}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  const json = (await response.json()) as { success?: boolean; data?: T }
  if (!response.ok || !json.success || !json.data) throw new Error(`Failed to load ${path}`)
  return json.data
}

async function listsBy(userId: string): Promise<Playlist[]> {
  const out: Playlist[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const data = await get<{ playlists: Playlist[]; hasMore?: boolean }>(`/api/profile/${userId}/playlists?page=${page}&limit=${PAGE}`)
    out.push(...data.playlists)
    if (!data.hasMore) break
  }
  return out
}

/** Null while loading. Pass a null `userId` to load nothing. */
export function useMemberLists(userId: string | null, viewerKey: string): { lists: Playlist[] | null; failed: boolean } {
  const pool = usePlaylistPool(viewerKey)
  const [base, setBase] = useState<{ userId: string; lists: Playlist[]; failed: boolean } | null>(null)
  const [single, setSingle] = useState<{ asked: string; found: ReadonlyMap<string, Playlist> }>({ asked: "", found: new Map() })

  useEffect(() => {
    if (!userId) return
    let live = true
    listsBy(userId)
      .then((lists) => live && setBase({ userId, lists, failed: false }))
      .catch(() => live && setBase({ userId, lists: [], failed: true }))
    return () => {
      live = false
    }
  }, [userId])

  const current = base && base.userId === userId ? base : null
  const browsing = pool.lists
  const known = useMemo(() => new Map((browsing ?? []).map((list) => [list._id, list])), [browsing])
  const settled = browsing !== null || pool.failed
  const missing = useMemo(
    () => (current && settled ? current.lists.filter((list) => list.itemCount > 0 && !known.has(list._id)).slice(0, MAX_SINGLE).map((list) => list._id).join(",") : ""),
    [current, settled, known],
  )
  useEffect(() => {
    if (!missing) return
    let live = true
    void Promise.allSettled(missing.split(",").map((id) => get<{ playlist: Playlist }>(`/api/playlists/${id}`))).then((done) => {
      if (!live) return
      setSingle({ asked: missing, found: new Map(done.flatMap((result) => (result.status === "fulfilled" ? [[result.value.playlist._id, result.value.playlist] as const] : []))) })
    })
    return () => {
      live = false
    }
  }, [missing])

  // Shown once every count is in: sorting again under the reader would move the shelf.
  const ready = settled && single.asked === missing
  const lists = useMemo(
    () =>
      current && (ready || current.lists.length === 0)
        ? current.lists
            .filter((list) => list.itemCount > 0)
            .map((list) => ({ ...list, ...known.get(list._id), ...single.found.get(list._id) }))
            .sort((a, b) => (b.saveCount ?? 0) - (a.saveCount ?? 0))
        : null,
    [current, ready, known, single],
  )
  return { lists, failed: current?.failed ?? false }
}
