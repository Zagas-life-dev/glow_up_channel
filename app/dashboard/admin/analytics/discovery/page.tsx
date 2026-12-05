"use client"

/**
 * Admin: discovery and browsing (tracking list #23–27).
 *
 *   How far people scroll · cards seen vs opened · time on each listing ·
 *   searches (top, zero-result, filters, clicks after) · what members are into
 *
 * Interest is learned from what members do (views, reading time, saves, likes,
 * shares, applies), fades over a month, and feeds the For You match score.
 */

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { RiCursorLine, RiHeartPulseLine, RiSearchLine, RiTimeLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import {
  FACET_LABELS,
  SURFACE_LABELS,
  TYPE_LABEL,
  TYPE_PATH,
  duration,
  fetchDiscoveryReport,
  type DiscoveryReport,
} from "@/lib/analytics/discovery"
import { num, pct } from "@/lib/analytics/traffic"
import { cn } from "@/lib/utils"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "1 year" },
] as const
type Range = (typeof RANGES)[number]["id"]

const ORANGE = "#d95f00"

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            {head.map((h, i) => (
              <th key={h} className={cn("whitespace-nowrap pb-2 pl-3 font-medium first:pl-0", i > 0 && "text-right")}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={cn("py-2.5", j === 0 ? "max-w-[20rem] truncate" : "whitespace-nowrap pl-3 text-right tabular-nums")}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ListingLink({ contentType, contentId, title }: { contentType: string; contentId: string; title?: string }) {
  const path = TYPE_PATH[contentType]
  return path ? (
    <Link href={`/${path}/${contentId}`} className="hover:underline">{title || "Untitled"}</Link>
  ) : (
    <span>{title || "Untitled"}</span>
  )
}

/** How far people got down a page: one bar per milestone, single hue. */
function ReachBars({ row }: { row: DiscoveryReport["scroll"][number] }) {
  const marks = [
    ["25%", row.reached25],
    ["Half", row.reached50],
    ["75%", row.reached75],
    ["End", row.reachedEnd],
  ] as const
  return (
    <div className="grid grid-cols-4 gap-2">
      {marks.map(([label, share]) => (
        <div key={label} title={`${pct(share)} of ${num(row.views)} visits reached ${label === "End" ? "the end" : label === "Half" ? "half way" : label}`}>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${share * 100}%`, background: ORANGE }} />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {label} · <span className="tabular-nums text-foreground">{pct(share)}</span>
          </p>
        </div>
      ))}
    </div>
  )
}

export default function AdminDiscovery() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<DiscoveryReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchDiscoveryReport(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load discovery")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const c = data?.cards
  const d = data?.dwell
  const s = data?.search
  const i = data?.interest

  return (
    <AdminShell title="Discovery" description="Scrolling, cards seen vs opened, time on listings, search and interests." onRefresh={load} refreshing={loading} width="wide">
      <div className="space-y-5">
        <AnalyticsTabs />
        <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />

        <AdminStatGrid>
          <AdminStat
            label="Cards opened"
            value={c ? pct(c.totals.ctr) : "—"}
            hint={c ? `${num(c.totals.clicks)} of ${num(c.totals.impressions)} cards seen` : undefined}
            icon={RiCursorLine}
          />
          <AdminStat
            label="Time on a listing"
            value={d ? duration(d.medianMs) : "—"}
            hint={d && d.views ? `Typical visit · ${pct(d.readShare)} read 30 s or more` : "No listing visits yet"}
            icon={RiTimeLine}
          />
          <AdminStat
            label="Searches with no results"
            value={s ? pct(s.zeroRate) : "—"}
            hint={s ? `${num(s.searches)} searches · ${pct(s.clickRate)} opened a result` : undefined}
            icon={RiSearchLine}
            emphasis={s && (s.zeroRate ?? 0) > 0.2 ? "attention" : "none"}
          />
          <AdminStat
            label="Members with interests learned"
            value={i ? num(i.members) : "—"}
            hint="From what they open, read, save and apply to"
            icon={RiHeartPulseLine}
          />
        </AdminStatGrid>

        <AdminSection title="How far people scroll" description="Share of visits that reached each point of the page, and how many cards a typical visit passed.">
          {loading && !data ? (
            <AdminSkeletonRows rows={3} />
          ) : !data?.scroll.length ? (
            <AdminEmpty title="No scrolling measured yet" />
          ) : (
            <div className="divide-y divide-border">
              {data.scroll.map((row) => (
                <div key={row.page} className="grid grid-cols-1 gap-3 py-3 sm:grid-cols-[12rem_1fr]">
                  <div>
                    <p className="text-sm font-medium text-foreground">{row.page}</p>
                    <p className="text-xs text-muted-foreground">
                      {num(row.views)} visits · {row.medianCards != null ? `${row.medianCards} cards passed` : "—"}
                    </p>
                  </div>
                  <ReachBars row={row} />
                </div>
              ))}
            </div>
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Cards seen vs opened, by place" description="Seen: half on screen for a second. One per person per card per day.">
            {!c?.surfaces.length ? (
              <AdminEmpty title="No cards seen yet" />
            ) : (
              <Table
                head={["Place", "Seen", "Opened", "Open rate"]}
                rows={c.surfaces.map((r) => [SURFACE_LABELS[r.surface] ?? r.surface, num(r.impressions), num(r.clicks), pct(r.ctr)])}
              />
            )}
          </AdminSection>
          <AdminSection title="Seen often, rarely opened" description="Listings opened at under half the usual rate. The card may need a better title or picture.">
            {!c?.overlooked.length ? (
              <AdminEmpty title="Nothing stands out" description="Needs at least 20 sightings per listing." />
            ) : (
              <Table head={["Listing", "Seen", "Open rate"]} rows={c.overlooked.map((r) => [<ListingLink key="l" {...r} />, num(r.impressions), pct(r.ctr)])} />
            )}
          </AdminSection>
        </div>

        <AdminSection title="Most-seen listings" description="Cards seen and opened, all places together.">
          {!c?.topListings.length ? (
            <AdminEmpty title="No cards seen yet" />
          ) : (
            <Table
              head={["Listing", "Type", "Seen", "Opened", "Open rate"]}
              rows={c.topListings.map((r) => [<ListingLink key="l" {...r} />, TYPE_LABEL[r.contentType] ?? r.contentType, num(r.impressions), num(r.clicks), pct(r.ctr)])}
            />
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Longest read" description="Typical active time on the page (tab visible, visitor active). At least 3 visits.">
            {!d?.longest.length ? (
              <AdminEmpty title="Not enough visits yet" />
            ) : (
              <Table head={["Listing", "Visits", "Typical time", "Read 30 s+"]} rows={d.longest.map((r) => [<ListingLink key="l" {...r} />, num(r.views), duration(r.medianMs), pct(r.readShare)])} />
            )}
          </AdminSection>
          <AdminSection title="Left quickly" description="Shortest typical time. People may not find what the card promised.">
            {!d?.shortest.length ? (
              <AdminEmpty title="Not enough visits yet" />
            ) : (
              <Table head={["Listing", "Visits", "Typical time", "Read 30 s+"]} rows={d.shortest.map((r) => [<ListingLink key="l" {...r} />, num(r.views), duration(r.medianMs), pct(r.readShare)])} />
            )}
          </AdminSection>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection
            title="Top searches"
            description={s && s.medianFirstClick != null ? `When people open a result, it is typically number ${s.medianFirstClick} on the list.` : "What people type."}
          >
            {!s?.topQueries.length ? (
              <AdminEmpty title="No searches yet" />
            ) : (
              <Table head={["Search", "Times", "Results", "Opened one"]} rows={s.topQueries.map((r) => [r.q, num(r.searches), num(r.avgResults), pct(r.clickRate)])} />
            )}
          </AdminSection>
          <AdminSection title="Searches with no results" description="What people want and cannot find: ideas for new listings.">
            {!s?.zeroResultQueries.length ? (
              <AdminEmpty title="Every search found something" />
            ) : (
              <Table head={["Search", "Times", "No results"]} rows={s.zeroResultQueries.map((r) => [r.q, num(r.searches), pct(r.zeroRate)])} />
            )}
          </AdminSection>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Filters used" description="Which filters people search with.">
            {!s?.filters.length ? (
              <AdminEmpty title="No filters used yet" />
            ) : (
              <Table head={["Filter", "Searches"]} rows={s.filters.map((f) => [<span key="f" className="font-mono text-[13px]">{f.filter}</span>, num(f.uses)])} />
            )}
          </AdminSection>
          <AdminSection title="Found but not opened" description="Searched at least 3 times, results shown, under 1 in 5 opened.">
            {!s?.unclicked.length ? (
              <AdminEmpty title="Nothing stands out" />
            ) : (
              <Table head={["Search", "Times", "Results", "Opened one"]} rows={s.unclicked.map((r) => [r.q, num(r.searches), num(r.avgResults), pct(r.clickRate)])} />
            )}
          </AdminSection>
        </div>

        <AdminSection
          title="What members are into"
          description="Learned from what they open, read, save, like, share and apply to; fades over a month. Members: how many have this interest; strong: well established."
        >
          {!i?.topTags.length ? (
            <AdminEmpty title="No interests learned yet" description="They build up as signed-in members use UP." />
          ) : (
            <div className="space-y-6">
              <Table
                head={["Interest", "Kind", "Members", "Strong"]}
                rows={i.topTags.map((t) => [t.label, FACET_LABELS[t.facet] ?? t.facet, num(t.members), num(t.strong)])}
              />
              {i.byType.length ? (
                <Table head={["Content type", "Members", "Weight"]} rows={i.byType.map((t) => [TYPE_LABEL[t.contentType] ?? t.contentType, num(t.members), t.weight.toFixed(1)])} />
              ) : null}
            </div>
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
