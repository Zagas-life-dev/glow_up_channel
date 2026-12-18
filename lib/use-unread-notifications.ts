"use client"

/**
 * The bell's unread count, shared by every bell on the page (sidebar + home bar).
 *
 * One poll for the whole app: every 60 s while the tab is visible, again when it
 * comes back into focus, and straight away after the notifications page marks
 * something read (refreshUnreadNotifications). Signed out = 0, no requests.
 *
 * When a poll finds the count went up, a new notification came in: play the
 * chime (lib/notification-sound) and count it toward the next push ask
 * (lib/prompt-cadence). The first count after start is the baseline, never new.
 */

import { useEffect, useSyncExternalStore } from "react"
import { useAuth } from "@/lib/auth-context"
import { getUnreadCount } from "@/lib/subscriptions"
import { bindNotificationSoundUnlock, playNotificationSound } from "@/lib/notification-sound"
import { notePushNotifications } from "@/lib/prompt-cadence"

const POLL_MS = 60_000

let unread = 0
let subscribers = 0
let timer: ReturnType<typeof setInterval> | null = null
let inFlight = false
/** A poll has set the baseline since start; only rises after it are new notifications. */
let baselineSet = false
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
    const next = Math.max(0, Number(data.unread) || 0)
    if (baselineSet && next > unread) {
      playNotificationSound()
      notePushNotifications(next - unread)
    }
    baselineSet = true
    emit(next)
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
  baselineSet = false
  bindNotificationSoundUnlock()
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
