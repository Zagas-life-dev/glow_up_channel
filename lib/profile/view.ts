/** Rules for the profile page: who it is, the numbers on the card, and what is saved. */

import type { Playlist, PlaylistItem } from "@/contexts/playlist-context"
import { dateOf, type Listing } from "@/lib/feed-shelves"

export interface ProfileOnboarding {
  country?: string | null
  province?: string | null
  city?: string | null
  careerStage?: string | null
  interests?: string[]
  industrySectors?: string[]
  educationLevel?: string | null
  fieldOfStudy?: string | null
  institution?: string | null
  aspirations?: string[]
  onboardingCompleted?: boolean
  onboardingSkills?: string[]
}

export interface ProfileData {
  _id: string
  email?: string
  firstName: string | null
  lastName: string | null
  bio: string | null
  headline: string | null
  profileImage: string | null
  website: string | null
  phoneNumber: string | null
  skills?: string[]
  work: { company?: string; title?: string } | null
  education: { school?: string; degree?: string; field?: string } | null
  socialLinks?: Record<string, string | undefined> | null
  isPrivate: boolean
  role: string
  createdAt: string
  onboarding: ProfileOnboarding | null
}

/** Their name. Without one, only they see the start of their own email. */
export function nameOf(profile: ProfileData, isOwner: boolean): string {
  const name = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim()
  return name || (isOwner && profile.email?.split("@")[0]) || "UP member"
}

export const skillsOf = (profile: ProfileData) => (profile.skills?.length ? profile.skills : (profile.onboarding?.onboardingSkills ?? []))

/** "Aspiring data analyst · Lagos" */
export function lineOf(profile: ProfileData): string {
  const place = profile.onboarding?.city || profile.onboarding?.province || profile.onboarding?.country
  return [profile.headline?.trim(), place].filter(Boolean).join(" · ")
}

/** How often these lists were saved and opened, all together. */
export function listTotals(lists: Playlist[]): { saves: number; opens: number } {
  return lists.reduce(
    (sum, list) => ({ saves: sum.saves + (list.saveCount ?? 0), opens: sum.opens + (list.metrics?.viewCount ?? 0) }),
    { saves: 0, opens: 0 },
  )
}

const LISTING_TYPES = new Set(["opportunity", "job", "event", "resource"])

/** A listing inside a list. A gift is not one: gifts have a shelf of their own. */
export const isListingItem = (item: Pick<PlaylistItem, "contentType" | "contentId">) => LISTING_TYPES.has(item.contentType) && Boolean(item.contentId)

/**
 * List items as the listings they point at. One that is not in the feeds right now keeps
 * the little its list knows, marked `partial` so a card never shows counts it does not have.
 */
export function asListings(items: PlaylistItem[], found: ReadonlyMap<string, Listing>): Listing[] {
  const seen = new Set<string>()
  const out: Listing[] = []
  for (const item of items) {
    if (!isListingItem(item) || seen.has(item.contentId)) continue
    seen.add(item.contentId)
    const image = (item as { image?: string | null }).image ?? null
    out.push(
      found.get(item.contentId) ?? {
        _id: item.contentId,
        type: item.contentType,
        title: item.title,
        company: item.company,
        organization: item.organization,
        author: item.author,
        image,
        partial: true,
      },
    )
  }
  return out
}

/** Soonest to close first. What has no date keeps its order, at the end. */
export function closingFirst(listings: Listing[]): Listing[] {
  const place = (item: Listing) => dateOf(item) ?? Number.MAX_SAFE_INTEGER
  return [...listings].sort((a, b) => place(a) - place(b))
}
