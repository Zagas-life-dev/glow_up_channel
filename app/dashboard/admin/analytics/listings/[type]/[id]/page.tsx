"use client"

/**
 * One listing's full analytics, for admins.
 *
 * The listing table on /dashboard/admin/analytics/listings shows lifetime
 * counters and the apply funnel per row. This page is the drill-down: the same
 * listing over a chosen window — seen, clicks, people, saves, apply clicks,
 * shares — day by day, plus where the clicks came from (surface, country,
 * state), who the signed-in viewers are, which playlists carry it, how it did
 * in Stories, and its promotions. People breakdowns fold groups under five
 * viewers into "Other" on the backend, so a small listing never singles anyone out.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  RiArrowLeftLine,
  RiBookmarkLine,
  RiCursorLine,
  RiExternalLinkLine,
  RiEyeLine,
  RiHeartLine,
  RiPlayList2Line,
  RiSendPlaneLine,
  RiShareForwardLine,
  RiUserLine,
} from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminSkeletonStats, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import {
  ApplyFunnelBar,
  EngagementStrip,
  IssueNoteList,
  OutcomeRow,
  RejectionReasonBars,
  ReportedIssueBars,
} from "@/components/analytics/listing-analytics"
import {
  CONTENT_TYPE_LABELS,
  fetchListingAnalyticsDetail,
  formatCount,
  listingStatusLabel,
  type BreakdownGroups,
  type ListingAnalyticsRow,
  type ListingBreakdown,
  type ListingContentType,
} from "@/lib/analytics/listing-analytics"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "Year" },
] as const
type Range = (typeof RANGES)[number]["id"]

const TYPES: ListingContentType[] = ["opportunity", "job", "event", "resource"]
const DETAIL_PATH: Record<ListingContentType, string> = { job: "jobs", opportunity: "opportunities", event: "events", resource: "resources" }
const SOURCE_NAMES: Record<string, string> = {
  detail_page: "Listing page opened",
  feed_show_more: "Expanded in the feed",
  direct_link: "Direct link",
  unknown: "Unknown",
}
const PACKAGE_NAMES: Record<string, string> = {
  spotlight: "Spotlight",
  feature: "Feature",
  launch: "Launch",
  extreme: "Extreme",
  wallet_daily: "Daily",
}

const num = (n: number | undefined) => (n ?? 0).toLocaleString()
const pct = (r: number) => `${(r * 100).toFixed(r > 0 && r < 0.1 ? 1 : 0)}%`
const changeHint = (c: number | null | undefined) =>
  c === null || c === undefined ? "no earlier period to compare" : `${c >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(c * 100))}% vs previous`
const shortDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" })
const fullDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—"

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, background: "#d95f00" }} />
    </div>
  )
}

/** Labelled bars; `total` is the denominator for the share in brackets. */
function BarList({ rows, total, empty }: { rows: { key: string; name: string; n: number }[]; total: number; empty: string }) {
  if (rows.length === 0) return <AdminEmpty title={empty} />
  const max = Math.max(0, ...rows.map((r) => r.n))
  return (
    <div className="space-y-3.5">
      {rows.map((row) => (
        <div key={row.key}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-foreground">{row.name}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {num(row.n)} <span className="text-xs">({pct(row.n / Math.max(1, total))})</span>
            </span>
          </div>
          <Bar value={row.n} max={max} />
        </div>
      ))}
    </div>
  )
}

function PeopleList({ groups, empty }: { groups?: BreakdownGroups; empty: string }) {
  if (!groups || groups.rows.length === 0) return <AdminEmpty title={empty} description="Groups under 5 people are hidden." />
  return <BarList rows={groups.rows} total={groups.answered} empty={empty} />
}

function DailyChart({ daily }: { daily: ListingBreakdown["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => Math.max(d.clicks, d.seen)))
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm" style={{ background: "rgba(217,95,0,0.25)" }} />Seen</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm" style={{ background: "#d95f00" }} />Clicks</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-up-navy dark:bg-up-lime" />People</span>
      </div>
      <div className="flex h-44 items-end gap-[3px]" role="img" aria-label="Seen, clicks and people per day">
        {daily.map((d) => (
          <div
            key={d.date}
            className="relative flex h-full min-w-[2px] flex-1 items-end"
            title={`${shortDate(d.date)}: ${num(d.seen)} seen · ${num(d.clicks)} clicks · ${num(d.uniqueViewers)} people · ${num(d.saves)} saves · ${num(d.likes)} likes · ${num(d.applyClicks)} apply clicks · ${num(d.shares)} shares`}
          >
            {d.seen ? <div className="absolute bottom-0 w-full rounded-t-sm" style={{ height: `${(d.seen / max) * 100}%`, background: "rgba(217,95,0,0.25)" }} /> : null}
            <div className="relative w-full rounded-t-sm" style={{ height: `${Math.max(d.clicks ? 3 : 1, (d.clicks / max) * 100)}%`, background: d.clicks ? "#d95f00" : "var(--muted)" }} />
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

/** Busiest days first, only days with any activity. A readable companion to the chart. */
function DailyTable({ daily }: { daily: ListingBreakdown["daily"] }) {
  const active = daily.filter((d) => d.seen || d.clicks || d.saves || d.likes || d.applyClicks || d.shares).reverse()
  if (active.length === 0) return <AdminEmpty title="No activity in this period" />
  const cols: { key: keyof ListingBreakdown["daily"][number]; label: string }[] = [
    { key: "seen", label: "Seen" },
    { key: "clicks", label: "Clicks" },
    { key: "uniqueViewers", label: "People" },
    { key: "saves", label: "Saves" },
    { key: "likes", label: "Likes" },
    { key: "applyClicks", label: "Apply" },
    { key: "shares", label: "Shares" },
  ]
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 text-left font-medium">Day</th>
            {cols.map((c) => <th key={c.key} className="px-2 py-2 text-right font-medium">{c.label}</th>)}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {active.map((d) => (
            <tr key={d.date} className="border-t border-border">
              <td className="py-1.5 pr-3 text-foreground">{shortDate(d.date)}</td>
              {cols.map((c) => <td key={c.key} className="px-2 py-1.5 text-right text-muted-foreground">{num(d[c.key] as number)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function AdminListingDetailAnalytics() {
  const params = useParams<{ type: string; id: string }>()
  const type = (TYPES.includes(params?.type as ListingContentType) ? params.type : null) as ListingContentType | null
  const id = params?.id ?? ""

  const [range, setRange] = useState<Range>("30")
  const [listing, setListing] = useState<ListingAnalyticsRow | null>(null)
  const [data, setData] = useState<ListingBreakdown | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!type || !id) return
    setLoading(true)
    setError(null)
    try {
      const result = await fetchListingAnalyticsDetail(type, id, Number(range), { breakdown: true })
      setListing(result.listing)
      setData(result.breakdown ?? null)
    } catch (err: any) {
      const message = err?.message || "Failed to load this listing's analytics"
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [type, id, range])

  useEffect(() => {
    load()
  }, [load])

  const t = data?.totals
  const sourceRows = (data?.bySource ?? []).map((s) => ({ key: s.source, name: SOURCE_NAMES[s.source] || s.source, n: s.views }))
  const playlistMax = Math.max(0, ...(data?.playlists ?? []).map((p) => p.clicks))

  return (
    <AdminShell
      title={listing?.title || "Listing analytics"}
      description={
        listing
          ? `${CONTENT_TYPE_LABELS[listing.contentType]} · ${listingStatusLabel(listing)} · ${listing.providerName || "No provider"} · posted ${fullDate(listing.createdAt)}${listing.deadline ? ` · closes ${fullDate(listing.deadline)}` : ""}`
          : "Everything about one listing"
      }
      onRefresh={load}
      refreshing={loading}
      width="wide"
      actions={
        type && id ? (
          <a
            href={`/${DETAIL_PATH[type]}/${id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          >
            Open listing <RiExternalLinkLine className="h-3.5 w-3.5" />
          </a>
        ) : null
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard/admin/analytics/listings"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <RiArrowLeftLine className="h-4 w-4" /> All listings
          </Link>
          <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />
        </div>

        {!type ? (
          <AdminSection>
            <AdminEmpty title="Unknown listing type" description="Open a listing from the listing analytics page." />
          </AdminSection>
        ) : error ? (
          <AdminSection>
            <p className="text-sm text-destructive">{error}</p>
          </AdminSection>
        ) : loading && !data ? (
          <AdminSkeletonStats count={8} />
        ) : t && data ? (
          <>
            <AdminStatGrid>
              <AdminStat label="Seen" value={num(t.seen)} icon={RiEyeLine} hint={`${pct(t.clickRate)} clicked · ${changeHint(data.change.seen)}`} />
              <AdminStat label="Clicks" value={num(t.clicks)} icon={RiCursorLine} hint={changeHint(data.change.clicks)} />
              <AdminStat
                label="People who clicked"
                value={num(t.uniqueViewers)}
                icon={RiUserLine}
                hint={`${num(t.signedInViewers)} signed in · ${num(t.guestViewers)} guests`}
              />
              <AdminStat
                label="Apply clicks"
                value={num(t.applyClicks)}
                icon={RiSendPlaneLine}
                emphasis={t.applyClicks > 0 ? "positive" : "none"}
                hint={`${num(t.applied)} applied (${pct(t.submitRate)}) · ${changeHint(data.change.applyClicks)}`}
              />
              <AdminStat label="Saves" value={num(t.saves)} icon={RiBookmarkLine} hint={`${pct(t.saveRate)} of people · ${changeHint(data.change.saves)}`} />
              <AdminStat label="Likes" value={num(t.likes)} icon={RiHeartLine} />
              <AdminStat label="Shares" value={num(t.shares)} icon={RiShareForwardLine} />
              <AdminStat
                label="From playlists / Stories"
                value={`${num(t.playlistClicks)} / ${num(t.storyViews)}`}
                icon={RiPlayList2Line}
                hint="Playlist clicks · Story slide views"
              />
            </AdminStatGrid>

            <AdminSection title="Day by day" description="Hover a bar for that day's full numbers. Seen is counted from 2 Dec 2026 and kept 120 days.">
              <DailyChart daily={data.daily} />
              <div className="mt-5 border-t border-border pt-4">
                <DailyTable daily={data.daily} />
              </div>
            </AdminSection>

            <div className="grid gap-5 lg:grid-cols-3">
              <AdminSection title="Where clicks come from" description="Which surface opened the listing.">
                <BarList rows={sourceRows} total={t.clicks} empty="No clicks in this period" />
              </AdminSection>
              <AdminSection title="Countries" description="People who clicked, by country.">
                <PeopleList groups={data.countries} empty="No country data yet" />
              </AdminSection>
              <AdminSection
                title={data.states.country ? `States in ${data.states.country}` : "States"}
                description="People who clicked in the top country."
              >
                <PeopleList groups={data.states} empty="No state data yet" />
              </AdminSection>
            </div>

            <AdminSection
              title="Who clicked"
              description={`${num(data.audience.signedIn)} signed-in people clicked in this period. Guests have no profile, so they are not in these bars.`}
            >
              <div className="grid gap-6 md:grid-cols-3">
                <div>
                  <p className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">Age</p>
                  <PeopleList groups={data.audience.age} empty="Not enough answers" />
                </div>
                <div>
                  <p className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">Career stage</p>
                  <PeopleList groups={data.audience.stage} empty="Not enough answers" />
                </div>
                <div>
                  <p className="mb-3 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">Education</p>
                  <PeopleList groups={data.audience.education} empty="Not enough answers" />
                </div>
              </div>
            </AdminSection>

            {listing ? (
              <AdminSection title="Applying — lifetime" description="Every apply click ever, what people said happened next, and problems they reported.">
                <div className="space-y-5">
                  <EngagementStrip engagement={listing.engagement} />
                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                      Of the {formatCount(listing.funnel.tracked)} who clicked through to apply
                    </p>
                    <ApplyFunnelBar funnel={listing.funnel} />
                    <OutcomeRow funnel={listing.funnel} className="mt-3" />
                  </div>
                  <RejectionReasonBars reasons={listing.rejectionReasons} />
                  <ReportedIssueBars issues={listing.reportedIssues} />
                  <IssueNoteList notes={listing.issueNotes} />
                </div>
              </AdminSection>
            ) : null}

            <div className="grid gap-5 lg:grid-cols-3">
              <AdminSection title="Playlists" description="Playlists carrying it, and clicks from each in this period.">
                {data.playlists.length === 0 ? (
                  <AdminEmpty title="Not in any playlist" />
                ) : (
                  <div className="space-y-3.5">
                    {data.playlists.map((p) => (
                      <div key={p._id}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                          <span className="truncate text-foreground">
                            {p.title}
                            {p.isPublic ? null : <span className="ml-1.5 text-xs text-muted-foreground">(private)</span>}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">{num(p.clicks)}</span>
                        </div>
                        <Bar value={p.clicks} max={playlistMax} />
                      </div>
                    ))}
                  </div>
                )}
              </AdminSection>

              <AdminSection title="Stories" description="How it did as a Story slide in this period.">
                <dl className="grid grid-cols-2 gap-4">
                  {[
                    { label: "Slide views", value: data.stories.views },
                    { label: "People", value: data.stories.viewers },
                    { label: "Opened listing", value: data.stories.opens },
                    { label: "Apply taps", value: data.stories.applies },
                    { label: "Saves", value: data.stories.saves },
                  ].map((s) => (
                    <div key={s.label}>
                      <dt className="text-xs text-muted-foreground">{s.label}</dt>
                      <dd className="text-lg font-semibold tabular-nums text-foreground">{num(s.value)}</dd>
                    </div>
                  ))}
                </dl>
              </AdminSection>

              <AdminSection title="Promotions" description="Every promotion this listing has had.">
                {data.promotions.length === 0 ? (
                  <AdminEmpty title="Never promoted" />
                ) : (
                  <ul className="space-y-2.5 text-sm">
                    {data.promotions.map((p) => (
                      <li key={p._id} className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-foreground">
                          {PACKAGE_NAMES[p.packageType ?? ""] || p.packageName || "Promotion"}
                          <span className="ml-1.5 text-xs capitalize text-muted-foreground">{p.status}</span>
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {fullDate(p.startDate)} – {fullDate(p.endDate)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </AdminSection>
            </div>
          </>
        ) : (
          <AdminSection>
            <AdminSkeletonRows rows={4} />
          </AdminSection>
        )}
      </div>
    </AdminShell>
  )
}
