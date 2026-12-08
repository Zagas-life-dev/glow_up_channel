"use client"

/**
 * "Open in your browser" bar for Instagram, Facebook, TikTok and other in-app
 * browsers (tracking list #16; lib/in-app-browser explains why). The link it
 * opens carries this visitor's id and share code, so the real browser picks up
 * where this one left off. Dismissed for the rest of the session with ✕.
 */

import { useEffect, useState } from "react"
import { RiCloseLine, RiExternalLinkLine } from "react-icons/ri"

import { getOrCreateAnonId } from "@/lib/anon-id"
import { REF_COOKIE, readCookie } from "@/lib/attribution-cookies"
import { IN_APP_NAMES, androidIntentUrl, carryUrl, inAppBrowserOf, isAndroid, type InAppBrowser } from "@/lib/in-app-browser"

const DISMISS_KEY = "up_inapp_bar_dismissed"

export function OpenInBrowserBar() {
  const [app, setApp] = useState<InAppBrowser | null>(null)
  const [android, setAndroid] = useState(false)
  const [copied, setCopied] = useState(false)
  /** The Open tap was blocked by the app: fall back to copying the link. */
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    const ua = navigator.userAgent
    const found = inAppBrowserOf(ua)
    let dismissed = false
    try {
      dismissed = sessionStorage.getItem(DISMISS_KEY) === "1"
    } catch {
      // storage blocked: show it
    }
    if (!found || dismissed) return
    /* eslint-disable react-hooks/set-state-in-effect */
    setApp(found)
    setAndroid(isAndroid(ua))
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  if (!app) return null

  const link = () => carryUrl(window.location.href, { visitorId: getOrCreateAnonId(), shareCode: readCookie(REF_COOKIE) })

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1")
    } catch {
      // ignore
    }
    setApp(null)
  }

  const open = () => {
    window.location.href = androidIntentUrl(link())
    // Instagram, TikTok and others often block the jump to Chrome. If this page
    // is still on screen a moment later, nothing happened: offer the copy way.
    setTimeout(() => {
      if (document.visibilityState === "visible") setBlocked(true)
    }, 1200)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link())
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt(`Copy this link and open it in ${android ? "Chrome" : "Safari"}`, link())
    }
  }

  const showOpen = android && !blocked

  return (
    <div
      role="region"
      aria-label="Open in your browser"
      className="fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-up-md border border-border bg-background/95 p-3 shadow-lg backdrop-blur pt-safe"
    >
      <RiExternalLinkLine className="h-5 w-5 shrink-0 text-up-orange-ink" aria-hidden />
      <p className="min-w-0 flex-1 text-[13px] leading-snug text-foreground">
        {showOpen ? (
          <>You&apos;re in {IN_APP_NAMES[app]}&apos;s browser. Open UP in Chrome to stay signed in and use Google sign-in.</>
        ) : android ? (
          <>
            {IN_APP_NAMES[app]} would not open Chrome. Tap <b>⋮</b> then <b>Open in browser</b>, or copy the link into Chrome.
          </>
        ) : (
          <>
            You&apos;re in {IN_APP_NAMES[app]}&apos;s browser. Tap <b>•••</b> then <b>Open in browser</b>, or copy the link into Safari.
          </>
        )}
      </p>
      {showOpen ? (
        <button type="button" onClick={open} className="h-9 shrink-0 rounded-full bg-up-orange px-3 text-[13px] font-semibold text-white">
          Open
        </button>
      ) : (
        <button type="button" onClick={copy} className="h-9 shrink-0 rounded-full bg-up-orange px-3 text-[13px] font-semibold text-white">
          {copied ? "Copied" : "Copy link"}
        </button>
      )}
      <button type="button" onClick={dismiss} aria-label="Dismiss" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground">
        <RiCloseLine className="h-5 w-5" aria-hidden />
      </button>
    </div>
  )
}
