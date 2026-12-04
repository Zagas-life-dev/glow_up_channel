"use client"

/**
 * Platform-wide listing viewership and engagement for the admin Listing
 * analytics page. "Seen" is a card on screen 1s+; "Clicks" is the listing page
 * opened (stored as views). Both are one per person per listing per day. The page has headline numbers with change vs the previous window, a daily
 * chart, breakdowns by type and by where the view came from, and the most-viewed
 * listings. Every figure covers every listing (no table cap).
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { RiBookmarkLine, RiCursorLine, RiEyeLine, RiPulseLine, RiSendPlaneLine, RiUserLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminSkeletonStats, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { fetchListingOverview, type ListingOverview } from "@/lib/analytics/listing-overview"
import { cn } from "@/lib/utils"

const RANGES = [
  { id: "1", label: "Today" },
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
] as const
type Range = (typeof RANGES)[number]["id"]

const TYPE_NAMES: Record<string, string> = { job: "Jobs", opportunity: "Opportunities", event: "Events", resource: "Resources" }
const SOURCE_NAMES: Record<string, string> = {
  detail_page: "Listing page opened",
  feed_show_more: "Expanded in the feed",
  direct_link: "Direct link",
  unknown: "Unknown",
}
const DETAIL_PATH: Record<string, string> = { job: "jobs", opportunity: "opportunities", event: "events", resource: "resources" }

const num = (n: number) => n.toLocaleString()
const pct = (r: number) => `${(r * 100).toFixed(r > 0 && r < 0.1 ? 1 : 0)}%`
const changeHint = (c: number | null, label: string) =>
  c === null ? `No earlier ${label} to compare` : `${c >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(c * 100))}% vs previous period`

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" })

function DailyChart({ daily }: { daily: ListingOverview["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => Math.max(d.views, d.impressions ?? 0)))
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm" style={{ background: "rgba(217,95,0,0.25)" }} />Seen</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm" style={{ background: "#d95f00" }} />Clicks</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-up-navy dark:bg-up-lime" />People</span>
      </div>
      <div className="flex h-40 items-end gap-[3px]" role="img" aria-label="Seen, clicks and people per day">
        {daily.map((d) => (
          <div key={d.date} className="relative flex h-full min-w-[3px] flex-1 items-end" title={`${shortDate(d.date)}: ${num(d.impressions ?? 0)} seen · ${num(d.views)} clicks · ${num(d.uniqueViewers)} people · ${num(d.saves)} saves · ${num(d.applyClicks)} apply clicks`}>
            {d.impressions ? <div className="absolute bottom-0 w-full rounded-t-sm" style={{ height: `${(d.impressions / max) * 100}%`, background: "rgba(217,95,0,0.25)" }} /> : null}
            <div className="relative w-full rounded-t-sm" style={{ height: `${Math.max(d.views ? 3 : 1, (d.views / max) * 100)}%`, background: d.views ? "#d95f00" : "var(--muted)" }} />
            <div className="absolute bottom-0 left-1/2 w-1/2 -translate-x-1/2 rounded-t-sm bg-up-navy dark:bg-up-lime" style={{ height: `${(d.uniqueViewers / max) * 100}%` }} />
          </div>
        ))}
      </div>
      {daily.length > 1 ? (
        <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
          <span>{shortDate(daily[0].date)}</span>
          <span>{shortDate(daily[daily.length - 1].date)}</span>
        </div>
      ) : null}
    </div>
  )
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, background: "#d95f00" }} />
    </div>
  )
}

export function ListingOverviewPanel() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<ListingOverview | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchListingOverview(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load listing overview")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const t = data?.totals
  const period = range === "1" ? "today" : `in the last ${range} days`
  const sourceMax = Math.max(0, ...(data?.bySource ?? []).map((s) => s.views))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />
        {data ? (
          <p className="text-xs text-muted-foreground">
            All listings · {num(data.allTime.impressions ?? 0)} lifetime seen · {num(data.allTime.views)} lifetime clicks on {num(data.allTime.listings)} current listings
          </p>
        ) : null}
      </div>

      {loading && !data ? (
        <AdminSkeletonStats count={4} />
      ) : t ? (
        <>
          <AdminStatGrid>
            <AdminStat
              label="Seen"
              value={num(t.impressions ?? 0)}
              icon={RiEyeLine}
              hint={`${pct(t.openRate ?? 0)} clicked · ${changeHint(data!.change.impressions ?? null, "seen")}`}
            />
            <AdminStat label="Clicks" value={num(t.views)} icon={RiCursorLine} hint={`on ${num(t.listingsViewed)} listings · ${changeHint(data!.change.views, "clicks")}`} />
            <AdminStat
              label="People who clicked"
              value={num(t.uniqueViewers)}
              icon={RiUserLine}
              hint={`${num(t.signedInViewers)} signed in · ${num(t.guestViewers)} guests · ${t.viewsPerViewer.toFixed(1)} clicks each`}
            />
            <AdminStat
              label="Reach"
              value={pct(t.viewerReach)}
              icon={RiPulseLine}
              hint={`of ${num(t.siteVisitors)} site visitors opened a listing`}
              emphasis={t.viewerReach < 0.25 ? "attention" : "none"}
            />
          </AdminStatGrid>
          <AdminStatGrid>
            <AdminStat
              label="Engagement rate"
              value={pct(t.engagementRate)}
              icon={RiPulseLine}
              hint="saves, likes, shares and apply clicks per click"
              emphasis="positive"
            />
            <AdminStat label="Apply clicks" value={num(t.applyClicks)} icon={RiCursorLine} hint={`${pct(t.applyClickRate)} of clicks · ${changeHint(data!.change.applyClicks, "clicks")}`} />
            <AdminStat label="Applied" value={num(t.applied)} icon={RiSendPlaneLine} hint={`${pct(t.applyRate)} of apply clicks said they applied`} emphasis="positive" />
            <AdminStat label="Saves" value={num(t.saves)} icon={RiBookmarkLine} hint={`${pct(t.saveRate)} of clicks · ${num(t.likes)} likes · ${num(t.shares)} shares`} />
          </AdminStatGrid>
        </>
      ) : null}

      <AdminSection title="Seen and clicks per day" description={`Cards seen (light), listing clicks (orange) and the people behind them, ${period}. Seen is counted from 2 Dec 2026. Hover a bar for saves and apply clicks.`}>
        {loading && !data ? <AdminSkeletonRows rows={3} /> : <DailyChart daily={data?.daily ?? []} />}
      </AdminSection>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <AdminSection title="By type" description={`Seen, clicks and engagement per kind of listing, ${period}.`}>
          {loading && !data ? (
            <AdminSkeletonRows rows={4} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="pb-2 font-medium">Type</th>
                    <th className="pb-2 text-right font-medium">Seen</th>
                    <th className="pb-2 text-right font-medium">Clicks</th>
                    <th className="pb-2 text-right font-medium">People</th>
                    <th className="pb-2 text-right font-medium">Saves</th>
                    <th className="pb-2 text-right font-medium">Apply clicks</th>
                    <th className="pb-2 text-right font-medium">Engagement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {(data?.byType ?? []).map((row) => (
                    <tr key={row.type}>
                      <td className="py-2 text-foreground">{TYPE_NAMES[row.type] || row.type}</td>
                      <td className="py-2 text-right">{num(row.impressions ?? 0)}</td>
                      <td className="py-2 text-right">{num(row.views)}{row.impressions ? <span className="text-xs text-muted-foreground"> ({pct(row.openRate ?? 0)})</span> : null}</td>
                      <td className="py-2 text-right">{num(row.uniqueViewers)}</td>
                      <td className="py-2 text-right">{num(row.saves)}</td>
                      <td className="py-2 text-right">{num(row.applyClicks)} <span className="text-xs text-muted-foreground">({pct(row.applyClickRate)})</span></td>
                      <td className="py-2 text-right">{pct(row.engagementRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>

        <AdminSection title="Where clicks come from" description="Opening the listing page vs expanding it in the feed. A card scrolled past counts as seen, not as a click.">
          {loading && !data ? (
            <AdminSkeletonRows rows={3} />
          ) : !data || data.bySource.length === 0 ? (
            <AdminEmpty title="No clicks in this period" />
          ) : (
            <div className="space-y-4">
              {data.bySource.map((row) => (
                <div key={row.source}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-foreground">{SOURCE_NAMES[row.source] || row.source}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {num(row.views)} <span className="text-xs">({pct(row.views / Math.max(1, t?.views ?? 0))})</span>
                    </span>
                  </div>
                  <Bar value={row.views} max={sourceMax} />
                </div>
              ))}
            </div>
          )}
        </AdminSection>
      </div>

      <AdminSection title="Most clicked listings" description={`Top 25 by clicks ${period}, with how often they were seen and what people did next.`}>
        {loading && !data ? (
          <AdminSkeletonRows rows={6} />
        ) : !data || data.topListings.length === 0 ? (
          <AdminEmpty title="No clicks in this period" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2 font-medium">Listing</th>
                  <th className="pb-2 text-right font-medium">Seen</th>
                  <th className="pb-2 text-right font-medium">Clicks</th>
                  <th className="pb-2 text-right font-medium">People</th>
                  <th className="pb-2 text-right font-medium">Saves</th>
                  <th className="pb-2 text-right font-medium">Apply clicks</th>
                  <th className="pb-2 text-right font-medium">Applied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {data.topListings.map((row) => (
                  <tr key={`${row.contentType}-${row.contentId}`}>
                    <td className="max-w-[320px] py-2.5 pr-3">
                      {row.live ? (
                        <Link href={`/${DETAIL_PATH[row.contentType]}/${row.contentId}`} target="_blank" className="block truncate font-medium text-foreground hover:text-primary hover:underline">
                          {row.title}
                        </Link>
                      ) : (
                        <span className={cn("block truncate font-medium", row.title === "Deleted listing" ? "text-muted-foreground" : "text-foreground")}>{row.title}</span>
                      )}
                      <span className="block truncate text-xs text-muted-foreground">
                        {TYPE_NAMES[row.contentType] || row.contentType}
                        {row.provider ? ` · ${row.provider}` : ""}
                        {!row.live && row.title !== "Deleted listing" ? " · ended" : ""}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">{num(row.impressions ?? 0)}</td>
                    <td className="py-2.5 text-right">{num(row.views)}</td>
                    <td className="py-2.5 text-right">{num(row.uniqueViewers)}</td>
                    <td className="py-2.5 text-right">{num(row.saves)}</td>
                    <td className="py-2.5 text-right">{num(row.applyClicks)} <span className="text-xs text-muted-foreground">({pct(row.applyClickRate)})</span></td>
                    <td className="py-2.5 text-right">{num(row.applied)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSection>
    </div>
  )
}
