"use client"

/**
 * Starts and stops session replays and heatmaps as people move between pages
 * (tracking list #44). Renders nothing. See lib/analytics/replay.ts for what is
 * recorded and what never is.
 */

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import type { PostHog } from "posthog-js"

import { getOrCreateAnonId } from "@/lib/anon-id"
import { CLARITY_ID, POSTHOG_HOST, POSTHOG_KEY, PRIVATE_SELECTOR, BLOCK_SELECTOR, inReplaySample, keyPage } from "@/lib/analytics/replay"
import { hasAnalyticsConsent, onConsentChange } from "@/lib/consent"

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][] }
declare global {
  interface Window {
    clarity?: ClarityFn
  }
}

let posthogPromise: Promise<PostHog> | null = null

function loadPosthog(): Promise<PostHog> {
  posthogPromise ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      // Our own beacon counts pages and taps; PostHog is here for replays and heatmaps.
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      enable_heatmaps: true,
      // Nothing else: no dead-click capture (our beacon does that), surveys,
      // error capture or web vitals. The project's remote settings cannot turn
      // these back on from here.
      capture_dead_clicks: false,
      capture_exceptions: false,
      capture_performance: false,
      disable_surveys: true,
      disable_external_dependency_loading: false,
      persistence: "localStorage",
      mask_all_text: false,
      mask_all_element_attributes: false,
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: PRIVATE_SELECTOR,
        blockSelector: BLOCK_SELECTOR,
      },
    })
    posthog.register({ up_vid: getOrCreateAnonId() })
    return posthog
  })
  return posthogPromise
}

function loadClarity(id: string) {
  if (window.clarity) return
  const c: ClarityFn = (...args: unknown[]) => {
    ;(c.q = c.q || []).push(args)
  }
  window.clarity = c
  const s = document.createElement("script")
  s.async = true
  s.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`
  document.head.appendChild(s)
  window.clarity("consent")
}

export function ReplayHost() {
  const pathname = usePathname() ?? "/"
  const [consented, setConsented] = useState(false)
  const recording = useRef(false)

  useEffect(() => {
    setConsented(hasAnalyticsConsent())
    return onConsentChange((c) => setConsented(c === "granted"))
  }, [])

  useEffect(() => {
    if (!POSTHOG_KEY && !CLARITY_ID) return
    const page = keyPage(pathname)
    const on = consented && !!page

    if (CLARITY_ID) {
      if (on) {
        loadClarity(CLARITY_ID)
        window.clarity?.("start")
        window.clarity?.("set", "page", page)
      } else if (window.clarity) {
        window.clarity("stop")
      }
    }

    if (!POSTHOG_KEY) return
    if (on) {
      void loadPosthog().then((ph) => {
        ph.opt_in_capturing()
        ph.set_config({ enable_heatmaps: true })
        if (inReplaySample() && !recording.current) {
          ph.startSessionRecording()
          recording.current = true
        }
      })
    } else if (posthogPromise) {
      void posthogPromise.then((ph) => {
        if (recording.current) ph.stopSessionRecording()
        recording.current = false
        // Clicks off the key pages are not collected for heatmaps.
        ph.set_config({ enable_heatmaps: false })
        // Consent withdrawn: nothing more leaves this browser.
        if (!consented) ph.opt_out_capturing()
      })
    }
  }, [pathname, consented])

  return null
}

export default ReplayHost
