import { ImageResponse } from "next/og"
import { getEvent, getJob, getOpportunity } from "@/lib/seo/fetch-content"
import { BRAND_LOGOS, brandLogoUrl } from "@/lib/seo/brand"

/**
 * Share card for a listing: 1200x630, title, organisation, deadline and the UP mark.
 *
 * Listings without their own picture used to unfurl on WhatsApp as the bare logo,
 * so a shared link said nothing about the job. lib/seo/metadata points og:image here
 * whenever a listing has no image. Two-colour brand: navy and orange, lime for events.
 *
 * A listing with a free stock photo (/up-updates) gets it as the card's backdrop
 * under a navy fade, with the photographer credited in the corner.
 */

const NAVY = "#0B1233"
const ORANGE = "#FF6A00"
const LIME = "#D6FF3F"

type Kind = "jobs" | "opportunities" | "events"
const LABEL: Record<Kind, string> = { jobs: "Job", opportunities: "Opportunity", events: "Event" }

type Loose = {
  title?: string
  company?: string
  organization?: string
  organizer?: string
  provider?: string
  location?: { city?: string | null; province?: string | null; country?: string | null; isRemote?: boolean }
  dates?: { applicationDeadline?: string | null; registrationDeadline?: string | null; startDate?: string | null }
  stockImage?: { url?: string | null; credit?: string | null } | null
}

/** A stock photo the card renderer can draw: JPEG (it can't read WebP/AVIF), 1200 wide. */
function backdropUrl(raw?: string | null): string | null {
  if (!raw || !/^https:\/\/(images\.unsplash\.com|images\.pexels\.com|cdn\.pixabay\.com)\//.test(raw)) return null
  try {
    const u = new URL(raw)
    if (u.hostname === "images.unsplash.com") {
      u.searchParams.set("fm", "jpg")
      u.searchParams.set("w", "1200")
      u.searchParams.delete("auto")
    } else if (u.hostname === "images.pexels.com") {
      u.searchParams.set("w", "1200")
      u.searchParams.delete("auto")
    }
    return u.toString()
  } catch {
    return null
  }
}

async function load(kind: Kind, id: string): Promise<Loose | null> {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null
  const getter = kind === "jobs" ? getJob : kind === "events" ? getEvent : getOpportunity
  return ((await getter(id)) as Loose | null) ?? null
}

function dateLine(kind: Kind, doc: Loose): string | null {
  const raw = kind === "events" ? doc.dates?.startDate ?? doc.dates?.registrationDeadline : doc.dates?.applicationDeadline
  if (!raw) return null
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return null
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" })
  return kind === "events" ? `On ${day}` : `Apply by ${day}`
}

export async function GET(_req: Request, { params }: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await params
  if (type !== "jobs" && type !== "opportunities" && type !== "events") return new Response("Not found", { status: 404 })
  const kind = type as Kind
  const doc = await load(kind, id)
  if (!doc?.title) return new Response("Not found", { status: 404 })

  const org = doc.company || doc.organization || doc.organizer || doc.provider || ""
  const place = doc.location?.isRemote ? "Remote" : [doc.location?.city, doc.location?.country].filter(Boolean).join(", ")
  const when = dateLine(kind, doc)
  const accent = kind === "events" ? LIME : ORANGE
  const title = doc.title.length > 110 ? `${doc.title.slice(0, 107)}…` : doc.title
  const photo = backdropUrl(doc.stockImage?.url)
  const credit = photo && doc.stockImage?.credit ? `Photo: ${doc.stockImage.credit}` : null

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: NAVY }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} width={1200} height={630} alt="" style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }} />
        ) : null}
        {photo ? (
          <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, display: "flex", backgroundImage: "linear-gradient(90deg, rgba(11,18,51,0.97) 0%, rgba(11,18,51,0.9) 48%, rgba(11,18,51,0.35) 100%)" }} />
        ) : null}
        {credit ? (
          <div style={{ position: "absolute", right: 24, bottom: 20, display: "flex", fontSize: 18, color: "rgba(255,255,255,0.75)" }}>{credit}</div>
        ) : null}
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", color: "#fff", padding: "64px 72px", fontFamily: "sans-serif", position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", background: accent, color: NAVY, fontSize: 28, fontWeight: 800, padding: "8px 22px", borderRadius: 999 }}>{LABEL[kind]}</div>
          {when ? <div style={{ display: "flex", fontSize: 30, color: accent, fontWeight: 700 }}>{when}</div> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", fontSize: title.length > 70 ? 54 : 66, fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
          {org || place ? <div style={{ display: "flex", fontSize: 32, color: "#C9CEE6" }}>{[org, place].filter(Boolean).join(" · ")}</div> : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 28, color: "#C9CEE6" }}>Found on UP · glowupchannel.com</div>
          {/* The real U-arrow-P mark (brand rule: never a drawn "UP"). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brandLogoUrl(BRAND_LOGOS.orange, { height: 48, format: "png" })} width={96} height={96} alt="UP" style={{ borderRadius: 24 }} />
        </div>
      </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      // An hour at the edge: a listing that gains a flyer or stock photo shows it in new shares the same day.
      headers: { "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" },
    },
  )
}
