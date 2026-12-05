/**
 * One-question surveys after an apply (tracking list #45): what is asked, and how
 * often. The answers' ids must match SURVEY_ANSWERS in the backend's trafficService.
 */

import type { SurveyId } from "@/lib/traffic"

export type Survey = { id: SurveyId; question: string; options: { id: string; label: string }[]; thanks: Record<string, string> }

export const SURVEYS: Record<SurveyId, Survey> = {
  apply_ease: {
    id: "apply_ease",
    question: "How easy was it to apply?",
    options: [
      { id: "easy", label: "Easy" },
      { id: "ok", label: "OK" },
      { id: "hard", label: "Hard" },
    ],
    thanks: { hard: "Thanks. We'll look at that apply page." },
  },
  apply_blocker: {
    id: "apply_blocker",
    question: "What's holding you up?",
    options: [
      { id: "long_form", label: "Long form" },
      { id: "documents", label: "Need documents" },
      { id: "time", label: "Ran out of time" },
      { id: "other", label: "Something else" },
    ],
    thanks: {},
  },
  guest_applied: {
    id: "guest_applied",
    question: "Did you apply?",
    options: [
      { id: "yes", label: "Yes" },
      { id: "not_yet", label: "Not yet" },
      { id: "couldnt", label: "Couldn't apply" },
    ],
    thanks: { couldnt: "Thanks. We'll check that link.", yes: "Nice one. Good luck!" },
  },
}

const KEY = "up_survey"
/** At most one survey every two days per browser, and never the same one about the same listing twice. */
export const SURVEY_GAP_MS = 2 * 24 * 60 * 60 * 1000

type Memory = { last: number; asked: string[] }

function read(): Memory {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null") as Memory | null
    return v && typeof v.last === "number" && Array.isArray(v.asked) ? v : { last: 0, asked: [] }
  } catch {
    return { last: 0, asked: [] }
  }
}

const keyOf = (survey: SurveyId, contentId?: string) => `${survey}:${contentId || "-"}`

export function canAsk(survey: SurveyId, contentId?: string, now = Date.now()): boolean {
  const m = read()
  return now - m.last >= SURVEY_GAP_MS && !m.asked.includes(keyOf(survey, contentId))
}

export function noteAsked(survey: SurveyId, contentId?: string, now = Date.now()): void {
  try {
    const m = read()
    localStorage.setItem(KEY, JSON.stringify({ last: now, asked: [...m.asked, keyOf(survey, contentId)].slice(-50) }))
  } catch {
    // storage blocked: the survey may be asked again
  }
}

/**
 * A "track it on UP" offer for a listing, registered by the guest apply button
 * (its A/B test's open arm). When the guest comes back, the "Did you apply?" card
 * asks first and then offers it, instead of a second prompt.
 */
export type TrackOffer = { onShown: () => void; onTrack: () => void }
const offers = new Map<string, TrackOffer>()

export function offerTracking(contentId: string, offer: TrackOffer): void {
  offers.set(contentId, offer)
}

export function takeTrackOffer(contentId?: string): TrackOffer | null {
  if (!contentId) return null
  const o = offers.get(contentId) ?? null
  offers.delete(contentId)
  return o
}
