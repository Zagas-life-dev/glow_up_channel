"use client"

/**
 * The cookie notice (tracking list #48). Shown once, until the visitor answers,
 * and only when a non-essential tool (PostHog, Clarity) is configured. Not shown
 * to browsers sending Global Privacy Control: that already says no.
 */

import { useEffect, useState } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { CLARITY_ID, POSTHOG_KEY } from "@/lib/analytics/replay"
import { needsConsentAnswer, onConsentChange, setConsent } from "@/lib/consent"

const OPEN_DIALOG = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'

export function CookieNotice() {
  const [open, setOpen] = useState(false)
  // Another prompt (location, sign-in) is a modal that blocks the page: wait for it.
  const [dialogOpen, setDialogOpen] = useState(false)

  useEffect(() => {
    if (!POSTHOG_KEY && !CLARITY_ID) return
    setOpen(needsConsentAnswer())
    return onConsentChange(() => setOpen(needsConsentAnswer()))
  }, [])

  useEffect(() => {
    if (!open) return
    const check = () => setDialogOpen(!!document.querySelector(OPEN_DIALOG))
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state"] })
    return () => mo.disconnect()
  }, [open])

  if (!open || dialogOpen) return null
  return (
    <div
      role="region"
      aria-label="Cookie notice"
      data-no-replay
      className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-lg rounded-up-xl border border-border bg-card p-4 text-sm text-card-foreground shadow-up-pop lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0 lg:w-[400px]"
    >
      <p className="font-semibold text-foreground">Help us make UP better?</p>
      <p className="mt-1 text-muted-foreground">
        With your OK, we record how pages are used (with what you type hidden) to find what is confusing. We never sell
        your data.{" "}
        <Link href="/cookie-policy#settings" className="text-primary underline-offset-2 hover:underline">
          Choose what to allow
        </Link>
      </p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" className="flex-1" onClick={() => setConsent("granted")}>
          Accept
        </Button>
        <Button size="sm" variant="outline" className="flex-1" onClick={() => setConsent("denied")}>
          Decline
        </Button>
      </div>
    </div>
  )
}

export default CookieNotice
