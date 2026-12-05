"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { RiExternalLinkLine } from "react-icons/ri"
import { Button } from "@/components/ui/button"
import { authHref, savePendingIntent } from "@/lib/pending-intent"
import { guestApplyArm, recordGuestApplyEvent, type GuestApplyArm } from "@/lib/guest-apply-test"
import { offerTracking } from "@/lib/surveys"

type Kind = "job" | "opportunity" | "event" | "resource"

/**
 * The Apply button a signed-out visitor sees on a listing page, by test arm
 * (lib/guest-apply-test). Signed-in readers keep the page's own button.
 *
 * The arm is read after mount, so the server render and first paint are the
 * current "Sign in to apply"; the open arm swaps in the real button straight after.
 */
export default function GuestApplyButton({
  kind,
  id,
  href,
  label,
  wallLabel = "Sign in to apply",
}: {
  kind: Kind
  id: string
  /** The cleaned external application URL. */
  href: string
  /** e.g. "Apply on jobs.example.com", or "Register" for events. */
  label: string
  /** The wall arm's text. */
  wallLabel?: string
}) {
  const [arm, setArm] = useState<GuestApplyArm>("wall")
  const returnTo = `/${kind === "opportunity" ? "opportunities" : `${kind}s`}/${id}`

  useEffect(() => {
    // Reading localStorage has to wait for the client; this is a one-time sync.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setArm(guestApplyArm())
  }, [])

  if (arm === "open") {
    return (
      <Button asChild size="lg" className="h-14 w-full rounded-full text-base font-bold">
        <a
          href={href}
          data-outbound="apply"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            recordGuestApplyEvent("guest_apply", kind, id, arm)
            // When they come back, the "Did you apply?" card (components/surveys)
            // asks, then offers tracking: one prompt, not two.
            offerTracking(id, {
              onShown: () => recordGuestApplyEvent("track_ask_shown", kind, id, arm),
              onTrack: () => {
                recordGuestApplyEvent("signup_start", kind, id, arm)
                savePendingIntent({ returnTo, action: "track", kind, id, source: "guest_apply_track" })
                window.location.assign(authHref("/signup", { returnTo, action: "track", kind, id }))
              },
            })
          }}
        >
          <span className="truncate">{label}</span>
          <RiExternalLinkLine className="h-4 w-4 flex-shrink-0" aria-hidden />
        </a>
      </Button>
    )
  }

  return (
    <Button asChild size="lg" className="h-14 w-full rounded-full text-base font-bold">
      <Link
        href={authHref("/login", { returnTo, action: "apply", kind, id })}
        onClick={() => {
          recordGuestApplyEvent("apply_wall_tap", kind, id, arm)
          recordGuestApplyEvent("signup_start", kind, id, arm)
          savePendingIntent({ returnTo, action: "apply", kind, id, source: "apply_wall" })
        }}
      >
        {wallLabel}
        <RiExternalLinkLine className="h-4 w-4" aria-hidden />
      </Link>
    </Button>
  )
}
