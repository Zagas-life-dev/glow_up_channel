/**
 * One event pipeline, one naming scheme (tracking list #46).
 *
 * Every event is named object_action, past tense, snake_case, and carries the
 * visitor id (`up_vid`), the session id and the share code this browser first
 * arrived by (`share`, from the up_ref cookie). The beacon (lib/traffic.ts) sends
 * them to UP's own servers, which store the same name on each row
 * (trafficService.eventName in the backend); the ones in MIRRORED also go to
 * PostHog when the visitor has agreed (lib/analytics/posthog.ts).
 *
 * The full list, with where each is stored, is in docs/EVENTS.md.
 */

type Raw = Record<string, unknown> & { type?: unknown }

const AUTH: Record<string, string> = {
  start: "auth_form_viewed",
  email: "auth_email_entered",
  code_sent: "auth_code_sent",
  code_failed: "auth_code_send_failed",
  code_entered: "auth_code_entered",
  code_wrong: "auth_code_rejected",
  google_failed: "auth_google_failed",
  password_failed: "auth_password_failed",
  nudge_shown: "auth_nudge_shown",
  nudge_dismissed: "auth_nudge_dismissed",
  one_tap_offered: "auth_one_tap_shown",
}
const PAY: Record<string, string> = {
  price_view: "payment_price_viewed",
  pay_click: "payment_started",
  paid: "payment_completed",
  unpaid: "payment_failed",
  resume_offered: "payment_resume_offered",
}
const REEL: Record<string, string> = {
  view: "reels_viewed",
  open: "reel_opened",
  double: "reel_double_tapped",
  swipe_back: "reel_swipe_cancelled",
}

/** The event's name. Must match eventName() in the backend's trafficService. */
export function eventName(e: Raw): string | null {
  switch (e.type) {
    case "view":
      return "page_viewed"
    case "perf":
      return "page_performance_measured"
    case "scroll":
      return "page_scrolled"
    case "dwell":
      return "page_time_recorded"
    case "card":
      return e.action === "click" ? "listing_card_opened" : "listing_card_seen"
    case "search":
      return "search_performed"
    case "outbound":
      return e.via === "apply" || e.via === "story" ? "apply_clicked" : "link_out_clicked"
    case "return":
      return "returned_from_link"
    case "tap":
      return e.kind === "rage" ? "rage_clicked" : e.kind === "dead" ? "dead_clicked" : "element_tapped"
    case "reel":
      return REEL[String(e.action)] ?? null
    case "auth":
      return e.step === "account" ? (e.newUser === true ? "signed_up" : "signed_in") : AUTH[String(e.step)] ?? null
    case "pay":
      return PAY[String(e.step)] ?? null
    case "survey":
      return `survey_${String(e.step)}`
    default:
      return null
  }
}

/** Events from other parts of the app that are not beacon rows (they have their own stores). */
export const APP_EVENTS = [
  "listing_viewed",
  "listing_saved",
  "listing_liked",
  "listing_shared",
  "playlist_item_added",
  "apply_outcome_reported",
  "guest_apply_test_recorded",
] as const
export type AppEvent = (typeof APP_EVENTS)[number]

/**
 * Sent to PostHog as well. The busy, low-value ones (cards seen, taps, scroll,
 * time on page, page speed) stay on UP's servers only: PostHog's own heatmaps
 * cover taps on key pages.
 */
export const MIRRORED = new Set<string>([
  "page_viewed",
  "listing_card_opened",
  "search_performed",
  "apply_clicked",
  "link_out_clicked",
  "returned_from_link",
  "auth_form_viewed",
  "auth_email_entered",
  "auth_code_sent",
  "auth_code_send_failed",
  "auth_code_entered",
  "auth_code_rejected",
  "auth_google_failed",
  "auth_password_failed",
  "auth_nudge_shown",
  "auth_nudge_dismissed",
  "auth_one_tap_shown",
  "signed_up",
  "signed_in",
  "payment_price_viewed",
  "payment_started",
  "payment_completed",
  "payment_failed",
  "payment_resume_offered",
  "survey_shown",
  "survey_answered",
  "survey_dismissed",
  ...APP_EVENTS,
])

/** Properties safe to send to PostHog: no search text, no labels, nothing typed. */
const SAFE_PROPS = [
  "path",
  "contentType",
  "contentId",
  "surface",
  "pos",
  "via",
  "host",
  "awayMs",
  "how",
  "mode",
  "method",
  "newUser",
  "reason",
  "amountNg",
  "track",
  "state",
  "ref",
  "survey",
  "answer",
  "results",
  "tab",
  "source",
  "medium",
  "status",
  "action",
  "arm",
] as const

export function safeProps(e: Raw): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of SAFE_PROPS) if (e[k] !== undefined && e[k] !== null) out[k] = e[k]
  return out
}
