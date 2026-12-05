"use client"

/**
 * Cookie settings and "Delete my tracking data" (tracking list #48), on the
 * cookie and privacy policy pages.
 */

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { getConsent, globalPrivacyControl, onConsentChange, setConsent, statsAllowed } from "@/lib/consent"
import { deleteMyTrackingData } from "@/lib/privacy"

export function CookieSettings() {
  const [analytics, setAnalytics] = useState(false)
  const [stats, setStats] = useState(true)
  const [gpc, setGpc] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  useEffect(() => {
    const sync = () => {
      setAnalytics(getConsent() === "granted")
      setStats(statsAllowed())
    }
    setGpc(globalPrivacyControl())
    sync()
    return onConsentChange(sync)
  }, [])

  const onDelete = async () => {
    setDeleting(true)
    setResult(null)
    const total = await deleteMyTrackingData()
    setDeleting(false)
    setResult(
      total === null
        ? "Could not delete right now. Please try again, or email us."
        : "Done. Your tracking data has been deleted, and this browser has a new, unlinked visitor id.",
    )
  }

  return (
    <div id="settings" className="scroll-mt-24 space-y-4 rounded-xl border border-border bg-muted/40 p-5" data-no-replay>
      <h2 className="text-base font-semibold text-foreground">Your cookie settings</h2>

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium text-foreground">Strictly necessary</p>
          <p>Signing in, your language and country, things you have dismissed. Always on.</p>
        </div>
        <Switch checked disabled aria-label="Strictly necessary (always on)" />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium text-foreground">UP&apos;s own usage statistics</p>
          <p>Pages, taps and searches, counted on our own servers to see what works. Never shared or sold.</p>
        </div>
        <Switch
          checked={stats}
          onCheckedChange={(on) => setConsent(getConsent() ?? "denied", on ? "granted" : "denied")}
          aria-label="UP's own usage statistics"
        />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium text-foreground">Product analytics and session recordings</p>
          <p>
            PostHog (and Microsoft Clarity, if we turn it on) record how some pages are used, with what you type hidden,
            so we can fix what is confusing.
            {gpc && " Your browser sends Global Privacy Control, so this is off unless you turn it on here."}
          </p>
        </div>
        <Switch
          checked={analytics}
          onCheckedChange={(on) => setConsent(on ? "granted" : "denied")}
          aria-label="Product analytics and session recordings"
        />
      </div>

      <div className="border-t border-border pt-4">
        <p className="font-medium text-foreground">Delete my tracking data</p>
        <p>
          Deletes the pages, taps, searches and clicks we recorded for this browser (and, if you are signed in, for your
          account on every device). Your account, saves and playlists stay.
        </p>
        <Button size="sm" variant="outline" className="mt-2" onClick={onDelete} disabled={deleting}>
          {deleting ? "Deleting..." : "Delete my tracking data"}
        </Button>
        {result && (
          <p role="status" className="mt-2 text-foreground">
            {result}
          </p>
        )}
      </div>
    </div>
  )
}

export default CookieSettings
