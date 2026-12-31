"use client"

/**
 * Every public playlist, loaded once per visit in the server's order for this reader
 * (lib/playlist-engagement.ts). The shelves, counts and search all work on it, so
 * nothing on the page waits again.
 */

import { useCallback, useEffect, useState } from "react"
import type { Playlist } from "@/contexts/playlist-context"
import { fetchDiscoverPage, heldDiscover, loadDiscover, patchDiscover } from "@/lib/playlist-engagement"
import { understandQuery } from "@/lib/search/fuzzy"

export function usePlaylistPool(viewerKey: string) {
  const [state, setState] = useState<{ key: string; lists: Playlist[] | null; failed: boolean }>(() => ({
    key: viewerKey,
    lists: heldDiscover(viewerKey),
    failed: false,
  }))
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    loadDiscover(viewerKey)
      .then((lists) => live && setState({ key: viewerKey, lists, failed: false }))
      .catch(() => live && setState({ key: viewerKey, lists: null, failed: true }))
    return () => {
      live = false
    }
  }, [viewerKey, attempt])

  const retry = useCallback(() => {
    setState((was) => ({ ...was, failed: false }))
    setAttempt((n) => n + 1)
  }, [])

  /** Update one card in place after a save, without loading everything again. */
  const patch = useCallback(
    (id: string, update: (list: Playlist) => Playlist) => {
      const lists = patchDiscover(viewerKey, id, update)
      if (lists) setState({ key: viewerKey, lists, failed: false })
    },
    [viewerKey],
  )

  // Another reader's order must never show, not even for a frame.
  const current = state.key === viewerKey ? state : { lists: heldDiscover(viewerKey), failed: false }
  return { lists: current.lists, failed: current.failed, retry, patch }
}

/**
 * Lists the server finds for a typed search. It also looks at the titles of everything
 * inside each list, which the page does not have. Ids, best match first.
 */
export function useServerMatches(text: string): string[] {
  const term = text.trim()
  const [found, setFound] = useState<{ term: string; ids: string[] }>({ term: "", ids: [] })
  useEffect(() => {
    if (term.length < 2) return
    let live = true
    const timer = setTimeout(() => {
      fetchDiscoverPage({ seed: null, limit: 50, q: understandQuery(term).apiSearch })
        .then((page) => live && setFound({ term, ids: page.playlists.map((list) => list._id) }))
        // The page's own matches are already on screen.
        .catch(() => {})
    }, 300)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [term])
  return found.term === term ? found.ids : []
}
