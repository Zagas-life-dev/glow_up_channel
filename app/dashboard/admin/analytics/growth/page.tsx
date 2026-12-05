"use client"

/**
 * Admin Growth summary: "Where do people come from?"
 *
 * Read top to bottom: the headline numbers against the period before, what that
 * means in one or two sentences, every channel from first visit to sign-up to
 * coming back, then the four angles on it (sources, sharing, places, what people
 * told us) and who they are. Each block links to its detail page in this section.
 */

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { Kpi } from "@/components/admin/kpi"
import { Bars, DetailLink, Table, Takeaways } from "@/components/admin/report-parts"
import { AdminSection, AdminSkeletonRows, AdminSkeletonStats } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { fetchPlatformDemographics, type DemographicsOverview } from "@/lib/analytics/demographics"
import { MIN_FOR_RATE, fetchGrowth, growthTakeaways, type GrowthReport } from "@/lib/analytics/growth"
import { countChange, rateChange } from "@/lib/analytics/health"
import { fetchHeardFromReport, type HeardFromReport } from "@/lib/analytics/heard-from"
import { fetchPlatformLocations, type PlatformLocationOverview } from "@/lib/analytics/location-analytics"
import { channelLabel, fetchSharesReport, type SharesReport } from "@/lib/analytics/shares"
import { MEDIUM_LABELS, fetchTrafficReport, num, pct, type TrafficReport } from "@/lib/analytics/traffic"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
] as const
type Range = (typeof RANGES)[number]["id"]

const A = "/dashboard/admin/analytics"

type Data = {
  growth: GrowthReport | null
  traffic: TrafficReport | null
  shares: SharesReport | null
  places: PlatformLocationOverview | null
  people: DemographicsOverview | null
  heard: HeardFromReport | null
}
const EMPTY: Data = { growth: null, traffic: null, shares: null, places: null, people: null, heard: null }

const value = <T,>(r: PromiseSettledResult<T>) => (r.status === "fulfilled" ? r.value : null)

/** Rows of a breakdown as bars, largest first, shares of the biggest group total. */
function shareRows<T>(rows: T[], label: (r: T) => string, count: (r: T) => number, limit = 6) {
  const sorted = [...rows].sort((a, b) => count(b) - count(a)).slice(0, limit)
  const total = rows.reduce((s, r) => s + count(r), 0)
  return sorted.map((r) => ({ label: label(r), value: num(count(r)), share: total ? count(r) / total : 0, note: total ? pct(count(r) / total) : null }))
}

export default function AdminGrowth() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<Data>(EMPTY)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const days = Number(range)
    const r = await Promise.allSettled([
      fetchGrowth(days),
      fetchTrafficReport(days),
      fetchSharesReport(days),
      fetchPlatformLocations(days),
      fetchPlatformDemographics({ days }),
      fetchHeardFromReport(days),
    ])
    const next: Data = {
      growth: value(r[0]),
      traffic: value(r[1]),
      shares: value(r[2]),
      places: value(r[3]),
      people: value(r[4]),
      heard: value(r[5]),
    }
    if (!next.growth) toast.error("Could not load growth numbers")
    setData(next)
    setLoading(false)
  }, [range])

  useEffect(() => {
    void load()
  }, [load])

  const { growth, traffic, shares, places, people, heard } = data
  const period = range === "7" ? "the week before" : `the ${range} days before`
  const c = growth?.totals.current
  const p = growth?.totals.previous
  const takeaways = growth ? growthTakeaways(growth.channels) : []
  if (shares && shares.sharers > 0) {
    takeaways.push(
      `${num(shares.sharers)} ${shares.sharers === 1 ? "member" : "members"} shared links, and each brought ${shares.kFactor.toFixed(2)} new ${shares.kFactor === 1 ? "member" : "members"} on average${shares.kFactor >= 1 ? ": UP is spreading by itself" : ""}.`,
    )
  }

  return (
    <AdminShell
      title="Growth"
      description="Where people come from, which channels bring people who sign up, and who stays."
      onRefresh={load}
      refreshing={loading}
      width="wide"
      actions={<SegmentedTabs items={RANGES.map((x) => ({ id: x.id, label: x.label }))} value={range} onChange={(id) => setRange(id as Range)} />}
    >
      <AnalyticsTabs className="mb-6" />

      <div className="space-y-6">
        <section aria-label="Headline numbers">
          {loading && !growth ? (
            <AdminSkeletonStats count={4} />
          ) : c && p ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label="New visitors" value={num(c.newVisitors)} change={countChange(c.newVisitors, p.newVisitors)} period={period} explain="First time on UP." href={`${A}/traffic`} />
              <Kpi label="Returning visitors" value={num(c.returningVisitors)} change={countChange(c.returningVisitors, p.returningVisitors)} period={period} explain="Had been on UP before this period." href={`${A}/traffic`} />
              <Kpi label="Sign-ups" value={num(c.signups)} change={countChange(c.signups, p.signups)} period={period} explain="New accounts made." href={`${A}/signup`} />
              <Kpi label="New visitors who sign up" value={pct(c.signupRate)} change={rateChange(c.signupRate, p.signupRate)} period={period} explain="Sign-ups ÷ new visitors." href={`${A}/signup`} />
            </div>
          ) : null}
        </section>

        <Takeaways items={takeaways} />

        <AdminSection
          title="Channels: from first visit to staying"
          description={`Each person counts once, under how they first found UP. Sign-up rate is shown when a channel had ${MIN_FOR_RATE}+ new visitors. "Came back" is week 2 for people who signed up in the last 90 days.`}
        >
          {loading && !growth ? (
            <AdminSkeletonRows rows={5} />
          ) : (
            <div data-channels>
              <Table
                head={["Channel", "New visitors", "Sign-ups", "Share of sign-ups", "Sign-up rate", "Came back in week 2"]}
                rows={(growth?.channels ?? []).map((ch) => [
                  ch.channel,
                  num(ch.newVisitors),
                  num(ch.signups),
                  pct(ch.signupShare),
                  ch.newVisitors >= MIN_FOR_RATE ? pct(ch.signupRate) : <span className="text-xs text-muted-foreground">too few</span>,
                  ch.d7Eligible ? pct(ch.d7Rate) : <span className="text-xs text-muted-foreground">too new</span>,
                ])}
              />
            </div>
          )}
        </AdminSection>

        <div className="grid gap-6 lg:grid-cols-2">
          <AdminSection title="Top sources" description="Sites and apps that sent visitors." actions={<DetailLink href={`${A}/traffic`}>Traffic</DetailLink>}>
            {traffic ? (
              <Table
                head={["Source", "Visitors", "Left after one page"]}
                rows={[...traffic.bySource]
                  .sort((a, b) => b.visitors - a.visitors)
                  .slice(0, 8)
                  .map((s) => [`${s.source} · ${MEDIUM_LABELS[s.medium] ?? s.medium}`, num(s.visitors), pct(s.bounceRate)])}
              />
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>

          <AdminSection title="Sharing" description="Members sharing links, and who signs up from them." actions={<DetailLink href={`${A}/shares`}>Shares</DetailLink>}>
            {shares ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  {[
                    { label: "Members who shared", v: num(shares.sharers) },
                    { label: "Sign-ups they brought", v: num(shares.memberReferredSignups) },
                    { label: "New members per sharer", v: shares.kFactor.toFixed(2) },
                  ].map((x) => (
                    <div key={x.label} className="rounded-lg bg-muted/50 p-3">
                      <p className="text-xl font-semibold tabular-nums text-foreground">{x.v}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{x.label}</p>
                    </div>
                  ))}
                </div>
                <Bars rows={shareRows(shares.shares, (s) => channelLabel(s.channel), (s) => s.shares, 5)} empty="No shares in this period." />
              </div>
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>

          <AdminSection title="Where members are" description="Accounts by country." actions={<DetailLink href={`${A}/locations`}>Locations</DetailLink>}>
            {places ? (
              <Bars rows={shareRows(places.people.countries.filter((r) => r.key !== "other"), (r) => r.name, (r) => Number(r.users ?? 0))} empty="No locations yet." />
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>

          <AdminSection
            title="What new members told us"
            description="Their answer to “Where did you hear about UP?” in this period."
            actions={<DetailLink href={`${A}/sources`}>How they heard</DetailLink>}
          >
            {heard ? (
              <Bars rows={shareRows(heard.sources.filter((s) => s.inWindow > 0), (s) => s.name, (s) => s.inWindow)} empty="No answers in this period." />
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>
        </div>

        <AdminSection title="Who they are" description="Members who gave an answer. Small groups are folded into Other." actions={<DetailLink href={`${A}/demographics`}>Who they are</DetailLink>}>
          {people ? (
            people.suppressed ? (
              <p className="text-sm text-muted-foreground">Too few members to show without identifying people.</p>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <p className="mb-3 text-sm font-medium text-foreground">Age{people.totals.medianAge ? ` (middle age ${people.totals.medianAge})` : ""}</p>
                  <Bars rows={shareRows(people.age.rows, (r) => r.name, (r) => r.users, 7)} labelWidth="5rem" empty="No ages yet." />
                </div>
                <div>
                  <p className="mb-3 text-sm font-medium text-foreground">Career stage</p>
                  <Bars rows={shareRows(people.careerStage.rows, (r) => r.name, (r) => r.users, 7)} labelWidth="9rem" empty="No answers yet." />
                </div>
              </div>
            )
          ) : (
            <AdminSkeletonRows rows={4} />
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
