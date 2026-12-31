"use client"

/**
 * Listing impressions ("seen"): a listing card counts as seen once at least half of
 * it has been on screen for 1 second without a break. Listings only. Playlists
 * have their own impressions in `lib/playlist-engagement.ts`.
 *
 * One shared IntersectionObserver watches every card, and seen cards are sent in
 * one request per burst of scrolling (max 50), never one request per card. The
 * server dedups to one per viewer per listing per day, so a card that scrolls past
 * again, or a page reload, costs nothing extra. The set here only avoids
 * re-sending inside one page load.
 *
 * The 1-second clock stops while the tab is hidden: a card left on screen in a
 * background tab has not been looked at.
 */

import { recordGuestSeen } from "@/lib/guest-interest"
import { useCallback, useEffect, useRef } from "react"
import { getOrCreateAnonId } from "@/lib/anon-id"
import { viewerGeoHeaders } from "@/lib/geo/viewer-geo"
import type { FeedContentKind } from "@/lib/feed-content-type"
import { trackCard } from "@/lib/traffic"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080"

/** How long a card must stay on screen to count. */
export const SEEN_DWELL_MS = 1000
/** How much of the card must be on screen. */
export const SEEN_THRESHOLD = 0.5

const FLUSH_DELAY_MS = 2000
const MAX_BATCH = 50

type Item = { type: FeedContentKind; id: string }

const keyOf = (item: Item) => `${item.type}:${item.id}`

const pending = new Map<string, Item>()
let flushTimer: ReturnType<typeof setTimeout> | null = null

/**
 * Listings already sent today, kept in localStorage per UTC day (the server's day).
 *
 * The server dedups too, but a guest's first request arrives before their device
 * cookie exists, so it is keyed differently from every request after it. Without
 * this, a card sent in that first batch and sent again after a reload counted twice.
 * Remembering what was sent today means a reload or a new page never re-sends it.
 * Storage blocked: falls back to this page load only, and the server's dedup.
 */
const SENT_PREFIX = "up:seen:"
const SENT_CAP = 600
/** Earlier days are kept this long, so For You can put them after what is new. */
const REMEMBER_DAYS = 3
let sentDay = ""
let sent = new Set<string>()

function utcDay() {
  return new Date().toISOString().slice(0, 10)
}

function sentToday(): Set<string> {
  const day = utcDay()
  if (day === sentDay) return sent
  sentDay = day
  sent = new Set()
  try {
    const raw = localStorage.getItem(SENT_PREFIX + day)
    if (raw) sent = new Set(JSON.parse(raw) as string[])
    const oldest = new Date(Date.now() - REMEMBER_DAYS * 86_400_000).toISOString().slice(0, 10)
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key?.startsWith(SENT_PREFIX) && key.slice(SENT_PREFIX.length) < oldest) localStorage.removeItem(key)
    }
  } catch {
    // Storage blocked or corrupt: this page load only.
  }
  return sent
}

/** Every listing this device has seen in the last few days, as "type:id". */
export function seenLately(): Set<string> {
  const all = new Set(sentToday())
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith(SENT_PREFIX)) continue
      for (const item of JSON.parse(localStorage.getItem(key) ?? "[]") as string[]) all.add(item)
    }
  } catch {
    // Storage blocked or corrupt: only what this page load knows.
  }
  return all
}

function saveSent() {
  try {
    localStorage.setItem(SENT_PREFIX + sentDay, JSON.stringify(Array.from(sent).slice(-SENT_CAP)))
  } catch {
    // Full or blocked: the server still dedups.
  }
}

function headers(): Record<string, string> {
  const out: Record<string, string> = {
    "Content-Type": "application/json",
    "X-View-Source": "client",
    ...viewerGeoHeaders(),
  }
  try {
    const token = localStorage.getItem("accessToken")
    if (token) out.Authorization = `Bearer ${token}`
  } catch {
    // Storage blocked: carry on signed out.
  }
  const anon = getOrCreateAnonId()
  if (anon) out["X-Anon-Id"] = anon
  return out
}

function flush() {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  if (pending.size === 0) return
  const today = sentToday()
  while (pending.size > 0) {
    const batch = Array.from(pending.values()).slice(0, MAX_BATCH)
    batch.forEach((item) => {
      pending.delete(keyOf(item))
      today.add(keyOf(item))
    })
    saveSent()
    // `keepalive` lets the last batch outlive the page on pagehide.
    void fetch(`${API_BASE_URL}/api/metrics/impressions`, {
      method: "POST",
      credentials: "include",
      keepalive: true,
      headers: headers(),
      body: JSON.stringify({ items: batch }),
    }).catch(() => {
      // A metric is never worth surfacing an error for.
    })
  }
}

/** Queue a seen listing. Exported for tests; cards use `useListingImpression`. */
export function queueListingImpression(item: Item) {
  if (!item.id) return
  const key = keyOf(item)
  if (sentToday().has(key) || pending.has(key)) return
  pending.set(key, item)
  if (pending.size >= MAX_BATCH) flush()
  else if (!flushTimer) flushTimer = setTimeout(flush, FLUSH_DELAY_MS)
}

/* ---------- one observer for every card ---------- */

const itemByEl = new WeakMap<Element, Item>()
const timers = new Map<Element, ReturnType<typeof setTimeout>>()
/** Cards currently at least half on screen, so the clock can restart on tab return. */
const visible = new Set<Element>()
let observer: IntersectionObserver | null = null

function startClock(el: Element) {
  if (timers.has(el) || document.visibilityState === "hidden") return
  timers.set(
    el,
    setTimeout(() => {
      timers.delete(el)
      const item = itemByEl.get(el)
      if (!item) return
      queueListingImpression(item)
      // Guests: five listings seen in a day opens the sign-up nudge (lib/guest-interest).
      recordGuestSeen(keyOf(item))
      // Per place, with position (#24): the counter above is once a day anywhere.
      trackCard("impression", item.type, item.id, el)
      observer?.unobserve(el)
      visible.delete(el)
    }, SEEN_DWELL_MS),
  )
}

function stopClock(el: Element) {
  const t = timers.get(el)
  if (t) clearTimeout(t)
  timers.delete(el)
}

function getObserver(): IntersectionObserver | null {
  if (observer) return observer
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return null
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= SEEN_THRESHOLD) {
          visible.add(entry.target)
          startClock(entry.target)
        } else {
          visible.delete(entry.target)
          stopClock(entry.target)
        }
      }
    },
    { threshold: [0, SEEN_THRESHOLD] },
  )

  window.addEventListener("pagehide", flush)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      for (const el of Array.from(timers.keys())) stopClock(el)
      flush()
    } else {
      for (const el of Array.from(visible)) startClock(el)
    }
  })
  return observer
}

function watch(el: Element, item: Item) {
  // Watched even when already counted today: the per-place report (#24) still
  // wants it, and queueListingImpression skips the counter's repeat.
  const io = getObserver()
  if (!io) return
  itemByEl.set(el, item)
  io.observe(el)
}

function unwatch(el: Element) {
  stopClock(el)
  visible.delete(el)
  observer?.unobserve(el)
}

/**
 * Callback ref for a listing card: attach it to the card's root element.
 * Safe on cards that swap their root element (the promoted look), since the ref
 * moves with whichever element is mounted.
 */
export function useListingImpression(type: FeedContentKind, id: string | undefined) {
  const current = useRef<Element | null>(null)

  const ref = useCallback(
    (el: Element | null) => {
      if (current.current) unwatch(current.current)
      current.current = el
      if (el && id) watch(el, { type, id })
    },
    [type, id],
  )

  useEffect(() => () => {
    if (current.current) unwatch(current.current)
  }, [])

  return ref
}
