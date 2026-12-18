"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Bell } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { usePushNotifications } from "@/hooks/use-push-notifications"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useInterruption } from "@/lib/interruptions"
import { PWA_DISMISSED_EVENT, PWA_SETTLED_EVENT, PWA_SETTLED_KEY } from "@/components/pwa-install-banner"
import { trackPushEnable } from '@/lib/tracking'
import { isPromptDue, isPushAskDueByNotes, PUSH_NOTES_EVENT, snoozePrompt, snoozePushByNotes } from "@/lib/prompt-cadence"
import { countVisit, pushAskCopy, valueCount } from "@/lib/visits"

/** Asks from the 2nd visit on (5 Dec 2026): visitors too, so guests can be won back by push. */
const FROM_VISIT = 2

/** Lets the page, and the install prompt ahead of it, settle first. */
const SETTLE_MS = 3000

function isStandalone() {
  if (typeof window === "undefined") return false
  return (
    (window as Window & { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  )
}

/** The install prompt has had its turn this visit (shown and closed, or not showing). */
function wasPwaSettled() {
  if (typeof window === "undefined") return false
  try {
    return (
      sessionStorage.getItem("glowup-pwa-prompt-dismissed") === "true" ||
      sessionStorage.getItem(PWA_SETTLED_KEY) === "true"
    )
  } catch {
    return false
  }
}

/**
 * On hold while notifications are rebuilt: the pre-ask stays drawn in the new
 * frame for the rebuild to reuse, but does not open. Settings still subscribes.
 */
const PROMPT_ON_HOLD = false

export default function PushPromptBanner() {
  const { user } = useAuth()
  const push = usePushNotifications()
  /** "Later" this visit. lib/prompt-cadence.ts decides when it asks again. */
  const [dismissed, setDismissed] = useState(false)
  /** Not snoozed: never asked, or the "Later" wait has passed. */
  const [due, setDue] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [allowAfterDelay, setAllowAfterDelay] = useState(false)
  const [pwaDismissed, setPwaDismissed] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Members and visitors alike, from the 2nd visit (guests are saved as guest
  // devices: hooks/use-push-notifications).
  // Signed in: after a "Later", wait for 5, then 7, 9 ... new notifications
  // (lib/prompt-cadence), and re-check the moment one arrives mid-visit.
  // Guests get no in-app notifications, so they keep the day cadence.
  const [saved, setSaved] = useState(0)
  const [visit, setVisit] = useState(0)
  useEffect(() => {
    if (!mounted) return
    setVisit(countVisit())
    setSaved(valueCount())
  }, [mounted])
  useEffect(() => {
    if (!mounted || !visit) return
    const check = () => setDue(visit >= FROM_VISIT && (user ? isPushAskDueByNotes() : isPromptDue("push")))
    check()
    if (!user) return
    window.addEventListener(PUSH_NOTES_EVENT, check)
    return () => window.removeEventListener(PUSH_NOTES_EVENT, check)
  }, [mounted, visit, user])

  useEffect(() => {
    const t = setTimeout(() => setAllowAfterDelay(true), SETTLE_MS)
    return () => clearTimeout(t)
  }, [])

  // After the install prompt has had its turn this visit, never on top of it.
  useEffect(() => {
    if (!mounted) return
    setPwaDismissed(wasPwaSettled() || isStandalone())
    const onSettled = () => setPwaDismissed(true)
    window.addEventListener(PWA_DISMISSED_EVENT, onSettled)
    window.addEventListener(PWA_SETTLED_EVENT, onSettled)
    return () => {
      window.removeEventListener(PWA_DISMISSED_EVENT, onSettled)
      window.removeEventListener(PWA_SETTLED_EVENT, onSettled)
    }
  }, [mounted])

  const wantsToShow =
    !PROMPT_ON_HOLD &&
    mounted &&
    allowAfterDelay &&
    due &&
    pwaDismissed &&
    push.isSupported &&
    // iPhone in the browser cannot receive push; the install prompt covers it.
    !push.needsInstall &&
    !push.isSubscribed &&
    !push.isLoading &&
    !dismissed
  const shouldShow = useInterruption("push", wantsToShow)

  /** "Later": signed in, wait for 5, 7, 9 ... notifications; guests, next day, next day, then every other day. */
  const handleDismiss = () => {
    if (user) snoozePushByNotes()
    else snoozePrompt("push")
    setDismissed(true)
  }
  const blocked = push.permission === "denied"

  const handleAllow = async () => {
    const ok = await push.subscribe()
    if (ok) {
      trackPushEnable(user ? "visit_prompt" : "visit_prompt_guest")
      handleDismiss()
    }
  }

  if (!shouldShow) return null

  // The same small dialog as the location question, bell in an orange-tint tile.
  return (
    <Dialog open onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent className="max-w-[420px]">
        <DialogHeader>
          <span className="mb-2 grid h-11 w-11 place-items-center rounded-up-md bg-up-orange-tint text-up-orange-ink">
            <Bell className="h-5 w-5" aria-hidden />
          </span>
          <DialogTitle>{pushAskCopy(saved, !!user).title}</DialogTitle>
          <DialogDescription>
            {blocked
              ? "Notifications are blocked for UP. Turn them on in your browser's site settings (the icon left of the address bar), then come back."
              : pushAskCopy(saved, !!user).body}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-between">
          <Link
            href="/profile/settings?tab=notifications"
            className="text-center text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground sm:text-left"
            onClick={handleDismiss}
          >
            Manage in Settings
          </Link>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="ghost" className="h-11" onClick={handleDismiss}>
              Later
            </Button>
            {!blocked && (
              <Button onClick={handleAllow} className="h-11 px-6">
                Allow notifications
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
