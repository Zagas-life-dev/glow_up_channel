/**
 * PostHog for events, funnels, replays and identity (tracking list #47).
 *
 * Loaded only when NEXT_PUBLIC_POSTHOG_KEY is set and the visitor has agreed
 * (lib/consent.ts). Until then, events wait in a short queue and are dropped if
 * the answer is no. The anonymous person is UP's own visitor id, and signing in
 * links it to the account id (never the email or name).
 */

import type { PostHog } from "posthog-js"

import { BLOCK_SELECTOR, POSTHOG_HOST, POSTHOG_KEY, PRIVATE_SELECTOR } from "@/lib/analytics/replay"
import { hasAnalyticsConsent } from "@/lib/consent"

let instance: Promise<PostHog> | null = null
let queue: { name: string; props: Record<string, unknown> }[] = []
const MAX_QUEUE = 100

export const posthogEnabled = () => !!POSTHOG_KEY

export function loadPosthog(visitorId: string): Promise<PostHog> {
  instance ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      bootstrap: { distinctID: visitorId },
      // UP's own beacon decides what is an event (lib/analytics/events.ts).
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      enable_heatmaps: false,
      persistence: "localStorage",
      person_profiles: "identified_only",
      mask_all_text: false,
      mask_all_element_attributes: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      capture_performance: false,
      disable_surveys: true,
      session_recording: { maskAllInputs: true, maskTextSelector: PRIVATE_SELECTOR, blockSelector: BLOCK_SELECTOR },
    })
    posthog.register({ up_vid: visitorId })
    const waiting = queue
    queue = []
    for (const e of waiting) posthog.capture(e.name, e.props)
    return posthog
  })
  return instance
}

export const posthogInstance = () => instance

/** Send one named event to PostHog, or hold it until PostHog is ready. */
export function capture(name: string, props: Record<string, unknown>): void {
  if (!POSTHOG_KEY || typeof window === "undefined") return
  if (instance) {
    if (hasAnalyticsConsent()) void instance.then((ph) => ph.capture(name, props))
    return
  }
  // Not loaded yet: keep a few, in case the visitor says yes on this page.
  if (queue.length < MAX_QUEUE) queue.push({ name, props })
}

/** The visitor said no: forget what was waiting. */
export function dropQueue(): void {
  queue = []
}
