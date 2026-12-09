/**
 * The resources feed as shelves: one per field category (Tech, Business,
 * Finance…), like playlists. Pure helpers; the UI is
 * components/resources/resources-browser.tsx.
 */

import { CATEGORIES, inCategory, type Category, type CategoryCounts } from "@/lib/categories"
import STOCK_COVERS from "./stock-covers.json"

export type ResourceLike = {
  _id: string
  title?: unknown
  canonicalTags?: unknown
  category?: unknown
  resourceType?: unknown
  pricing?: { isPaid?: boolean; amount?: number | null } | null
  isPremium?: unknown
  price?: unknown
  paymentLink?: unknown
  fileUrl?: unknown
  hasFile?: unknown
  image?: unknown
  stockImage?: { url?: string | null; credit?: string | null } | null
}

/** Field categories with live resources in them, most resources first. */
export function fieldShelves(counts: CategoryCounts | null | undefined): { category: Category; count: number }[] {
  const live = counts?.resources?.categories ?? {}
  return CATEGORIES.filter((c) => c.group === "fields")
    .map((category) => ({ category, count: live[category.id] ?? 0 }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
}

/** Up to `per` resource titles for each category, and a picture for its cover. */
export function samplesByCategory(
  items: ResourceLike[],
  categories: Category[],
  per = 2,
): Map<string, { titles: string[]; cover: string | null }> {
  const out = new Map<string, { titles: string[]; cover: string | null }>()
  // Shelves sit side by side on one page: no two may share a photo.
  const used = new Set<string>()
  for (const category of categories) {
    const titles: string[] = []
    let cover: string | null = null
    for (const item of items) {
      if (!inCategory(item.canonicalTags, category.id)) continue
      if (titles.length < per && typeof item.title === "string" && item.title.trim()) titles.push(item.title.trim())
      const own = coverOf(item)
      if (!cover && own && !used.has(own)) cover = own
    }
    // No unused picture among its resources: an unused stock photo of its field, else any.
    cover ??= unusedStock(category.id, used)
    if (cover) used.add(cover)
    out.set(category.id, { titles, cover })
  }
  return out
}

/** A stock photo for the field not in `used`, starting at its seeded spot; then any topic. */
function unusedStock(fieldId: string, used: Set<string>): string | null {
  const topic = FIELD_TO_STOCK[fieldId] || "general"
  const pools = [STOCK[topic] ?? [], STOCK.general ?? [], ...Object.values(STOCK)]
  for (const pool of pools) {
    if (pool.length === 0) continue
    const start = seedOf(fieldId) % pool.length
    for (let k = 0; k < pool.length; k++) {
      const photo = pool[(start + k) % pool.length]
      if (!used.has(photo.url)) return photo.url
    }
  }
  return null
}

export type Cover = { url: string; credit: string | null }

/**
 * Browse field → stock library topic. Mirrors FIELD_TO_STOCK in the backend's
 * services/resourceCovers.js; anything unlisted uses "general".
 */
const FIELD_TO_STOCK: Record<string, string> = {
  tech: "tech",
  "data-ai": "tech",
  engineering: "tech",
  business: "business",
  entrepreneurship: "business",
  marketing: "business",
  "hr-admin": "business",
  logistics: "business",
  "customer-service": "business",
  "real-estate": "business",
  hospitality: "business",
  finance: "finance",
  creative: "creative",
  "fashion-beauty": "creative",
  education: "education",
  health: "health",
  agriculture: "agriculture",
  climate: "energy",
  "government-law": "law",
  research: "science",
  "social-impact": "volunteering",
  "career-development": "job",
}

const STOCK = STOCK_COVERS as Record<string, { url: string; credit: string }[]>

function seedOf(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

/** The resource's strongest field: the one most of its official tags fall in. */
export function fieldOf(item: ResourceLike): string | null {
  const tags = new Set(Array.isArray(item.canonicalTags) ? (item.canonicalTags as string[]) : [])
  let best: string | null = null
  let bestHits = 0
  for (const field of CATEGORIES) {
    if (field.group !== "fields") continue
    const hits = field.tags.filter((tag) => tags.has(tag)).length
    if (hits > bestHits) {
      best = field.id
      bestHits = hits
    }
  }
  return best
}

/**
 * A stock photo for a field, from UP's library (snapshot in stock-covers.json,
 * exported from the Stories library). Seeded, so the same seed always gets the
 * same photo.
 */
export function stockCover(fieldId: string | null, seed: string): Cover | null {
  const topic = (fieldId && FIELD_TO_STOCK[fieldId]) || "general"
  const pool = STOCK[topic]?.length ? STOCK[topic] : STOCK.general ?? []
  if (pool.length === 0) return null
  const photo = pool[seedOf(seed) % pool.length]
  return { url: photo.url, credit: photo.credit }
}

/**
 * What fills a resource's picture slot: its own picture, else the stock photo
 * the server attached, else a stock photo of its field. Never empty while the
 * library has photos.
 */
export function coverFor(item: ResourceLike, fieldId?: string | null): Cover | null {
  if (typeof item.image === "string" && /^https:\/\//.test(item.image)) return { url: item.image, credit: null }
  const stock = item.stockImage?.url
  if (typeof stock === "string" && /^https:\/\//.test(stock)) return { url: stock, credit: item.stockImage?.credit ?? null }
  return stockCover(fieldOf(item) ?? fieldId ?? null, String(item._id))
}

/** Only a picture the resource really carries (own or server-attached). */
export function coverOf(item: ResourceLike): string | null {
  if (typeof item.image === "string" && /^https:\/\//.test(item.image)) return item.image
  const stock = item.stockImage?.url
  return typeof stock === "string" && /^https:\/\//.test(stock) ? stock : null
}

/** "Course", "E-book", "Template"… from what the listing says it is. */
export function resourceKind(item: ResourceLike): string | null {
  // The category says what it is ("Course", "Guide"); resourceType is often
  // just how it's delivered ("link", "file"), so it's the fallback.
  const category = typeof item.category === "string" ? item.category.trim() : ""
  const type = typeof item.resourceType === "string" ? item.resourceType.trim() : ""
  const raw = category || (/^(link|file|url|other)$/i.test(type) ? "" : type)
  const text = raw.trim().replace(/[_-]+/g, " ")
  if (!text) return null
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * Checkout stores: a resource linking to one is sold there. Uploads rarely
 * record a price (`pricing.isPaid` defaults to false), so the link is the
 * most honest signal there is.
 */
const STORE_HOSTS = /(^|\.)(selar\.(com|co)|mainstack\.(com|me)|nestuge\.com|paystack\.(com|shop)|flutterwave\.com|gumroad\.com|payhip\.com|stan\.store|chariow\.com|lemonsqueezy\.com|udemy\.com|teachable\.com|thinkific\.com|kajabi\.com|podia\.com|bumpa\.(com|shop))$/i

function hostOf(url: unknown): string | null {
  if (typeof url !== "string") return null
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return null
  }
}

/**
 * "paid", "free" or null when we can't honestly say. Paid: a price on the
 * listing, or a link to a checkout store. Free: a file UP hosts itself.
 * Everything else shows no tag rather than a wrong one.
 */
export function resourcePrice(item: ResourceLike): "paid" | "free" | null {
  const amount = Number(item.pricing?.amount ?? item.price ?? 0)
  if (item.pricing?.isPaid || item.isPremium === true || amount > 0) return "paid"
  const host = hostOf(item.paymentLink)
  if (host && STORE_HOSTS.test(host)) return "paid"
  if (item.hasFile === true || (typeof item.fileUrl === "string" && item.fileUrl)) return "free"
  return null
}

/** Where it lives, for the card: "Selar", "Mainstack", or the site's name. */
export function resourceSource(item: ResourceLike): string | null {
  const host = hostOf(item.paymentLink)
  if (!host) return null
  const store = host.match(STORE_HOSTS)
  if (store) {
    const name = store[2].split(".")[0]
    return name.charAt(0).toUpperCase() + name.slice(1)
  }
  return host
}
