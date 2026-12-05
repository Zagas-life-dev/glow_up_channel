/**
 * Personalised link previews (tracking list #10).
 *
 * When WhatsApp, iMessage, X, Telegram and the like fetch a shared link
 * (`/jobs/123?s=CODE`) to draw its preview card, middleware.ts sends them here
 * instead of redirecting. This answers with only the preview tags, the page's
 * own title, description and picture, with the sharer's first name in front:
 * "Kachi shared this with you: Junior Data Analyst".
 *
 * People never see this page: middleware only routes known preview fetchers
 * here, and anyone else who lands on it is sent straight to the real page.
 * Only the first name of a member's own share is shown; partner and QR links
 * have no person behind them and keep the page's normal preview.
 */

import type { Metadata } from "next"

import { buildPlaylistMetadata } from "@/lib/content-metadata"
import { buildEventMetadata, buildJobMetadata, buildOpportunityMetadata, buildResourceMetadata } from "@/lib/seo/metadata"
import { BRAND } from "@/lib/seo/brand"
import { previewTitle, safePath } from "@/lib/share-preview"
import { getSiteUrl } from "@/lib/site-url"

const CODE_RE = /^[A-Za-z0-9]{6,16}$/

const BUILDERS: [RegExp, (id: string) => Promise<Metadata>][] = [
  [/^\/jobs\/([a-f0-9]{24})$/i, buildJobMetadata],
  [/^\/opportunities\/([a-f0-9]{24})$/i, buildOpportunityMetadata],
  [/^\/events\/([a-f0-9]{24})$/i, buildEventMetadata],
  [/^\/resources\/([a-f0-9]{24})$/i, buildResourceMetadata],
  [/^\/playlists\/([a-f0-9]{24})$/i, buildPlaylistMetadata],
]

async function sharerFirstName(code: string): Promise<string | null> {
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL
  if (!backend || !CODE_RE.test(code)) return null
  try {
    const r = await fetch(`${backend}/api/share-links/${code}/preview`, { cache: "no-store" })
    if (!r.ok) return null
    const json = await r.json()
    const name = json?.data?.sharerFirstName
    return typeof name === "string" && name.trim() ? name.trim() : null
  } catch {
    return null
  }
}

const titleText = (t: Metadata["title"]): string | null => {
  if (!t) return null
  if (typeof t === "string") return t
  if ("absolute" in t && t.absolute) return t.absolute
  if ("default" in t && t.default) return t.default
  return null
}

function imageUrl(meta: Metadata): string {
  const og = meta.openGraph?.images
  const first = Array.isArray(og) ? og[0] : og
  if (!first) return BRAND.logo
  if (typeof first === "string") return first
  if (first instanceof URL) return first.toString()
  const url = (first as { url: string | URL }).url
  return typeof url === "string" ? url : url.toString()
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export async function GET(request: Request) {
  // After middleware's rewrite, request.url is still the shared link itself
  // (`/jobs/123?s=CODE`); called directly it is `/share-preview?code=…&to=…`.
  const url = new URL(request.url)
  const shared = url.searchParams.get("s")
  let code = url.searchParams.get("code") ?? ""
  let path = safePath(url.searchParams.get("to"))
  if (shared !== null && url.pathname !== "/share-preview") {
    code = shared
    url.searchParams.delete("s")
    path = safePath(`${url.pathname}${url.search}`)
  }
  const site = getSiteUrl()
  const pageUrl = `${site}${path}`

  const match = BUILDERS.find(([re]) => re.test(path))
  const [name, meta] = await Promise.all([
    sharerFirstName(code),
    match ? match[1](path.match(match[0])![1]).catch(() => ({}) as Metadata) : Promise.resolve({} as Metadata),
  ])

  const baseTitle = titleText(meta.openGraph?.title as Metadata["title"]) ?? titleText(meta.title)
  const title = previewTitle(name, baseTitle && baseTitle !== "Not found" ? baseTitle : null)
  const description = String(meta.openGraph?.description ?? meta.description ?? "Opportunities, jobs, events and resources, picked for you on UP.")
  const image = imageUrl(meta)

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(pageUrl)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="UP">
<meta property="og:url" content="${esc(pageUrl)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0; url=${esc(pageUrl)}">
</head>
<body><a href="${esc(pageUrl)}">${esc(title)}</a></body>
</html>`

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  })
}
