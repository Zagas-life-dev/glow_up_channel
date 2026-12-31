"use client"

/**
 * Is the full-screen For You feed on screen? It is always dark, in light and dark
 * mode alike, and the bars around it (feed header, phone tab bar) go dark with it.
 */

import { useEffect, useSyncExternalStore } from "react"

let on = false
const listeners = new Set<() => void>()

function set(next: boolean) {
  on = next
  if (next) document.documentElement.dataset.reels = "on"
  else delete document.documentElement.dataset.reels
  listeners.forEach((listener) => listener())
}

/** Held by the reels themselves, for as long as they are mounted. */
export function useHoldReelsMode() {
  useEffect(() => {
    set(true)
    return () => set(false)
  }, [])
}

export function useReelsMode(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => on,
    () => false,
  )
}
