"use client"

/**
 * Leads the /work-with-up skill scored (backend work_with_us_leads), Hot then
 * Warm, each with its pitch as an editable draft that sends once. The skill
 * writes these from any machine; this page and the skill read the same list.
 */
import { useCallback, useEffect, useState } from "react"
import { RiExternalLinkLine, RiRefreshLine } from "react-icons/ri"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import { DeskPanel, type Desk } from "./desk"

type Lead = {
  slug: string
  name: string
  score: number
  tier: "hot" | "warm" | "cold"
  package: string
  why: string[]
  contact: { email: string | null; page: string | null }
  stats?: { listings: number; views: number; seen: number }
  updatedAt: string
  desk: Desk
}

const TIER_TONE: Record<string, string> = {
  hot: "bg-red-500/15 text-red-700 border-red-500/30",
  warm: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  cold: "bg-muted text-muted-foreground border-border",
}

function token(): string {
  if (typeof window === "undefined") return ""
  return localStorage.getItem("accessToken") ?? ""
}

export function LeadsBoard() {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showCold, setShowCold] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      const response = await fetch("/work-with-us/api/admin/desk/leads", { headers: { Authorization: `Bearer ${token()}` } })
      const json = await response.json().catch(() => null)
      if (!response.ok) throw new Error(json?.error || `Could not load leads (HTTP ${response.status})`)
      setLeads(json.leads ?? [])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load leads")
      setLeads([])
    }
  }, [])

  useEffect(() => { void load() }, [load])

  if (leads === null) {
    return <div className="space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-32 w-full rounded-2xl" />)}</div>
  }
  if (error) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-8 text-center text-sm">
        <p className="font-medium">Could not load leads</p>
        <p className="mt-2 text-muted-foreground">{error}</p>
        <Button size="sm" variant="outline" className="mt-4" onClick={load}><RiRefreshLine className="mr-2 h-4 w-4" />Try again</Button>
      </div>
    )
  }

  const shown = leads.filter((l) => showCold || l.tier !== "cold")
  const cold = leads.length - leads.filter((l) => l.tier !== "cold").length

  if (!leads.length) {
    return (
      <p className="rounded-2xl border border-border/70 bg-card/60 p-8 text-center text-sm text-muted-foreground">
        No leads yet. Run /work-with-up and the scored leads land here.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {cold > 0 && (
        <button type="button" className="text-xs text-muted-foreground underline underline-offset-2" onClick={() => setShowCold((v) => !v)}>
          {showCold ? "Hide" : "Show"} {cold} cold lead{cold === 1 ? "" : "s"}
        </button>
      )}
      {shown.map((lead) => (
        <article key={lead.slug} className="rounded-2xl border border-border/70 bg-card/80 p-4">
          <header className="flex flex-wrap items-center gap-2">
            <h2 className="font-medium">{lead.name}</h2>
            <Badge variant="outline" className={TIER_TONE[lead.tier]}>{lead.tier} · {lead.score}</Badge>
            {lead.package ? <Badge variant="outline">{lead.package}</Badge> : null}
            {lead.desk?.sends?.some((s) => s.status === "sent") ? (
              <Badge variant="outline" className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30">Pitched</Badge>
            ) : null}
          </header>
          <p className="mt-1 text-xs text-muted-foreground">
            {lead.stats ? `${lead.stats.listings} listings · ${lead.stats.views.toLocaleString()} clicks · ${lead.stats.seen.toLocaleString()} seen · ` : ""}
            {lead.contact.email ?? "no public email"}
            {lead.contact.page ? (
              <a href={lead.contact.page} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center underline underline-offset-2">
                contact page <RiExternalLinkLine className="ml-0.5 h-3 w-3" />
              </a>
            ) : null}
          </p>
          {lead.why.length ? <p className="mt-2 text-sm text-muted-foreground">Why: {lead.why.join(" · ")}</p> : null}
          <DeskPanel refId={`lead:${lead.slug}`} email={lead.contact.email ?? ""} desk={lead.desk} onChange={load} />
        </article>
      ))}
    </div>
  )
}
