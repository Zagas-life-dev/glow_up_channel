/**
 * Recommended: what a listing page points at next — what to learn for a job, or
 * the work a course leads to. The backend decides (listingRecommendService); this
 * only fetches and types it.
 */

import { viewingCountryName } from "@/lib/geo/viewing-country"

export type RecommendKind = "job" | "opportunity" | "event" | "resource"

type Base = {
  /** The search filter that lists everything for this, e.g. "learn:excel". */
  career: string
  mode: "learn" | "work"
  label: string
  /** Open listings on UP that fit, in the reader's country. */
  count: number
}

export type Suggestion =
  | (Base & {
      state: "exact"
      listing: { kind: RecommendKind; id: string; title: string; org: string | null }
    })
  | (Base & { state: "search" })
  /** UP has none. `look` for something to learn, `asks` for work. */
  | (Base & { state: "missing"; look?: string; asks?: string[] })

const PATH: Record<RecommendKind, string> = {
  job: "/jobs",
  opportunity: "/opportunities",
  event: "/events",
  resource: "/resources",
}

export const listingHref = (kind: RecommendKind, id: string) => `${PATH[kind]}/${id}`

export const careerSearchHref = (career: string) => `/search?career=${encodeURIComponent(career)}`

export const isCareerFilter = (value: string) => /^(learn|work):[a-z0-9-]{1,60}$/.test(value)

/** Empty on any failure: the page is complete without this section. */
export async function fetchRecommended(
  kind: RecommendKind,
  id: string,
  signal?: AbortSignal,
): Promise<Suggestion[]> {
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL
  if (!backendUrl) return []
  const country = viewingCountryName()
  const query = country ? `?viewingCountry=${encodeURIComponent(country)}` : ""
  try {
    const res = await fetch(`${backendUrl}/api/search/recommended/${kind}/${id}${query}`, { signal })
    if (!res.ok) return []
    const suggestions = (await res.json())?.data?.suggestions
    return Array.isArray(suggestions) ? suggestions : []
  } catch {
    return []
  }
}

/** "Microsoft Excel" for "learn:excel", or null when it cannot be read. */
export async function fetchCareerLabel(
  career: string,
  signal?: AbortSignal,
): Promise<{ mode: "learn" | "work"; label: string } | null> {
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL
  if (!backendUrl || !isCareerFilter(career)) return null
  try {
    const res = await fetch(`${backendUrl}/api/search/career/${encodeURIComponent(career)}`, { signal })
    return res.ok ? ((await res.json())?.data ?? null) : null
  } catch {
    return null
  }
}
