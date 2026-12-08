/**
 * Everything the "Work with us" flow sells, in one place.
 * Prices live here only — the browser uses them to show a breakdown, the server
 * uses the same numbers to charge, so the two can never drift apart.
 *
 * The numbers follow UP Distribution & Partnership Pricing (Dec 2026). Prices
 * are in naira and exclude VAT, which is added at checkout.
 */

import {
  CONTACT_PHONE,
  CONTACT_PHONE_INTL,
  SUPPORT_EMAIL,
  WHATSAPP_NUMBER,
} from "@/lib/contact"

/**
 * Contact details come from NEXT_PUBLIC_* env vars, via `lib/contact`. This
 * flow answers on the support address rather than the general one.
 */
export const CONTACT = {
  email: SUPPORT_EMAIL,
  phone: CONTACT_PHONE,
  /** International format, for `tel:` links that dial from anywhere. */
  phoneIntl: CONTACT_PHONE_INTL,
  /** Same number in international format, for wa.me links. */
  whatsapp: WHATSAPP_NUMBER,
}

export type Track = "listing" | "resource" | "promotion"

export type Kind =
  | "free-opportunity"
  | "free-event"
  | "job"
  | "paid-event"
  | "resource"
  | "promotion"

/** What a listing becomes once it is live, and where that lives on the site. */
export type ContentType = "opportunity" | "event" | "job" | "resource"

/**
 * The plural used by both the backend list APIs (`/api/{path}`) and the public
 * page routes (`/{path}/{id}`). They are the same word, so one map serves the
 * admin publish call and the "View on site" link.
 */
export const LIST_PATH: Record<ContentType, string> = {
  opportunity: "opportunities",
  event: "events",
  job: "jobs",
  resource: "resources",
}

export function contentTypeForKind(kind: Kind): ContentType | null {
  switch (kind) {
    case "free-opportunity":
      return "opportunity"
    case "free-event":
    case "paid-event":
      return "event"
    case "job":
      return "job"
    case "resource":
      return "resource"
    default:
      return null
  }
}

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------

export function naira(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`
}

/** VAT is added on top of every launch price at checkout. */
export const VAT_RATE = 0.075

// ---------------------------------------------------------------------------
// Listings — rate card, "01. List: FREE"
// ---------------------------------------------------------------------------

/**
 * Listings are free and stay up until their deadline. `Duration` survives only
 * because older orders stored one; nothing is priced by it any more.
 */
export type Duration = "standard" | "extended"
export const DURATIONS: Duration[] = ["standard", "extended"]

/** How many listings can go in one submission. */
export const MAX_LISTINGS = 50

// ---------------------------------------------------------------------------
// Resources — rate card, "Submit your resource"
// ---------------------------------------------------------------------------

/** UP's commission on each successful sale. Terms are agreed before publication. */
export const RESOURCE_COMMISSION = 15

// ---------------------------------------------------------------------------
// Promotion — no longer sold one piece at a time
// ---------------------------------------------------------------------------

/**
 * The old à-la-carte menu. Nothing here can be bought any more — the rate card
 * sells three packages and sends anything tailored to the team. It stays so
 * orders placed before the rate card still resolve their run length and labels
 * in the review queue.
 */
export type PromotionItem = {
  id: string
  group: string
  label: string
  blurb: string
  price: number
  /** Days of platform placement this buys, for the ones that run on the platform. */
  runDays?: number
}

export const PROMOTION_ITEMS: PromotionItem[] = [
  {
    id: "boost-7",
    group: "On the platform",
    label: "7-day boost",
    blurb: "Featured and pinned across the platform for a week.",
    price: 10000,
    runDays: 7,
  },
  {
    id: "boost-14",
    group: "On the platform",
    label: "14-day boost",
    blurb: "The same featured placement, for two weeks.",
    price: 17500,
    runDays: 14,
  },
  {
    id: "feature-30",
    group: "On the platform",
    label: "30-day feature",
    blurb: "Continuous featured placement for a month.",
    price: 30000,
    runDays: 30,
  },
  {
    id: "community-push",
    group: "In the community",
    label: "Community push",
    blurb: "One dedicated push to the UP community.",
    price: 10000,
  },
  {
    id: "community-monthly",
    group: "In the community",
    label: "Monthly community package",
    blurb: "Up to four scheduled pushes across one month.",
    price: 30000,
  },
  {
    id: "social-story",
    group: "On social media",
    label: "Story push",
    blurb: "A dedicated story, up to three slides.",
    price: 7500,
  },
  {
    id: "social-feed-story",
    group: "On social media",
    label: "Feed feature + story",
    blurb: "A feed feature — which is where a compilation mention now sits — plus a story.",
    price: 17500,
  },
  {
    id: "social-carousel",
    group: "On social media",
    label: "Dedicated carousel",
    blurb: "A multi-slide carousel made for you. Comes with a collaboration.",
    price: 30000,
  },
  {
    id: "social-video",
    group: "On social media",
    label: "Dedicated video",
    blurb: "A short-form video made for you. Comes with a collaboration.",
    price: 75000,
  },
]

export const MAX_PROMOTION_QUANTITY = 20

// ---------------------------------------------------------------------------
// Packages — UP Distribution & Partnership Pricing (Dec 2026)
// ---------------------------------------------------------------------------

/**
 * Distribute is the one standard service: the client picks 7 or 30 days and
 * whether to add community promotion. Social media is not sold here — it is
 * reserved for partners. Prices exclude VAT, which is added at checkout.
 */
export type Bundle = {
  id: string
  label: string
  /** The one-line promise under the name. */
  blurb: string
  price: number
  /** The short version, on the tile. */
  contents: string[]
  /** Everything in it, word for word from the price list, listed under the tiles. */
  details: string[]
  /** How long the platform placement inside it runs. */
  runDays: number
  /** What the Community add-on costs on top of this duration. */
  communityPrice: number
}

export const BUNDLES: Bundle[] = [
  {
    id: "distribute-7",
    label: "Distribute – 7 days",
    blurb: "A week of promotion across UP's platform.",
    price: 25000,
    contents: ["7 days on the web app", "Relevant email distribution", "Available push notifications"],
    details: [
      "Promotion through UP's digital platform infrastructure for 7 days",
      "The web app, relevant email distribution and available push notifications",
    ],
    runDays: 7,
    communityPrice: 10000,
  },
  {
    id: "distribute-30",
    label: "Distribute – 30 days",
    blurb: "Extended promotion for a whole month.",
    price: 75000,
    contents: ["30 days on the web app", "Relevant email distribution", "Available push notifications"],
    details: [
      "Extended promotion through UP's digital platform infrastructure for 30 days",
      "The web app, relevant email distribution and available push notifications",
    ],
    runDays: 30,
    communityPrice: 30000,
  },
]

/**
 * The id the Community add-on is stored under in `promotions`. It runs no
 * platform placement of its own, so `promotionRunDays` adds nothing for it.
 */
export const COMMUNITY_ADDON_ID = "community-addon"

export function communityAddOnLabel(bundle: Bundle): string {
  return `Community add-on (${bundle.runDays} days)`
}

/**
 * The packages sold before the Dec 2026 price list. Nothing here can be bought;
 * they stay so older orders still resolve their run length in the review queue.
 */
const LEGACY_BUNDLES: { id: string; runDays: number }[] = [
  { id: "bundle-boost", runDays: 14 },
  { id: "bundle-distribute", runDays: 30 },
  { id: "bundle-campaign", runDays: 30 },
]

/**
 * Partner is not a fixed package and is never checked out online: the monthly
 * fee is where the conversation starts. Social media promotion lives here.
 */
export const PARTNERSHIP = {
  label: "Partner",
  fromPrice: 250000,
  blurb: "A tailored promotional partnership designed around your objectives, audience and campaign requirements.",
  includes: "Social media promotion is reserved for partners.",
  note: "All promotional partnerships are subject to consultation and a tailored proposal. Final deliverables, campaign duration, channels and fees are agreed based on the organisation's objectives and requirements.",
  message: "Hi UP, I'd like to talk about a promotional partnership.",
}

/** Who a package reaches, and through what. */
export const AUDIENCE: { figure: string; label: string; via?: string }[] = [
  { figure: "11,500+", label: "registered platform users" },
  { figure: "10,000+", label: "email subscribers" },
  { figure: "5,200+", label: "community members", via: "with the Community add-on" },
  { figure: "7,500+", label: "social media followers", via: "Partner only" },
]

/** Bookings need this many working days' notice before the start date. */
export const BOOKING_NOTICE_DAYS = 5

/** The earliest start date that leaves `BOOKING_NOTICE_DAYS` working days, as YYYY-MM-DD. */
export function earliestStart(from: Date = new Date()): string {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  let left = BOOKING_NOTICE_DAYS
  while (left > 0) {
    date.setDate(date.getDate() + 1)
    const day = date.getDay()
    if (day !== 0 && day !== 6) left -= 1
  }
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * How many days of platform placement an order bought. Bundles and individual
 * boosts are looked up in one pass because a stored item lists both together.
 * Everything else on the menu is hand-delivered work, so it adds nothing here,
 * and `null` means there is no platform promotion to start automatically.
 */
export function promotionRunDays(promotions: { id: string; quantity: number }[]): number | null {
  let days = 0
  for (const chosen of promotions) {
    const item = PROMOTION_ITEMS.find((entry) => entry.id === chosen.id)
    if (item?.runDays) {
      days += item.runDays * chosen.quantity
      continue
    }
    const bundle = [...BUNDLES, ...LEGACY_BUNDLES].find((entry) => entry.id === chosen.id)
    if (bundle) days += bundle.runDays * chosen.quantity
  }
  return days > 0 ? days : null
}

// ---------------------------------------------------------------------------
// Partnership — guide section 9
// ---------------------------------------------------------------------------

export const PARTNER = {
  price: 100000,
  seats: 50,
  href: "/founder-batch",
}

// ---------------------------------------------------------------------------
// Form fields, per kind
// ---------------------------------------------------------------------------

export type DetailField = {
  name: string
  label: string
  type: "text" | "textarea" | "date" | "url"
  placeholder?: string
  optional?: boolean
}

const LINK_FIELD: DetailField = {
  name: "link",
  label: "Link",
  type: "url",
  placeholder: "https://",
}

export const DETAIL_FIELDS: Record<Kind, DetailField[]> = {
  "free-opportunity": [
    { name: "title", label: "Title", type: "text", placeholder: "Name of the opportunity" },
    { name: "description", label: "Details", type: "textarea", placeholder: "What it is, who it is for, how to apply" },
    { ...LINK_FIELD, label: "Application link" },
    { name: "deadline", label: "Deadline", type: "date", optional: true },
  ],
  "free-event": [
    { name: "title", label: "Event name", type: "text" },
    { name: "description", label: "Details", type: "textarea", placeholder: "What is happening and who should come" },
    { name: "date", label: "Date", type: "date" },
    { name: "location", label: "Location", type: "text", placeholder: "Venue, or 'Online'" },
    { ...LINK_FIELD, label: "Registration link" },
  ],
  job: [
    { name: "title", label: "Role", type: "text", placeholder: "e.g. Product Designer" },
    { name: "description", label: "About the role", type: "textarea", placeholder: "What the job involves and what you need from candidates" },
    { name: "location", label: "Location", type: "text", placeholder: "City, or 'Remote'" },
    { ...LINK_FIELD, label: "Application link" },
    { name: "deadline", label: "Deadline", type: "date", optional: true },
  ],
  "paid-event": [
    { name: "title", label: "Event name", type: "text" },
    { name: "description", label: "Details", type: "textarea", placeholder: "What is happening and who should come" },
    { name: "date", label: "Date", type: "date" },
    { name: "location", label: "Location", type: "text", placeholder: "Venue, or 'Online'" },
    { ...LINK_FIELD, label: "Ticket link" },
  ],
  resource: [
    { name: "title", label: "Resource name", type: "text" },
    { name: "resourceType", label: "What is it?", type: "text", placeholder: "Course, guide, template, toolkit…" },
    { name: "description", label: "What people get", type: "textarea" },
    { name: "price", label: "What you sell it for", type: "text", placeholder: "e.g. ₦10,000" },
    { ...LINK_FIELD, label: "Link to the resource", optional: true },
  ],
  promotion: [
    { name: "title", label: "What are you promoting?", type: "text", placeholder: "Name of the brand, product or post" },
    { name: "description", label: "What should we say?", type: "textarea", placeholder: "The message you want out there" },
    { ...LINK_FIELD, label: "Link to apply or register" },
    { name: "deadline", label: "Deadline", type: "date", optional: true },
    { name: "startDate", label: "Preferred start date", type: "date" },
  ],
}

/**
 * Anyone who types "mysite.com" or "www.mysite.com" means https://mysite.com.
 * The server does the same, so a link is never rejected for a missing prefix.
 */
export function normaliseLink(value: string): string {
  const trimmed = value.trim()
  if (!trimmed || /^([a-z][a-z0-9+.-]*:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed
  return `https://${trimmed.replace(/^\/+/, "")}`
}

// ---------------------------------------------------------------------------
// The order
// ---------------------------------------------------------------------------

export type Contact = {
  name: string
  email: string
  phone: string
  organisation: string
}

export function trackForKind(kind: Kind): Track {
  if (kind === "promotion") return "promotion"
  if (kind === "resource") return "resource"
  return "listing"
}

export type SubmissionPayload = {
  kind: Kind
  /**
   * One filled-in form per listing. Jobs and paid events can have several —
   * everything else has exactly one.
   */
  entries: Record<string, string>[]
  /** How long paid listings stay up. Every other kind ignores it. */
  duration: Duration
  /** The Distribute package picked, for promotions. */
  bundleId: string | null
  /** Add-ons to the package — only ever the Community add-on now. Empty for every other track. */
  promotions: { id: string; quantity: number }[]
  /** UP's commission, for resources only. Always `RESOURCE_COMMISSION` now. */
  revenueShare: number | null
  contact: Contact
}

/** Listings can be sent in a batch — resources and promotions go one at a time. */
export function allowsMultiple(kind: Kind): boolean {
  return trackForKind(kind) === "listing"
}

export type OrderLine = {
  label: string
  quantity: number
  unitPrice: number
  total: number
}

export type Order = {
  lines: OrderLine[]
  /** What is charged, VAT included. */
  total: number
}

export const VAT_LABEL = `VAT (${VAT_RATE * 100}%)`

/**
 * Turns a payload into what it costs. Used by the page and by the server.
 * VAT goes in as its own line because the backend stores only lines and a
 * total — so the receipt and the queue add up without knowing about VAT.
 */
export function buildOrder(payload: SubmissionPayload): Order {
  const bundle =
    payload.kind === "promotion" ? BUNDLES.find((entry) => entry.id === payload.bundleId) : undefined

  // Listings are free and resources pay by commission, so only a package costs anything.
  if (!bundle) return { lines: [], total: 0 }

  const lines: OrderLine[] = [
    { label: bundle.label, quantity: 1, unitPrice: bundle.price, total: bundle.price },
  ]
  if (payload.promotions.some((chosen) => chosen.id === COMMUNITY_ADDON_ID)) {
    lines.push({
      label: communityAddOnLabel(bundle),
      quantity: 1,
      unitPrice: bundle.communityPrice,
      total: bundle.communityPrice,
    })
  }
  const subtotal = lines.reduce((sum, line) => sum + line.total, 0)
  const vat = Math.round(subtotal * VAT_RATE)
  lines.push({ label: VAT_LABEL, quantity: 1, unitPrice: vat, total: vat })
  return { lines, total: subtotal + vat }
}
