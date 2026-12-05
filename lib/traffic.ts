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

import { getOrCreateAnonId } from "@/lib/anon-id"
import { inAppBrowserOf } from "@/lib/in-app-browser"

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

export function flushTraffic(): void {
  if (timer) clearTimeout(timer)
  timer = null
  if (!queue.length || !API) {
    queue = []
    return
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
  if (queue.length) flushTraffic()
}

function enqueue(e: TrafficEvent) {
  queue.push(e)
  if (queue.length >= 5) flushTraffic()
  else if (!timer) timer = setTimeout(flushTraffic, 3000)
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
}

const perfMetrics: Record<string, number> = {}
let perfPath: string | null = null
let perfSent = false

/** Collect one web-vital (Next's useReportWebVitals) for this page load. */
export function recordWebVital(name: string, value: number): void {
  if (typeof window === "undefined") return
  if (!perfPath) perfPath = window.location.pathname
  const key = ({ LCP: "lcp", FCP: "fcp", TTFB: "ttfb", INP: "inp", CLS: "cls" } as Record<string, string>)[name]
  if (key && Number.isFinite(value)) perfMetrics[key] = value
}

/** Send this page load's speed report once (on leaving, or after a while). */
export function sendPerf(): void {
  if (perfSent || !perfPath || !Object.keys(perfMetrics).length) return
  perfSent = true
  const net = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType
  enqueue({ type: "perf", id: lastViewId || randomId(), path: perfPath, net, metrics: { ...perfMetrics } })
}
