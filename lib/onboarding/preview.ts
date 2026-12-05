/**
 * Onboarding's look-ahead at the feed: which skills listings in the user's field ask for, and
 * how many live listings their answers already match. Backed by the public
 * `GET /api/feed/onboarding-preview` (backend `onboardingPreviewService`).
 *
 * The skills step ranks its chips with it; the finish screen shows the count and a few real
 * listings. Both degrade without it: skill chips fall back to the taxonomy (skills whose
 * parent industry the user picked), the finish screen to a count-free message.
 */

import { TAG_BY_ID, TAXONOMY, matchTags } from "@/lib/nlp/taxonomy"

export type PreviewSample = {
  _id: string
  kind: "job" | "opportunity" | "event"
  title: string
  organization: string | null
  country: string | null
  deadline: string | null
  tags: string[]
  /** Every tag on the listing (onboarding swipe). */
  allTags?: string[]
  image?: string | null
  /** Start of the description, plain text (onboarding swipe). */
  description?: string | null
}

export type OnboardingPreview = {
  total: number
  byKind: { job: number; opportunity: number; event: number }
  skills: { id: string; count: number }[]
  samples: PreviewSample[]
  industries: string[]
}

export type PreviewAnswers = {
  industrySectors?: string[]
  interests?: string[]
  fieldOfStudy?: string
  careerStage?: string
  country?: string
}

const cache = new Map<string, Promise<OnboardingPreview | null>>()

function query(answers: PreviewAnswers): string {
  const params = new URLSearchParams()
  if (answers.industrySectors?.length) params.set("industrySectors", answers.industrySectors.join(","))
  if (answers.interests?.length) params.set("interests", answers.interests.join(","))
  if (answers.fieldOfStudy) params.set("fieldOfStudy", answers.fieldOfStudy)
  if (answers.careerStage) params.set("careerStage", answers.careerStage)
  if (answers.country) params.set("country", answers.country)
  return params.toString()
}

/** Null when the backend cannot be reached; callers fall back. Shared per answer set. */
export function fetchOnboardingPreview(answers: PreviewAnswers): Promise<OnboardingPreview | null> {
  const base = process.env.NEXT_PUBLIC_BACKEND_URL
  const qs = query(answers)
  if (!base) return Promise.resolve(null)
  const hit = cache.get(qs)
  if (hit) return hit

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null
  const timer = controller ? setTimeout(() => controller.abort(), 8000) : null
  const request = fetch(`${base}/api/feed/onboarding-preview?${qs}`, { signal: controller?.signal })
    .then(async (response) => {
      if (!response.ok) return null
      const body = await response.json()
      return (body?.data as OnboardingPreview) ?? null
    })
    .catch(() => null)
    .finally(() => {
      if (timer) clearTimeout(timer)
    })
    .then((result) => {
      // A failure is not remembered: the next screen gets to try again.
      if (!result) cache.delete(qs)
      return result
    })
  cache.set(qs, request)
  return request
}

/** Industry tag ids the user's answers point at, worked out locally. */
export function industryTagsFor(answers: PreviewAnswers): string[] {
  const ids = new Set<string>()
  for (const value of [...(answers.industrySectors ?? []), answers.fieldOfStudy ?? ""]) {
    for (const id of matchTags(value).keys()) {
      if (TAG_BY_ID.get(id)?.facet === "industry") ids.add(id)
    }
  }
  return [...ids]
}

/** Transferable skills: only ever used to fill gaps after the field-specific ones. */
export const GENERAL_SKILLS = [
  "skill:communication",
  "skill:problem-solving",
  "skill:teamwork",
  "skill:leadership",
  "skill:time-management",
  "skill:research",
  "skill:project-management",
  "skill:customer-service",
]

export type SkillSuggestion = { id: string; count?: number; source: "listings" | "field" | "general" }

/**
 * Skill chips for the skills step, best first:
 *   1. skills live listings in the user's industries ask for, by how often (the backend count);
 *   2. other skills that belong to those industries in the taxonomy;
 *   3. general skills, only to fill what is left.
 * `exclude` holds labels already picked.
 */
export function suggestSkills({
  preview,
  answers,
  exclude = [],
  limit = 9,
}: {
  preview: OnboardingPreview | null
  answers: PreviewAnswers
  exclude?: string[]
  limit?: number
}): SkillSuggestion[] {
  const taken = new Set(exclude)
  const out: SkillSuggestion[] = []
  const seen = new Set<string>()
  const push = (id: string, source: SkillSuggestion["source"], count?: number) => {
    const tag = TAG_BY_ID.get(id)
    if (!tag || tag.facet !== "skill" || seen.has(id) || taken.has(tag.label)) return
    seen.add(id)
    out.push({ id, source, count })
  }

  for (const { id, count } of preview?.skills ?? []) push(id, "listings", count)

  const industries = new Set(preview?.industries?.length ? preview.industries : industryTagsFor(answers))
  for (const tag of TAXONOMY) {
    if (tag.facet === "skill" && tag.parent && industries.has(tag.parent)) push(tag.id, "field")
  }

  for (const id of GENERAL_SKILLS) push(id, "general")
  return out.slice(0, limit)
}
