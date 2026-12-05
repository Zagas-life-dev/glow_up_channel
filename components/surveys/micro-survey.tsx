"use client"

/**
 * One question after an apply (tracking list #45). A small card, not a dialog:
 * it never blocks the page, closing it is always one tap, and it shows at most
 * once every two days.
 *
 *   Member says "I applied" on the tracker sheet    -> How easy was it to apply?
 *   Member says "started, not finished"             -> What's holding you up?
 *   Someone not signed in comes back from an apply  -> Did you apply?
 *
 * Members are not asked "did you apply?" here: the tracker sheet already asks.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { RiCloseLine } from "react-icons/ri"

import { TRACKER_ANSWERED_EVENT } from "@/contexts/tracker-context"
import { useAuth } from "@/lib/auth-context"
import { SURVEYS, canAsk, noteAsked, takeTrackOffer, type Survey, type TrackOffer } from "@/lib/surveys"
import { APPLY_RETURN_EVENT, takeApplyReturn, trackSurvey, type ApplyReturn, type SurveyId } from "@/lib/traffic"
import { cn } from "@/lib/utils"

const OFFER_TEXT = "Track it on UP and we'll remind you before it closes."

type Asking = { survey: Survey; contentType?: string; contentId?: string; offer?: TrackOffer | null }

export function MicroSurvey() {
  const { isAuthenticated } = useAuth()
  const [asking, setAsking] = useState<Asking | null>(null)
  const [thanks, setThanks] = useState<string | null>(null)
  const signedIn = useRef(isAuthenticated)
  signedIn.current = isAuthenticated

  const ask = useCallback((id: SurveyId, contentType?: string, contentId?: string, delay = 900, offer: TrackOffer | null = null) => {
    // A tracking offer was always made on return, so it is not held back by the two-day gap.
    if (!offer && !canAsk(id, contentId)) return
    window.setTimeout(() => {
      if (!offer && !canAsk(id, contentId)) return
      noteAsked(id, contentId)
      setThanks(null)
      setAsking({ survey: SURVEYS[id], contentType, contentId, offer })
      trackSurvey(id, "shown", { contentType, contentId })
      offer?.onShown()
    }, delay)
  }, [])

  useEffect(() => {
    const onReturn = (detail: ApplyReturn | null) => {
      if (!detail || signedIn.current) return
      ask("guest_applied", detail.contentType, detail.contentId, 1200, takeTrackOffer(detail.contentId))
    }
    const onAnswered = (e: Event) => {
      const d = (e as CustomEvent<{ status: string; contentType?: string; contentId?: string }>).detail
      if (d?.status === "submitted") ask("apply_ease", d.contentType, d.contentId)
      else if (d?.status === "started") ask("apply_blocker", d.contentType, d.contentId)
    }
    const fromEvent = (e: Event) => {
      takeApplyReturn() // picked up here, so a later page load does not ask again
      onReturn((e as CustomEvent<ApplyReturn>).detail)
    }
    // A return noted while this page was loading, before this listener existed.
    onReturn(takeApplyReturn())
    window.addEventListener(APPLY_RETURN_EVENT, fromEvent)
    window.addEventListener(TRACKER_ANSWERED_EVENT, onAnswered)
    return () => {
      window.removeEventListener(APPLY_RETURN_EVENT, fromEvent)
      window.removeEventListener(TRACKER_ANSWERED_EVENT, onAnswered)
    }
  }, [ask])

  const offering = !!(thanks && asking?.offer && thanks === OFFER_TEXT)
  useEffect(() => {
    if (!thanks || offering) return
    const t = window.setTimeout(() => {
      setThanks(null)
      setAsking(null)
    }, 2200)
    return () => window.clearTimeout(t)
  }, [thanks, offering])

  if (!asking) return null
  const { survey, contentType, contentId, offer } = asking

  const close = () => {
    if (!thanks) trackSurvey(survey.id, "dismissed", { contentType, contentId })
    setAsking(null)
    setThanks(null)
  }
  const choose = (answer: string) => {
    trackSurvey(survey.id, "answered", { answer, contentType, contentId })
    // Applied or about to: the guest's tracking offer (see guest-apply-button).
    if (offer && (answer === "yes" || answer === "not_yet")) setThanks(OFFER_TEXT)
    else setThanks(survey.thanks[answer] ?? "Thanks, that helps.")
  }

  return (
    <div
      role="region"
      aria-label="Quick question"
      data-survey={survey.id}
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[90] mx-auto max-w-sm duration-200 animate-in fade-in-0 slide-in-from-bottom-4 sm:inset-x-auto sm:bottom-6 sm:right-6"
    >
      <div className="rounded-up-xl border border-border bg-card p-4 shadow-up-pop">
        <div className="flex items-start justify-between gap-3">
          <p className="text-base font-bold text-foreground" aria-live="polite">{thanks ?? survey.question}</p>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="-mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <RiCloseLine className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {offering && offer && (
          <>
            <p className="mt-1 text-sm text-muted-foreground">Free, takes a minute.</p>
            <button
              type="button"
              onClick={offer.onTrack}
              className="mt-3 min-h-11 w-full rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground"
            >
              Track it
            </button>
          </>
        )}
        {!thanks && (
          <div className={cn("mt-3 grid gap-2", survey.options.length > 3 ? "grid-cols-2" : "grid-cols-3")}>
            {survey.options.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => choose(o.id)}
                className="min-h-11 rounded-up-lg border border-border bg-background px-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default MicroSurvey
