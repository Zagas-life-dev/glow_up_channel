"use client"

/**
 * "Your shares": private impact notes for the person who shared. Shown on their
 * own profile only. How many people opened what they shared (unique, bots
 * excluded) and how many signed up through it. Hidden until they have shared.
 */

import Link from "next/link"
import { useEffect, useState } from "react"
import { RiShareForwardLine } from "react-icons/ri"

import ApiClient from "@/lib/api-client"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

type Item = {
  contentType: string
  contentId: string
  title: string | null
  shares: number
  opened: number
  signedUp: number
}

type Impact = { totals: { shares: number; opened: number; signedUp: number }; items: Item[] }

const PATHS: Record<string, string> = {
  opportunity: "opportunities",
  event: "events",
  job: "jobs",
  resource: "resources",
  playlist: "playlists",
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`

/** "12 opened, 3 signed up". Sign-ups are left out until there is one. */
export function impactLine(opened: number, signedUp: number): string {
  const parts = [`${opened.toLocaleString()} opened`]
  if (signedUp > 0) parts.push(`${signedUp.toLocaleString()} signed up`)
  return parts.join(", ")
}

export function ShareImpactCard({ onOpened }: { /** How many people opened their links, for the card above. */ onOpened?: (opened: number, shares: number) => void }) {
  const [data, setData] = useState<Impact | null>(null)

  useEffect(() => {
    let live = true
    ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/share-links/mine`)
      .then((r) => r.json())
      .then((json) => {
        if (!live || !json?.success) return
        const impact = json.data as Impact
        setData(impact)
        onOpened?.(impact.totals.opened, impact.totals.shares)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [onOpened])

  if (!data || data.totals.shares === 0) return null
  const top = data.items.filter((i) => i.opened > 0).slice(0, 3)

  return (
    <section className="rounded-up-xl border border-border bg-card px-4 py-4 sm:px-5" aria-labelledby="share-impact-title">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-up-orange-tint text-up-orange">
          <RiShareForwardLine className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="share-impact-title" className="text-sm font-semibold text-foreground">
            Your shares
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {plural(data.totals.shares, "link", "links")} shared: {impactLine(data.totals.opened, data.totals.signedUp)}.
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">Only you can see this.</p>
        </div>
      </div>

      {top.length > 0 && (
        <ul className="mt-3 divide-y divide-border">
          {top.map((item) => {
            const path = PATHS[item.contentType]
            const label = item.title || (item.contentType === "page" ? "Your profile" : "Shared item")
            return (
              <li key={`${item.contentType}:${item.contentId}`} className="flex items-center gap-3 py-2">
                {path ? (
                  <Link href={`/${path}/${item.contentId}`} className="min-w-0 flex-1 truncate text-sm text-foreground hover:underline">
                    {label}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{label}</span>
                )}
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{impactLine(item.opened, item.signedUp)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
