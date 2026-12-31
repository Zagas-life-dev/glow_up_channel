/**
 * Page-view and page-speed beacon (tracking list #18–22).
 *
 * One event per page view, carrying the session, the source the session came
 * from and the page before it, plus one speed report per page load. Sent to our
 * own backend (services/trafficService.js) in small batches; first-party only,
 * no IP stored, no fingerprinting.
 *
 * A session ends after 30 minutes with no page view, or when someone arrives
 * from a new campaign or source (the usual web analytics rule).
 */

import { capture } from "@/lib/analytics/posthog"
import { MIRRORED, eventName, safeProps, type AppEvent } from "@/lib/analytics/events"
import { getOrCreateAnonId } from "@/lib/anon-id"
import { REF_COOKIE, readCookie } from "@/lib/attribution-cookies"
import { statsAllowed } from "@/lib/consent"
import { inAppBrowserOf } from "@/lib/in-app-browser"
import { tapRespondedSince } from "@/lib/tap-response"

const API = process.env.NEXT_PUBLIC_BACKEND_URL
const SESSION_KEY = "up_traffic"
const PREV_KEY = "up_traffic_prev"
export const SESSION_IDLE_MS = 30 * 60 * 1000

export type Medium = "direct" | "search" | "social" | "referral" | "share" | "push" | "email" | "campaign"
export type TrafficSource = { source: string; medium: Medium }

const SEARCH: [RegExp, string][] = [
  [/(^|\.)google\./, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)yahoo\./, "yahoo"],
  [/(^|\.)yandex\./, "yandex"],
  [/(^|\.)baidu\.com$/, "baidu"],
  [/(^|\.)ecosia\.org$/, "ecosia"],
]
const SOCIAL: [RegExp, string][] = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/^(t\.co|(.*\.)?twitter\.com|(.*\.)?x\.com)$/, "x"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
  [/^(t\.me|(.*\.)?telegram\.org)$/, "telegram"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)snapchat\.com$/, "snapchat"],
  [/(^|\.)pinterest\./, "pinterest"],
  [/(^|\.)threads\.net$/, "threads"],
]
const EMAIL_APPS: Record<string, string> = { "com.google.android.gm": "gmail", "com.microsoft.office.outlook": "outlook" }

/** The app a phone's own in-app or chat browser belongs to, from the User-Agent. */
function appFromUa(ua: string): string | null {
  const app = inAppBrowserOf(ua)
  if (app) return app
  if (/WhatsApp/i.test(ua)) return "whatsapp"
  if (/Telegram/i.test(ua)) return "telegram"
  return null
}

function fromReferrer(referrer: string, siteHost: string): TrafficSource | "internal" | null {
  if (!referrer) return null
  if (referrer.startsWith("android-app://")) {
    const pkg = referrer.slice("android-app://".length).split("/")[0]
    if (EMAIL_APPS[pkg]) return { source: EMAIL_APPS[pkg], medium: "email" }
    if (pkg === "com.google.android.googlequicksearchbox") return { source: "google", medium: "search" }
    const social = SOCIAL.find(([, name]) => pkg.includes(name))
    if (social) return { source: social[1], medium: "social" }
    return { source: pkg.split(".").slice(-1)[0] || "app", medium: "referral" }
  }
  let host: string
  try {
    host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "")
  } catch {
    return null
  }
  if (host === siteHost.replace(/^www\./, "")) return "internal"
  const search = SEARCH.find(([re]) => re.test(host))
  if (search) return { source: search[1], medium: "search" }
  const social = SOCIAL.find(([re]) => re.test(host))
  if (social) return { source: social[1], medium: "social" }
  if (/(^|\.)(mail\.google\.com|outlook\.(live|office)\.com|mail\.yahoo\.com)$/.test(host)) return { source: host.split(".")[0], medium: "email" }
  return { source: host.slice(0, 40), medium: "referral" }
}

/**
 * Where a page load came from, or null when it says nothing new (a direct
 * visit, or a reload or link from inside UP). Checked in order: campaign tags,
 * UP's own `?src=` markers (share links, pushes, emails), the referrer, then the
 * app whose browser this is.
 */
export function landingSource(href: string, referrer: string, ua: string): TrafficSource | null {
  const url = new URL(href)
  const p = url.searchParams
  const utm = p.get("utm_source")?.trim().toLowerCase()
  if (utm) {
    const m = (p.get("utm_medium") || "").toLowerCase()
    const medium: Medium = m === "email" ? "email" : m === "social" || m === "social-media" ? "social" : m === "push" ? "push" : "campaign"
    return { source: utm.slice(0, 40), medium }
  }
  const ref = fromReferrer(referrer, url.hostname.toLowerCase())
  const app = appFromUa(ua)
  const src = p.get("src")
  if (src === "share") {
    const via = app ?? (ref && ref !== "internal" ? ref.source : null)
    return { source: via ?? "link", medium: "share" }
  }
  if (src === "push" || src === "digest_push" || src === "weekly") return { source: src === "push" ? "push" : src, medium: "push" }
  if (src === "digest") return { source: "digest", medium: "email" }
  if (ref === "internal") return null
  if (ref) return ref
  if (app) return { source: app, medium: "social" }
  return null
}

type SessionState = { sid: string; seq: number; last: number; source: string; medium: Medium }

const randomId = (n = 16) => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
  const bytes = new Uint8Array(n)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => chars[b % chars.length]).join("")
}

function readState(): SessionState | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null")
    return s && typeof s.sid === "string" ? s : null
  } catch {
    return null
  }
}

/** Advance the session for one page view; a new one after 30 idle minutes or a new source. */
export function nextSession(now: number, landing: TrafficSource | null): SessionState {
  let s = readState()
  const expired = !s || now - s.last > SESSION_IDLE_MS
  const newSource = Boolean(landing && s && (landing.source !== s.source || landing.medium !== s.medium))
  if (!s || expired || newSource) {
    s = { sid: randomId(), seq: 0, last: now, source: landing?.source ?? "direct", medium: landing?.medium ?? "direct" }
  }
  s.seq += 1
  s.last = now
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s))
  } catch {
    // storage blocked: every view starts a session, which undercounts depth but nothing else
  }
  return s
}

type TrafficEvent = Record<string, unknown>
let queue: TrafficEvent[] = []
let timer: ReturnType<typeof setTimeout> | null = null

/**
 * Send what is queued. `leaving`: the page is going away, so use sendBeacon
 * with a plain-text body. A JSON fetch to the API's host needs a CORS preflight,
 * which browsers do not run for a page that is unloading, and the request is
 * dropped. A beacon carries no token, which is fine: what is sent on leaving
 * (scroll depth, active time, speed) updates rows already tied to the account.
 */
export function flushTraffic(leaving = false): void {
  if (timer) clearTimeout(timer)
  timer = null
  if (!queue.length || !API) {
    queue = []
    return
  }
  if (leaving && typeof navigator !== "undefined" && navigator.sendBeacon) {
    while (queue.length) {
      const body = JSON.stringify({ events: queue.splice(0, 20) })
      if (!navigator.sendBeacon(`${API}/api/metrics/traffic`, new Blob([body], { type: "text/plain" }))) break
    }
    if (!queue.length) return
  }
  const events = queue.splice(0, 20)
  let token: string | null = null
  try {
    token = localStorage.getItem("accessToken")
  } catch {
    // ignore
  }
  fetch(`${API}/api/metrics/traffic`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ events }),
  }).catch(() => undefined)
  if (queue.length) flushTraffic(leaving)
}

/** The session in progress, without starting one (events between page views). */
function currentSid(): string | null {
  const s = readState()
  return s && Date.now() - s.last <= SESSION_IDLE_MS ? s.sid : null
}

/** Visitor id, session id and share code: the same on every event (#46). */
function context(): { up_vid: string; sid: string | null; share: string | null } {
  return { up_vid: getOrCreateAnonId(), sid: currentSid(), share: readCookie(REF_COOKIE) }
}

/** Send one named event to PostHog when it is on the mirrored list (and the visitor agreed). */
function mirror(name: string | null, props: Record<string, unknown>, ctx: ReturnType<typeof context>) {
  if (name && MIRRORED.has(name)) capture(name, { ...props, ...ctx })
}

function enqueue(e: TrafficEvent) {
  // Turned off in cookie settings: nothing is recorded, here or in PostHog.
  if (!statsAllowed()) return
  const ctx = context()
  if (e.sid === undefined && ctx.sid) e.sid = ctx.sid
  if (e.share === undefined && ctx.share) e.share = ctx.share
  // Taps are counted, not tied to a visitor (they stay anonymous on our servers).
  if (e.vid === undefined && e.type !== "tap") e.vid = ctx.up_vid
  mirror(eventName(e), safeProps(e), ctx)
  queue.push(e)
  if (queue.length >= 5) flushTraffic()
  else if (!timer) timer = setTimeout(flushTraffic, 3000)
}

/**
 * Landed from a UP email: its links carry ?en=<send id>. Report the click once,
 * then take the id off the address so a copied link does not count for someone else.
 */
export function reportEmailClick(): void {
  const url = new URL(window.location.href)
  const n = url.searchParams.get("en")
  if (!n) return
  url.searchParams.delete("en")
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash)
  if (!API || !/^[a-f0-9]{24}$/i.test(n) || !statsAllowed()) return
  fetch(`${API}/api/email/clicked`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ n }),
  }).catch(() => undefined)
}

let firstView = true
let lastViewId = ""
let lastTracked: { path: string; at: number } | null = null

/** Record one page view. The first call on a page load also reads where the visitor came from. */
export function trackPageView(path: string): void {
  if (typeof window === "undefined") return
  const now = Date.now()
  // The same page reported again straight away is one view: React runs effects
  // twice in development, and a layout remount re-reports the current page.
  if (lastTracked && lastTracked.path === path && now - lastTracked.at < 2000) return
  lastTracked = { path, at: now }
  const landing = firstView ? landingSource(window.location.href, document.referrer, navigator.userAgent) : null
  const pageLoad = firstView
  firstView = false
  const s = nextSession(now, landing)
  let prev: string | null = null
  try {
    prev = sessionStorage.getItem(PREV_KEY)
    sessionStorage.setItem(PREV_KEY, path)
  } catch {
    // ignore
  }
  if (prev === path) prev = null
  lastViewId = randomId()
  startPage(lastViewId, path, now)
  enqueue({
    type: "view",
    id: lastViewId,
    sid: s.sid,
    vid: getOrCreateAnonId(),
    path,
    prev,
    seq: s.seq,
    source: s.source,
    medium: s.medium,
    tzo: new Date().getTimezoneOffset(),
  })
  // UP loaded again after a link out (#28): Back in the same tab, or a new visit.
  if (pageLoad) noteReturn("revisit", now)
}

const perfMetrics: Record<string, number> = {}
let perfPath: string | null = null
let perfSent = false
let lcpElement: string | null = null

/** "tag|area|label" for the element that was the largest paint, e.g. "h1|main|Get access. Get UP.". */
export function describeLcp(el: Element | null | undefined): string | null {
  if (!el || !el.tagName) return null
  return `${el.tagName.toLowerCase()}|${tapArea(el)}|${tapLabel(el)}`.slice(0, 80)
}

/**
 * The page's own largest paint, leaving out pop-ups.
 *
 * A pop-up that opens by itself a few seconds in (the advent calendar, a gift)
 * is usually bigger than anything on the page, so the browser reports it as the
 * page's main content: /tracker's "Main content" was the calendar's title at
 * 5.8 s while the page itself had drawn at 4.4 s. Each candidate is checked as
 * it arrives, while it is still attached, and the last one outside a dialog is
 * kept for the speed report.
 */
let pageLcp: { value: number; el: string | null } | null = null
let lastLcpInDialog = false

const DIALOG = '[role="dialog"],[role="alertdialog"],dialog'

export function observePageLcp(): void {
  if (typeof PerformanceObserver === "undefined") return
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { element?: Element | null })[]) {
        lastLcpInDialog = !!entry.element?.closest?.(DIALOG)
        if (!lastLcpInDialog) pageLcp = { value: entry.startTime, el: describeLcp(entry.element) }
      }
    }).observe({ type: "largest-contentful-paint", buffered: true })
  } catch {
    // No LCP support (Safari before 17): web-vitals reports none either.
  }
}

/** Collect one web-vital (Next's useReportWebVitals) for this page load. */
export function recordWebVital(name: string, value: number, entries?: PerformanceEntry[]): void {
  if (typeof window === "undefined") return
  if (!perfPath) perfPath = window.location.pathname
  const key = ({ LCP: "lcp", FCP: "fcp", TTFB: "ttfb", INP: "inp", CLS: "cls" } as Record<string, string>)[name]
  if (name === "LCP" && lastLcpInDialog && pageLcp) {
    perfMetrics.lcp = pageLcp.value
    lcpElement = pageLcp.el ?? lcpElement
    return
  }
  if (key && Number.isFinite(value)) perfMetrics[key] = value
  if (name === "LCP" && entries?.length) {
    const last = entries[entries.length - 1] as PerformanceEntry & { element?: Element | null }
    lcpElement = describeLcp(last.element) ?? lcpElement
  }
}

/** Send this page load's speed report once (on leaving, or after a while). */
export function sendPerf(): void {
  if (perfSent || !perfPath || !Object.keys(perfMetrics).length) return
  perfSent = true
  const net = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType
  enqueue({ type: "perf", id: lastViewId || randomId(), path: perfPath, net, metrics: { ...perfMetrics }, ...(lcpElement ? { lcpEl: lcpElement } : {}) })
}

/* ---------- discovery (tracking list #23–27) ---------- */

const DETAIL_RE = /^\/(opportunities|jobs|events|resources)\/([a-f0-9]{24})(?:\/|$)/i
const DETAIL_TYPES: Record<string, string> = { opportunities: "opportunity", jobs: "job", events: "event", resources: "resource" }
/** No input for this long and the visitor is not counted as reading. */
const IDLE_MS = 30 * 1000

type PageState = {
  id: string
  path: string
  maxDepth: number
  cards: number
  activeMs: number
  activeSince: number | null
  lastInput: number
}
let page: PageState | null = null
const reportedCards = new Set<string>()

const scrollDepthNow = () => {
  const doc = document.documentElement
  const total = Math.max(doc.scrollHeight, document.body?.scrollHeight ?? 0)
  if (!total) return 0
  return Math.min(100, Math.round(((window.scrollY + window.innerHeight) / total) * 100))
}

function pauseClock(now: number) {
  if (page?.activeSince != null) {
    page.activeMs += Math.max(0, Math.min(now, page.lastInput + IDLE_MS) - page.activeSince)
    page.activeSince = null
  }
}

/** Visible and touched in the last 30 s: the clock runs. */
export function noteActivity(now = Date.now()): void {
  if (!page) return
  if (page.activeSince != null && now - page.lastInput > IDLE_MS) pauseClock(page.lastInput + IDLE_MS)
  page.lastInput = now
  if (page.activeSince == null && document.visibilityState !== "hidden") page.activeSince = now
  const d = scrollDepthNow()
  if (d > page.maxDepth) page.maxDepth = d
}

/** Report the current page's scroll depth and active time (on leaving it, or hiding the tab). */
export function reportPage(now = Date.now()): void {
  if (!page) return
  pauseClock(now)
  const vid = getOrCreateAnonId()
  const m = DETAIL_RE.exec(page.path)
  enqueue({ type: "scroll", id: page.id, vid, path: page.path, depth: page.maxDepth, items: page.cards })
  enqueue({
    type: "dwell",
    id: page.id,
    vid,
    path: page.path,
    ms: Math.round(page.activeMs),
    ...(m ? { contentType: DETAIL_TYPES[m[1].toLowerCase()], contentId: m[2].toLowerCase() } : {}),
  })
}

/** Called by trackPageView: close the previous page and start this one. */
function startPage(id: string, path: string, now: number) {
  if (page) reportPage(now)
  page = { id, path, maxDepth: 0, cards: 0, activeMs: 0, activeSince: document.visibilityState === "hidden" ? null : now, lastInput: now }
  requestAnimationFrame?.(() => {
    if (page?.id === id) page.maxDepth = Math.max(page.maxDepth, scrollDepthNow())
  })
}

/** The page tab came back into view. */
export function resumePage(now = Date.now()): void {
  if (page && page.activeSince == null) {
    page.activeSince = now
    page.lastInput = now
  }
}

/* Cards. Places are named by the page (data-card-surface), else by the route. */
export type CardSurface = "feed" | "search" | "listing" | "playlist" | "story" | "profile" | "related" | "other"

export function cardSurfaceFor(el: Element | null, path = typeof window === "undefined" ? "/" : window.location.pathname): CardSurface {
  const named = (el?.closest("[data-card-surface]") as HTMLElement | null)?.dataset.cardSurface
  if (named) return named as CardSurface
  if (path === "/" || path === "/home") return "feed"
  if (path.startsWith("/search")) return "search"
  if (/^\/(opportunities|jobs|events|resources)\/?$/.test(path)) return "listing"
  if (path.startsWith("/playlists")) return "playlist"
  if (path.startsWith("/profile")) return "profile"
  if (DETAIL_RE.test(path)) return "related"
  return "other"
}

function cardPosition(el: Element | null): number | undefined {
  if (!el) return undefined
  const all = Array.from(document.querySelectorAll("[data-feed-card]"))
  const i = all.indexOf(el.closest("[data-feed-card]") ?? el)
  return i >= 0 ? i + 1 : undefined
}

/**
 * A listing card seen (half on screen for 1 s, lib/listing-impressions) or
 * opened, on this page. Once per card, place and action per page load; the
 * server keeps one per person per day.
 */
export function trackCard(action: "impression" | "click", contentType: string, contentId: string, el: Element | null): void {
  if (typeof window === "undefined" || !contentId) return
  const surface = cardSurfaceFor(el)
  const key = `${action}:${surface}:${contentType}:${contentId}`
  if (action === "impression") {
    if (reportedCards.has(key)) return
    reportedCards.add(key)
    if (page) page.cards += 1
  }
  const searchId = (el?.closest("[data-search-id]") as HTMLElement | null)?.dataset.searchId
  enqueue({
    type: "card",
    action,
    contentType,
    contentId,
    surface,
    pos: cardPosition(el),
    vid: getOrCreateAnonId(),
    path: window.location.pathname,
    ...(searchId ? { searchId } : {}),
  })
  if (action === "click") flushTraffic()
}

/* Search. */
export type SearchReport = { q: string; tab: string; filters: string[]; results: number; more: boolean }

/** Log one settled search; returns its id, so the results' clicks can point back to it. */
export function trackSearch(s: SearchReport): string {
  const id = randomId()
  enqueue({ type: "search", id, vid: getOrCreateAnonId(), path: "/search", ...s })
  return id
}

/* Links out to other sites (#28, #30), and coming back from them. */
export type OutboundVia = "apply" | "card" | "story" | "link"
type PendingOut = { id: string; at: number; hidden?: boolean; via?: OutboundVia; contentType?: string; contentId?: string }

/** Sent on window when someone comes back from an apply link (#45 asks them how it went). */
export const APPLY_RETURN_EVENT = "up:apply-return"
export type ApplyReturn = { via: OutboundVia; contentType?: string; contentId?: string; awayMs: number }

const OUT_KEY = "up_out"
/** Back this soon is a mis-tap, not a trip to the other site. */
const MIN_AWAY_MS = 3000
const RETURN_WINDOW_MS = 24 * 60 * 60 * 1000

/** The other site's host (`www.` dropped), or null for our own pages and non-web links. */
export function outboundHost(href: string, origin = typeof window === "undefined" ? "" : window.location.origin): string | null {
  try {
    const u = new URL(href, origin || undefined)
    if (u.protocol !== "http:" && u.protocol !== "https:") return null
    if (origin && u.origin === new URL(origin).origin) return null
    return u.hostname.toLowerCase().replace(/^www\./, "")
  } catch {
    return null
  }
}

function readOut(): PendingOut | null {
  try {
    const raw = localStorage.getItem(OUT_KEY)
    return raw ? (JSON.parse(raw) as PendingOut) : null
  } catch {
    return null
  }
}

function writeOut(v: PendingOut | null) {
  try {
    if (v) localStorage.setItem(OUT_KEY, JSON.stringify(v))
    else localStorage.removeItem(OUT_KEY)
  } catch {
    // storage blocked: returns go uncounted
  }
}

/**
 * Someone followed a link off UP. Only the host is sent, never the address
 * (application links can carry personal tokens). `leaving`: the link replaces
 * this page, so the event goes by beacon before the browser moves on.
 */
export function trackOutbound(
  href: string,
  via: OutboundVia,
  content?: { contentType: string; contentId: string } | null,
  leaving = false,
): void {
  if (typeof window === "undefined") return
  const host = outboundHost(href)
  if (!host) return
  const id = randomId()
  enqueue({ type: "outbound", id, vid: getOrCreateAnonId(), path: window.location.pathname, host, via, ...(content || {}) })
  writeOut({ id, at: Date.now(), via, ...(content || {}) })
  flushTraffic(leaving)
}

/** The tab is going out of view: if a link out is pending, the visitor really went. */
export function noteHidden(): void {
  const p = readOut()
  if (p && !p.hidden) writeOut({ ...p, hidden: true })
}

/**
 * Back on UP after a link out: `tab` when this tab comes back into view,
 * `revisit` when UP is loaded again (same tab via Back, or a new visit).
 * Counted once, within a day of leaving.
 */
export function noteReturn(how: "tab" | "revisit", now = Date.now()): boolean {
  const p = readOut()
  if (!p) return false
  const away = now - p.at
  if (away > RETURN_WINDOW_MS) {
    writeOut(null)
    return false
  }
  if (away < MIN_AWAY_MS || (how === "tab" && !p.hidden)) return false
  writeOut(null)
  enqueue({ type: "return", id: p.id, vid: getOrCreateAnonId(), path: window.location.pathname, awayMs: away, how })
  flushTraffic()
  if (p.via === "apply" || (p.via === "story" && p.contentId)) {
    const detail: ApplyReturn = { via: p.via, contentType: p.contentType, contentId: p.contentId, awayMs: away }
    // Also kept for a moment, in case nothing is listening yet on a fresh page load.
    try {
      sessionStorage.setItem(APPLY_RETURN_EVENT, JSON.stringify({ ...detail, at: Date.now() }))
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent(APPLY_RETURN_EVENT, { detail }))
  }
  return true
}

/** Document-wide click listener (capture): every link off the site, marked by what it was. */
export function handleOutboundClick(e: MouseEvent): void {
  const target = e.target as Element | null
  const a = target?.closest?.("a[href]") as HTMLAnchorElement | null
  if (!a || (e.type === "auxclick" && e.button !== 1)) return
  const marked = (a.closest("[data-outbound]") as HTMLElement | null)?.dataset.outbound as OutboundVia | undefined
  const via: OutboundVia = marked ?? (a.closest("[data-story]") ? "story" : a.closest("[data-feed-card]") ? "card" : "link")
  const holder = a.closest("[data-outbound-id]") as HTMLElement | null
  const content = holder?.dataset.outboundType && holder.dataset.outboundId
    ? { contentType: holder.dataset.outboundType, contentId: holder.dataset.outboundId }
    : null
  const newTab = a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1
  trackOutbound(a.href, via, content, !newTab)
}

/* Taps (#32), dead clicks (#33), rage clicks (#34). */
export type TapRole = "link" | "button" | "tab" | "input" | "menu" | "image" | "text" | "other"

const INTERACTIVE =
  'a[href],button,[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="switch"],[role="checkbox"],[role="option"],input,select,textarea,label,summary,[data-track]'
/** A tap with no visible change or navigation within this long did nothing. */
const DEAD_WAIT_MS = 1500
const RAGE_TAPS = 3
const RAGE_WINDOW_MS = 1000
const RAGE_RADIUS_PX = 30
/** Changes that mean "something happened"; style is left out so animations do not count. */
const EFFECT_ATTRIBUTES = ["class", "aria-expanded", "aria-pressed", "aria-selected", "aria-checked", "data-state", "open", "hidden", "disabled", "value"]

let recentTaps: { x: number; y: number; at: number }[] = []
let rageUntil = 0

export function tapRole(el: Element): TapRole {
  const role = el.getAttribute("role")
  const tag = el.tagName.toLowerCase()
  if (tag === "a" || role === "link") return "link"
  if (role === "tab") return "tab"
  if (role === "menuitem" || role === "option") return "menu"
  if (tag === "input" || tag === "select" || tag === "textarea" || role === "switch" || role === "checkbox") return "input"
  if (tag === "button" || role === "button" || tag === "summary" || tag === "label") return "button"
  if (tag === "img" || tag === "svg" || tag === "picture" || el.closest("svg")) return "image"
  if (tag === "p" || tag === "span" || /^h[1-6]$/.test(tag)) return "text"
  return "other"
}

/** Where on the page: a named area (data-track-area), else the landmark around it. */
export function tapArea(el: Element): string {
  const named = (el.closest("[data-track-area]") as HTMLElement | null)?.dataset.trackArea
  if (named) return named
  if (el.closest('[role="dialog"],dialog')) return "dialog"
  if (el.closest("[data-feed-card]")) return "card"
  if (el.closest("nav")) return "nav"
  if (el.closest("header")) return "header"
  if (el.closest("footer")) return "footer"
  if (el.closest("aside")) return "sidebar"
  if (el.closest("main")) return "main"
  return "other"
}

/**
 * What the thing says, for the report. Never what someone typed (inputs give
 * their name or placeholder), nothing inside [data-private], and the server
 * strips numbers and email addresses as well.
 */
export function tapLabel(el: Element): string {
  if (el.closest("[data-private]")) return `(${tapRole(el)})`
  const h = el as HTMLElement
  if (h.dataset?.track) return h.dataset.track.slice(0, 48)
  // Links to people carry their names: keep only that it was a profile.
  if (el.closest('a[href*="/profile/"],a[href*="/creators/"],a[href*="/u/"]')) return "(profile link)"
  const named = el.getAttribute("aria-label") || el.getAttribute("title")
  if (named) return named.slice(0, 48)
  const tag = el.tagName.toLowerCase()
  if (tag === "img") return (el.getAttribute("alt") || "(image)").slice(0, 48)
  if (tag === "input" || tag === "select" || tag === "textarea") {
    return (el.getAttribute("name") || el.getAttribute("placeholder") || el.getAttribute("type") || tag).slice(0, 48)
  }
  const text = (h.innerText ?? el.textContent ?? "").trim().split("\n")[0].replace(/\s+/g, " ")
  if (text) return text.slice(0, 48)
  const img = el.querySelector("img[alt]")
  return img ? (img.getAttribute("alt") || "").slice(0, 48) : `(${tapRole(el)})`
}

function sendTap(kind: "tap" | "dead" | "rage", el: Element) {
  enqueue({ type: "tap", kind, role: tapRole(el), area: tapArea(el), label: tapLabel(el), path: window.location.pathname })
}

/** Something a person would expect to respond: a button, a picture, anything with a pointer cursor. Links are left out (they navigate). */
function expectsEffect(el: Element, hit: Element | null): boolean {
  // The tab or section already open has nothing left to show (settings marks it aria-current).
  if (hit) {
    return !hit.matches(
      'a[href],input,select,textarea,label,summary,[role="link"],[role="tab"][aria-selected="true"],[aria-current]:not([aria-current="false"])',
    )
  }
  // A picture only promises something when it looks tappable: a decorative photo
  // tapped by a curious thumb is not a broken control ("(image)" flooded the alerts).
  try {
    return getComputedStyle(el).cursor === "pointer"
  } catch {
    return false
  }
}

/** Calls `onNothing` when the tap changed nothing on the page and went nowhere. */
function watchForEffect(onNothing: () => void) {
  const startedAt = Date.now()
  const href = window.location.href
  // Moving focus (say, to a text box) is a response even though the DOM stays put.
  const focused = document.activeElement
  let changed = false
  const mo = new MutationObserver(() => {
    changed = true
  })
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: EFFECT_ATTRIBUTES })
  // A native window (file picker, share sheet, camera) takes focus or hides the page
  // without touching the DOM: that is a response too ("Change photo" was flagged for this).
  // iOS shows the file sheet inside the page without a blur, so a click reaching a
  // file input (the hidden one a "Change photo" button clicks) counts on its own.
  const left = () => {
    changed = true
  }
  const fileClick = (ev: Event) => {
    if ((ev.target as Element | null)?.matches?.('input[type="file"]')) changed = true
  }
  window.addEventListener("blur", left)
  document.addEventListener("visibilitychange", left)
  document.addEventListener("click", fileClick, true)
  setTimeout(() => {
    mo.disconnect()
    window.removeEventListener("blur", left)
    document.removeEventListener("visibilitychange", left)
    document.removeEventListener("click", fileClick, true)
    // A control can also vouch for itself (a share sheet: lib/tap-response).
    if (tapRespondedSince(startedAt)) changed = true
    if (!changed && window.location.href === href && document.activeElement === focused) onNothing()
  }, DEAD_WAIT_MS)
}

/** Document-wide click listener (capture): taps on controls, dead clicks, rage clicks. */
export function handleTap(e: MouseEvent, now = Date.now()): void {
  if (e.button !== 0) return
  const target = e.target as Element | null
  if (!target?.closest) return
  const hit = target.closest(INTERACTIVE)
  const el = hit ?? target
  if (hit) sendTap("tap", hit)

  recentTaps = recentTaps.filter((t) => now - t.at <= RAGE_WINDOW_MS && Math.hypot(t.x - e.clientX, t.y - e.clientY) <= RAGE_RADIUS_PX)
  recentTaps.push({ x: e.clientX, y: e.clientY, at: now })
  if (recentTaps.length >= RAGE_TAPS && now > rageUntil) {
    sendTap("rage", el)
    rageUntil = now + RAGE_WINDOW_MS // one per burst
    recentTaps = []
  }

  if (expectsEffect(el, hit)) watchForEffect(() => sendTap("dead", el))
}

/* For You reels: how a listing is opened (lib/reel-taps.ts, hooks/use-reel-open.ts). */
export type ReelAction = "view" | "open" | "double" | "swipe_back"
export type ReelInfo = {
  /** What was tapped; `swipe` is a finger, mouse or trackpad pulling the reel to the left. */
  zone?: "picture" | "title" | "text" | "button" | "swipe" | "key"
  /** The square of the reel that was tapped (lib/reel-taps REEL_GRID). */
  row?: number
  col?: number
}

/** The feed shown, a listing opened from it, a double tap, or a swipe that was let go. */
export function trackReel(action: ReelAction, info: ReelInfo = {}): void {
  if (typeof window === "undefined") return
  enqueue({ type: "reel", action, path: "/", ...info })
}

/* Sign-up and sign-in steps (#37, #38). */
export type AuthStep = "start" | "email" | "code_sent" | "code_failed" | "code_entered" | "code_wrong" | "google_failed" | "password_failed" | "one_tap_offered" | "nudge_shown" | "nudge_dismissed" | "account"
export type AuthInfo = {
  mode?: "signup" | "signin" | "one_tap"
  method?: "code" | "google" | "one_tap" | "password"
  newUser?: boolean
  google?: boolean
  reason?: string
  /** The visitor id from before signing in: signing in replaces it (clearAnonId). */
  vid?: string
}

/** This browser's visitor id now; read it before signing in to keep the funnel on one visitor. */
export function visitorId(): string {
  return getOrCreateAnonId()
}

/** A short code for why a step failed, never the message or the email. */
export function authReason(err: unknown): string {
  const e = err as { status?: number; statusCode?: number; response?: { status?: number }; name?: string } | null
  const status = e?.status ?? e?.statusCode ?? e?.response?.status
  if (typeof status === "number") return `http_${status}`
  if (e?.name === "TypeError") return "network"
  return "error"
}

/** One step of signing up or in. The email itself is never sent. */
export function trackAuth(step: AuthStep, info: AuthInfo = {}): void {
  if (typeof window === "undefined") return
  const { vid, ...rest } = info
  enqueue({ type: "auth", id: randomId(), vid: vid || getOrCreateAnonId(), path: window.location.pathname, step, ...rest })
  // Signed in: send now, so the row carries the new account.
  if (step === "account" || step === "code_sent") flushTraffic()
}

/* Paying for a Work with us order (#43). */
export type PayStep = "price_view" | "pay_click" | "paid" | "unpaid" | "resume_offered"
export type PayInfo = {
  amountNg?: number
  track?: string
  /** Paystack's channel: card, bank_transfer, ussd, ... */
  method?: string
  /** Paystack's status for a payment that did not go through: abandoned, failed, ... */
  state?: string
  /** The order reference (not personal). */
  ref?: string
}

/** One step towards paying. No contact details are sent. */
export function trackPay(step: PayStep, info: PayInfo = {}): void {
  if (typeof window === "undefined") return
  enqueue({ type: "pay", id: randomId(), vid: getOrCreateAnonId(), path: window.location.pathname, step, ...info })
  // Pressing pay leaves for Paystack straight away; the outcome is worth sending now.
  if (step === "pay_click") flushTraffic(true)
  else if (step === "paid" || step === "unpaid") flushTraffic()
}

/** A return from an apply link noted in the last minute and not yet picked up (then forgotten). */
export function takeApplyReturn(now = Date.now()): ApplyReturn | null {
  try {
    const raw = sessionStorage.getItem(APPLY_RETURN_EVENT)
    sessionStorage.removeItem(APPLY_RETURN_EVENT)
    if (!raw) return null
    const v = JSON.parse(raw) as ApplyReturn & { at: number }
    return now - v.at < 60_000 ? v : null
  } catch {
    return null
  }
}

/* One-question surveys after an apply (#45). */
export type SurveyId = "apply_ease" | "apply_blocker" | "guest_applied"
export type SurveyStep = "shown" | "answered" | "dismissed"

/** A survey shown, answered or closed. Only the chosen option is sent, never typed text. */
export function trackSurvey(
  survey: SurveyId,
  step: SurveyStep,
  info: { answer?: string; contentType?: string; contentId?: string } = {},
): void {
  if (typeof window === "undefined") return
  enqueue({ type: "survey", id: randomId(), vid: getOrCreateAnonId(), path: window.location.pathname, survey, step, ...info })
  if (step !== "shown") flushTraffic()
}

/**
 * An event from elsewhere in the app that is stored by its own feature (saves,
 * likes, the application tracker): sent to PostHog with the same context, so
 * funnels can join them to the beacon's events.
 */
export function track(name: AppEvent, props: Record<string, unknown> = {}): void {
  if (typeof window === "undefined" || !statsAllowed()) return
  mirror(name, safeProps(props), context())
}
