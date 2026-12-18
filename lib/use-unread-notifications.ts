"use client"

/**
 * The bell's unread count, shared by every bell on the page (sidebar + home bar).
 *
 * One poll for the whole app: every 60 s while the tab is visible, again when it
 * comes back into focus, and straight away after the notifications page marks
 * something read (refreshUnreadNotifications). Signed out = 0, no requests.
 */

import { useEffect, useSyncExternalStore } from "react"
import { useAuth } from "@/lib/auth-context"
import { getUnreadCount } from "@/lib/subscriptions"

const POLL_MS = 60_000

let unread = 0
let subscribers = 0
let timer: ReturnType<typeof setInterval> | null = null
let inFlight = false
const listeners = new Set<() => void>()

function emit(next: number) {
  if (next === unread) return
  unread = next
  listeners.forEach((l) => l())
}

async function fetchCount() {
  if (inFlight || typeof document === "undefined" || document.visibilityState === "hidden") return
  inFlight = true
  try {
    const data = await getUnreadCount()
    emit(Math.max(0, Number(data.unread) || 0))
  } catch {
    // Offline or signed out mid-session: keep the last number.
  } finally {
    inFlight = false
  }
}

function onVisible() {
  if (document.visibilityState === "visible") void fetchCount()
}

function start() {
  void fetchCount()
  timer = setInterval(() => void fetchCount(), POLL_MS)
  document.addEventListener("visibilitychange", onVisible)
  window.addEventListener("focus", onVisible)
}

function stop() {
  if (timer) clearInterval(timer)
  timer = null
  document.removeEventListener("visibilitychange", onVisible)
  window.removeEventListener("focus", onVisible)
}

/** Re-count now, or set the number directly when the caller already knows it. */
export function refreshUnreadNotifications(known?: number) {
  if (typeof known === "number") emit(Math.max(0, known))
  else void fetchCount()
}

export function useUnreadNotifications(): number {
  const { isAuthenticated } = useAuth()

  useEffect(() => {
    if (!isAuthenticated) return
    subscribers += 1
    if (subscribers === 1) start()
    return () => {
      subscribers -= 1
      if (subscribers === 0) stop()
    }
  }, [isAuthenticated])

  // A sign-out leaves the last user's number behind: clear it.
  useEffect(() => {
    if (!isAuthenticated) emit(0)
  }, [isAuthenticated])

  const count = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => unread,
    () => 0,
  )
  return isAuthenticated ? count : 0
}

/** "99+" past 99, the way the backend caps it. */
export function badgeLabel(n: number): string {
  return n > 99 ? "99+" : String(n)
}
