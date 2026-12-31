/** The pictures a listing can show. Used in the browser (listing-picture.tsx) and on the server (lib/landing). */

import type { Listing } from "@/lib/feed-shelves"
import { sizedImage } from "@/lib/images/cloudinary"
import { stockThumbUrl } from "@/lib/images/stock-thumb"
import { companyLogo, type CompanyLogo } from "@/lib/jobs/company-logo"
import { photoOf, type ReelPhoto } from "@/lib/reel-photo"

export type Picture = ({ kind: "logo" } & CompanyLogo) | { kind: "flyer" | "photo"; src: string; credit: string | null }

const isLink = (value: unknown): value is string => typeof value === "string" && /^https:\/\//.test(value)

/** Everything this listing could show, best first. `photo` picks the library photo at the end. */
export function picturesFor(item: Listing, width: number, height: number, photo: (item: Listing) => ReelPhoto = photoOf): Picture[] {
  const out: Picture[] = []
  const logo = item.type === "job" ? companyLogo(item) : null
  if (logo && !logo.unchecked) out.push({ kind: "logo", ...logo })
  if (isLink(item.image)) out.push({ kind: "flyer", src: sizedImage(item.image, width), credit: null })
  if (logo?.unchecked) out.push({ kind: "logo", ...logo })
  const own = item.stockImage as { url?: string | null; credit?: string | null } | null | undefined
  if (isLink(own?.url)) out.push({ kind: "photo", src: stockThumbUrl(own.url, width * 2, height * 2), credit: own.credit ?? null })
  const field = photo(item)
  out.push({ kind: "photo", src: stockThumbUrl(field.url, width * 2, height * 2), credit: field.credit })
  return out
}
