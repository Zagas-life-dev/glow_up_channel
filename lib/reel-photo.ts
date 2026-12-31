/**
 * A photo for a listing that has none of its own, so every reel on For You is a
 * picture. From UP's free-licence library (lib/resources/stock-covers.json), by
 * what the listing is about, then by what kind of listing it is.
 *
 * The listing's own flyer always wins, then the photo the backend picked for it.
 */

import STOCK_COVERS from "@/lib/resources/stock-covers.json"

export type ReelPhoto = { url: string; credit: string }

type PhotoListing = {
  _id: string
  title: string
  type: string
  category?: string
  tags?: unknown
  canonicalTags?: unknown
}

const LIBRARY = STOCK_COVERS as Record<string, ReelPhoto[]>

/** Most specific first: the first field that matches decides. */
const FIELDS: [category: string, words: RegExp][] = [
  ["agriculture", /\b(agri\w*|farm\w*|agro\w*)/],
  ["energy", /\b(energy|solar|oil|gas|climate|renewable\w*)\b/],
  ["law", /\b(law|legal|lawyer|counsel|attorney|human rights)\b/],
  ["health", /\b(health\w*|medical|nurs\w*|pharma\w*|doctor|clinical|hospital)\b/],
  ["tech", /\b(tech\w*|software|developer|data|ai|cyber\w*|engineer\w*|coding|digital|product manager|devops|cloud)\b/],
  ["finance", /\b(finance|financial|bank\w*|account\w*|audit\w*|invest\w*|fintech|tax)\b/],
  ["media", /\b(media|journalis\w*|film|content|social media|communications?)\b/],
  ["creative", /\b(design\w*|creative|art|arts|artist\w*|fashion|music|writing|writers?|photograph\w*)\b/],
  ["science", /\b(science|sciences|research\w*|laborator\w*|stem|phd)\b/],
  ["education", /\b(teach\w*|school|education|lecturer|tutor\w*|curriculum)\b/],
  ["business", /\b(business|sales|marketing|startup\w*|entrepreneur\w*|founders?|operations|customer|admin\w*)\b/],
]

const SHAPES = [
  "graduate-trainee", "internship", "remote-work",
  "scholarship", "fellowship", "grant", "competition", "award", "volunteering", "program",
  "hackathon", "summit", "workshop", "webinar", "networking", "festival", "exhibition", "conference",
]

const FALLBACK: Record<string, string> = { job: "job", event: "conference", opportunity: "general", resource: "education" }

/** The library categories to try, best first. */
export function photoCategories(item: PhotoListing): string[] {
  const text = [item.title, item.category, JSON.stringify(item.tags ?? ""), JSON.stringify(item.canonicalTags ?? "")]
    .join(" ")
    .toLowerCase()
    .replace(/[-_]/g, " ")
  const title = item.title.toLowerCase()
  const field = (FIELDS.find(([, words]) => words.test(title)) ?? FIELDS.find(([, words]) => words.test(text)))?.[0]
  const shape = SHAPES.find((s) => text.includes(s.split("-")[0]))
  // What the listing is (a scholarship, a summit) pictures better than its field, except for jobs.
  const order = item.type === "job" ? [field, shape] : [shape, field]
  return [...order, FALLBACK[item.type] ?? "general"].filter((c): c is string => !!c && !!LIBRARY[c]?.length)
}

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** The photo each reel wore, so its page opens with the same one. In the browser only: a server is shared. */
const worn = new Map<string, ReelPhoto>()

/** The library photo of one listing: the one its reel had, or the first pick for it. */
export function photoOf(item: PhotoListing): ReelPhoto {
  return worn.get(item._id) ?? createReelPhotoPicker({ remember: false })(item)
}

/**
 * Picks for one feed, in feed order: the least used photo so far, so neighbours never
 * share one. The same feed always gets the same photos, and loading more changes none.
 */
export function createReelPhotoPicker({ remember = true }: { remember?: boolean } = {}): (item: PhotoListing) => ReelPhoto {
  const uses = new Map<string, number>()
  return (item) => {
    // Two categories deep, so a run of similar jobs still has plenty to choose from.
    const pool = [...new Map(photoCategories(item).slice(0, 2).flatMap((c) => LIBRARY[c]).map((p) => [p.url, p])).values()]
    const start = hash(item._id) % pool.length
    let best = pool[start]
    for (let i = 0; i < pool.length; i++) {
      const photo = pool[(start + i) % pool.length]
      if ((uses.get(photo.url) ?? 0) < (uses.get(best.url) ?? 0)) best = photo
    }
    uses.set(best.url, (uses.get(best.url) ?? 0) + 1)
    if (remember && typeof window !== "undefined") worn.set(item._id, best)
    return best
  }
}
