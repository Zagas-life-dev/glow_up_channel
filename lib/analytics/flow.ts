/**
 * User flow summary: the plain-language findings from the sign-up, discovery,
 * journey and survey reports, worst problem first. Pure, so it is tested.
 */

import type { DiscoveryReport } from "@/lib/analytics/discovery"
import type { JourneyReport } from "@/lib/analytics/journey"
import { ERROR_LABELS, STEP_LABELS, type FunnelStep, type SignupReport } from "@/lib/analytics/signup"
import type { SurveyReport } from "@/lib/analytics/surveys"

const p = (r: number | null | undefined) => `${Math.round((r ?? 0) * 100)}%`

/** The sign-up step that loses the largest share of the people who reached the step before it. */
export function worstSignupStep(steps: FunnelStep[]): { from: string; to: string; lost: number; kept: number | null } | null {
  let worst: { from: string; to: string; lost: number; kept: number | null } | null = null
  for (let i = 1; i < steps.length; i++) {
    const before = steps[i - 1].visitors
    if (before < 10) continue
    const kept = steps[i].visitors / before
    if (!worst || kept < (worst.kept ?? 1)) {
      worst = { from: STEP_LABELS[steps[i - 1].step] ?? steps[i - 1].step, to: STEP_LABELS[steps[i].step] ?? steps[i].step, lost: before - steps[i].visitors, kept }
    }
  }
  return worst
}

/** Completion of the whole sign-up form: last step ÷ first step. */
export function signupCompletion(steps: FunnelStep[]): number | null {
  if (steps.length < 2 || !steps[0].visitors) return null
  return steps[steps.length - 1].visitors / steps[0].visitors
}

/** A failure code from the sign-up funnel (trackAuth's authReason) in plain words. */
export function reasonLabel(reason: string): string {
  if (reason === "network") return "no connection"
  const m = /^http_(\d{3})$/.exec(reason)
  if (!m) return "unknown error"
  const code = Number(m[1])
  if (code === 429) return "too many tries"
  if (code === 401 || code === 403) return "not allowed"
  if (code === 400 || code === 422) return "rejected input"
  if (code >= 500) return "server error"
  return `error ${code}`
}

export type Finding = { level: "serious" | "warning" | "info"; text: string; href: string }

const A = "/dashboard/admin/analytics"

export function flowFindings({
  signup,
  discovery,
  journey,
  surveys,
}: {
  signup?: SignupReport | null
  discovery?: DiscoveryReport | null
  journey?: JourneyReport | null
  surveys?: SurveyReport | null
}): Finding[] {
  const out: Finding[] = []
  if (signup) {
    const w = worstSignupStep(signup.funnel.all)
    if (w && w.kept != null && w.kept < 0.8) {
      out.push({ level: w.kept < 0.5 ? "serious" : "warning", text: `Sign-up loses the most people between "${w.from}" and "${w.to}": only ${p(w.kept)} go on (${w.lost.toLocaleString()} stop).`, href: `${A}/signup` })
    }
    const err = [...signup.funnel.errors].sort((a, b) => b.count - a.count)[0]
    if (err && err.count >= 3) {
      out.push({ level: "serious", text: `"${ERROR_LABELS[err.step] ?? err.step}" happened ${err.count.toLocaleString()} times (${reasonLabel(err.reason)}).`, href: `${A}/signup` })
    }
    const fa = signup.firstAction
    if (fa.newUsers >= 10 && fa.actedShare != null && fa.actedShare < 0.5) {
      const text = fa.acted === 0 ? `None of the ${fa.newUsers.toLocaleString()} new members saved, applied or shared anything yet.` : `Only ${p(fa.actedShare)} of new members saved, applied or shared anything yet.`
      out.push({ level: "warning", text, href: `${A}/signup` })
    }
  }
  if (discovery) {
    const s = discovery.search
    if (s.searches >= 20 && (s.zeroRate ?? 0) > 0.15) {
      const top = s.zeroResultQueries.slice(0, 3).map((q) => `"${q.q}"`).join(", ")
      out.push({ level: "warning", text: `${p(s.zeroRate)} of searches find nothing${top ? `, for example ${top}` : ""}.`, href: `${A}/discovery` })
    }
    const ctr = discovery.cards.totals.ctr
    if (discovery.cards.totals.impressions >= 200 && ctr != null && ctr < 0.02) {
      out.push({ level: "info", text: `People open ${p(ctr)} of the listing cards they see.`, href: `${A}/discovery` })
    }
  }
  if (journey) {
    const f = journey.funnel.totals
    if (f.opened >= 20 && f.applyRate != null) {
      out.push({ level: "info", text: `${p(f.applyRate)} of people who open a listing click apply.`, href: `${A}/journey` })
    }
    if (journey.unopened.saves >= 10 && (journey.unopened.share ?? 0) > 0.5) {
      out.push({ level: "warning", text: `${p(journey.unopened.share)} of saved listings were never opened again after ${journey.unopened.afterDays} days.`, href: `${A}/journey` })
    }
    if (journey.expired.listingVisits >= 20 && (journey.expired.share ?? 0) > 0.1) {
      out.push({ level: "warning", text: `${p(journey.expired.share)} of listing visits land on a closed or removed listing.`, href: `${A}/journey` })
    }
  }
  if (surveys) {
    const t = surveys.troubleListings[0]
    if (t && t.trouble >= 2) out.push({ level: "warning", text: `People had trouble applying to "${t.title}" (${t.trouble} of ${t.answers} said it was hard or they couldn't).`, href: `${A}/journey` })
    const guest = surveys.surveys.find((x) => x.survey === "guest_applied")
    const couldnt = guest?.answers.find((a) => a.answer === "couldnt")
    if (guest && guest.answered >= 10 && (couldnt?.share ?? 0) > 0.2) {
      out.push({ level: "warning", text: `${p(couldnt?.share)} of visitors back from an apply link said they couldn't apply.`, href: `${A}/journey` })
    }
  }
  const order = { serious: 0, warning: 1, info: 2 }
  return out.sort((a, b) => order[a.level] - order[b.level])
}
