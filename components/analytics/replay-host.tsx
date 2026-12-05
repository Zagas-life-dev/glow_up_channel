"use client"

/**
 * PostHog and Clarity on the page (tracking list #44, #47). Renders nothing.
 *
 *   - Nothing loads until the visitor agrees in the cookie notice (lib/consent.ts).
 *   - Once they have, PostHog receives the named events (lib/analytics/events.ts)
 *     on every page; recordings and heatmaps run on the key pages only
 *     (lib/analytics/replay.ts says what is recorded and what never is).
 *   - Signing in links the visitor to the account id (never the email or name);
 *     signing out starts a fresh anonymous person.
 *   - Saying no, or withdrawing, stops everything and drops what was waiting.
 */

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"

import { getOrCreateAnonId } from "@/lib/anon-id"
import { dropQueue, loadPosthog, posthogInstance } from "@/lib/analytics/posthog"
import { CLARITY_ID, POSTHOG_KEY, inReplaySample, keyPage } from "@/lib/analytics/replay"
import { useAuth } from "@/lib/auth-context"
import { hasAnalyticsConsent, onConsentChange } from "@/lib/consent"

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][] }
declare global {
  interface Window {
    clarity?: ClarityFn
  }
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
  const { user } = useAuth()
  const userId = user?._id || user?.id || null
  const role = user?.role || null
  // null until read on the client: the first render must not count as a "no".
  const [consented, setConsented] = useState<boolean | null>(null)
  const recording = useRef(false)
  const identified = useRef<string | null>(null)

  useEffect(() => {
    setConsented(hasAnalyticsConsent())
    return onConsentChange((c) => setConsented(c === "granted"))
  }, [])

  // Load or stop PostHog as the answer changes.
  useEffect(() => {
    if (!POSTHOG_KEY || consented === null) return
    if (consented) {
      void loadPosthog(getOrCreateAnonId()).then((ph) => ph.opt_in_capturing())
      return
    }
    dropQueue()
    void posthogInstance()?.then((ph) => {
      if (recording.current) ph.stopSessionRecording()
      recording.current = false
      ph.set_config({ enable_heatmaps: false })
      ph.opt_out_capturing()
    })
  }, [consented])

  // Recordings and heatmaps: key pages only.
  useEffect(() => {
    const page = keyPage(pathname)
    const on = consented === true && !!page

    if (CLARITY_ID && consented !== null) {
      if (on) {
        loadClarity(CLARITY_ID)
        window.clarity?.("start")
        window.clarity?.("set", "page", page)
      } else if (window.clarity) {
        window.clarity("stop")
      }
    }

    if (!POSTHOG_KEY || !consented) return
    void loadPosthog(getOrCreateAnonId()).then((ph) => {
      ph.set_config({ enable_heatmaps: on })
      if (on && inReplaySample() && !recording.current) {
        ph.startSessionRecording()
        recording.current = true
      } else if (!on && recording.current) {
        ph.stopSessionRecording()
        recording.current = false
      }
    })
  }, [pathname, consented])

  // Identity: the account id after sign-in; a fresh anonymous person after sign-out.
  useEffect(() => {
    if (!POSTHOG_KEY || !consented) return
    if (userId && identified.current !== userId) {
      identified.current = userId
      void loadPosthog(getOrCreateAnonId()).then((ph) => ph.identify(userId, role ? { role } : undefined))
    } else if (!userId && identified.current) {
      identified.current = null
      void posthogInstance()?.then((ph) => {
        ph.reset()
        ph.register({ up_vid: getOrCreateAnonId() })
      })
    }
  }, [userId, role, consented])

  return null
}

export default ReplayHost
