"use client"

/**
 * Admin Overview: the activity chart is back (visitors, active members,
 * sign-ups per day, with its chart/table switch), with the same days split by
 * type underneath: signed-in vs guest visitors, new vs returning and seekers vs
 * publishers among active members, sign-ups by role and by method. Plus where
 * visitors came from and on what device, and the media holdout's verdict.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ActivityChart } from "@/components/admin/activity-chart"
import { AdminSection, AdminSkeletonStats, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { fetchMediaHoldout, fetchOverviewTrends, type MediaHoldout, type OverviewTrends } from "@/lib/analytics/overview-trends"
import { cn } from "@/lib/utils"

const n = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v.toLocaleString())
const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—")

const METHOD_NAMES: Record<string, string> = { code: "Emailed code", password: "Password", google: "Google", one_tap: "Google One Tap", untracked: "Before tracking" }

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const total = rows.reduce((s, r) => s + r.value, 0)
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-foreground">{r.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {n(r.value)} <span className="text-xs">· {share(r.value, total)}</span>
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary/70" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function OverviewTrendsSection({ days }: { days: number }) {
  const [data, setData] = useState<OverviewTrends | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [allDays, setAllDays] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      setData(await fetchOverviewTrends(days))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the trends")
    }
  }, [days])

  useEffect(() => {
    void load()
  }, [load])

  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!data) return <AdminSkeletonStats count={4} />

  const t = data.totals
  const span = data.series.length || 1
  const rows = [...data.series].reverse()
  const shown = allDays ? rows : rows.slice(0, 14)

  return (
    <div className="space-y-6">
      <ActivityChart
        data={data.series.map((d) => ({ date: d.date, visitors: d.visitors, activeUsers: d.activeUsers, signups: d.signups }))}
        title="Visitors, active members and sign-ups"
        description={`${data.range.start} to ${data.range.end} · averaging ${n(Math.round(t.visitors / span))} visitors, ${n(Math.round(t.activeUserDays / span))} active members and ${n(Math.round(t.signups / span))} sign-ups a day`}
      />

      <AdminStatGrid className="lg:grid-cols-5">
        <AdminStat label="Peak visitors" value={n(t.peakVisitors)} hint={`${share(t.visitorsSignedIn, t.visitors)} of visits signed in`} />
        <AdminStat label="Peak account visitors" value={n(t.peakAccountVisitors ?? 0)} hint={`${n(t.accountVisitors ?? 0)} different account holders, ${n(t.accountVisitorsSignedOut ?? 0)} only signed out`} />
        <AdminStat label="Peak active members" value={n(t.peakActiveUsers)} hint={`${n(t.uniqueActiveMembers)} different members active`} />
        <AdminStat label="Peak sign-ups" value={n(t.peakSignups)} hint={`${n(t.signups)} new accounts in ${data.range.days} days`} emphasis="positive" />
        <AdminStat label="Sign-ups that are publishers" value={share(t.signupsByRole.publishers, t.signups)} hint={`${n(t.signupsByRole.publishers)} of ${n(t.signups)}`} />
      </AdminStatGrid>

      <div className="grid gap-6 lg:grid-cols-3">
        <AdminSection title="Sign-ups by method" description="How new accounts were made. Tracking began 5 Dec.">
          <Bars rows={Object.entries(t.signupsByMethod).filter(([, v]) => v > 0).map(([k, v]) => ({ label: METHOD_NAMES[k] || k, value: v }))} />
        </AdminSection>
        <AdminSection title="Where visitors came from" description={data.traffic.since ? `Different visitors since ${data.traffic.since}, from the page-view beacon.` : "No page-view data yet."}>
          <Bars rows={data.traffic.bySource.map((r) => ({ label: r.source, value: r.visitors }))} />
        </AdminSection>
        <AdminSection title="On what device" description="Different visitors, same period.">
          <Bars rows={data.traffic.byDevice.map((r) => ({ label: r.device, value: r.visitors }))} />
        </AdminSection>
      </div>

      <AdminSection title="Day by day, by type" description="Visitors are sessions; account visitors are people with an account who opened UP, signed in or not; active members pass the activity rule; sign-ups are new accounts. Latest first.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Day</th>
                <th className="py-2 pr-3 text-right font-medium">Visitors</th>
                <th className="py-2 pr-3 text-right font-medium">Signed in</th>
                <th className="py-2 pr-3 text-right font-medium">Guests</th>
                <th className="py-2 pr-3 text-right font-medium" title="People with an account who opened UP, signed in or not">Account visitors</th>
                <th className="border-l border-border py-2 pl-3 pr-3 text-right font-medium">Active</th>
                <th className="py-2 pr-3 text-right font-medium">New</th>
                <th className="py-2 pr-3 text-right font-medium">Returning</th>
                <th className="py-2 pr-3 text-right font-medium">Seekers</th>
                <th className="py-2 pr-3 text-right font-medium">Publishers</th>
                <th className="border-l border-border py-2 pl-3 pr-3 text-right font-medium">Sign-ups</th>
                <th className="py-2 pr-3 text-right font-medium">Code</th>
                <th className="py-2 pr-3 text-right font-medium">Password</th>
                <th className="py-2 text-right font-medium">Google</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.date} className="border-b border-border/60 last:border-0">
                  <td className="py-2 pr-3 font-medium tabular-nums text-foreground">{d.date}</td>
                  <td className="py-2 pr-3 text-right font-semibold tabular-nums">{n(d.visitors)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{n(d.visitorsSignedIn)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{n(d.visitorsGuest)}</td>
                  <td className="py-2 pr-3 text-right font-semibold tabular-nums">{n(d.accountVisitors ?? 0)}</td>
                  <td className="border-l border-border py-2 pl-3 pr-3 text-right font-semibold tabular-nums">{n(d.activeUsers)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{n(d.activeNew)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{n(d.activeReturning)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{n(d.activeByRole.seekers)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{n(d.activeByRole.publishers)}</td>
                  <td className="border-l border-border py-2 pl-3 pr-3 text-right font-semibold tabular-nums">{n(d.signups)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{n(d.signupsByMethod.code)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{n(d.signupsByMethod.password)}</td>
                  <td className="py-2 text-right tabular-nums text-muted-foreground">{n(d.signupsByMethod.google + d.signupsByMethod.one_tap)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border text-xs font-semibold">
                <td className="py-2 pr-3">Total</td>
                <td className="py-2 pr-3 text-right tabular-nums">{n(t.visitors)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{n(t.visitorsSignedIn)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{n(t.visitorsGuest)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{n(t.accountVisitors ?? 0)} people</td>
                <td className="border-l border-border py-2 pl-3 pr-3 text-right tabular-nums">{n(t.uniqueActiveMembers)} people</td>
                <td colSpan={4} />
                <td className="border-l border-border py-2 pl-3 pr-3 text-right tabular-nums">{n(t.signups)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{n(t.signupsByMethod.code)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{n(t.signupsByMethod.password)}</td>
                <td className="py-2 text-right tabular-nums">{n(t.signupsByMethod.google + t.signupsByMethod.one_tap)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        {rows.length > 14 ? (
          <button type="button" onClick={() => setAllDays((v) => !v)} className="mt-3 text-sm font-medium text-primary hover:underline">
            {allDays ? "Show the last 14 days" : `Show all ${rows.length} days`}
          </button>
        ) : null}
      </AdminSection>
    </div>
  )
}

const CALL_STYLE: Record<string, string> = {
  positive: "border-emerald-500/40 bg-emerald-500/10",
  negative: "border-red-500/40 bg-red-500/10",
  unclear: "border-border bg-muted/40",
  too_early: "border-border bg-muted/40",
}

/** The media holdout's answer: are flyers, photos and videos worth it for retention? */
export function MediaHoldoutCard({ full = false }: { full?: boolean }) {
  const [data, setData] = useState<MediaHoldout | null>(null)
  useEffect(() => {
    fetchMediaHoldout().then(setData).catch(() => setData(null))
  }, [])
  if (!data) return null
  const until = new Date(data.end).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  const from = new Date(data.start).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v}%`)
  const pv = (p: number | null | undefined) => (p === null || p === undefined ? "" : ` · p = ${p}`)

  return (
    <div className={cn("rounded-xl border p-4", CALL_STYLE[data.verdict?.call || "unclear"])}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">Media test: are flyers, photos and videos worth it?</p>
        <p className="text-xs text-muted-foreground">
          {data.started ? `${from} – ${until} · day ${data.daysIn} of 14 · ${data.holdoutPct}% see no media` : `Starts ${from}`}
        </p>
      </div>
      <p className="mt-1.5 text-sm text-foreground">{data.started ? data.verdict?.text : `The test starts ${from}; the first read comes a day later.`}</p>

      {full && data.started ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Measure</th>
                <th className="py-2 pr-3 text-right font-medium">With media</th>
                <th className="py-2 pr-3 text-right font-medium">No media</th>
                <th className="py-2 text-right font-medium">Difference</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/60">
                <td className="py-2 pr-3 font-semibold">Members in the test</td>
                <td className="py-2 pr-3 text-right tabular-nums">{data.groups?.media.toLocaleString()}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{data.groups?.holdout.toLocaleString()}</td>
                <td />
              </tr>
              <tr className="border-b border-border/60">
                <td className="py-2 pr-3">Back the next day</td>
                <td className="py-2 pr-3 text-right tabular-nums">{pct(data.backNextDay?.a)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{pct(data.backNextDay?.b)}</td>
                <td className="py-2 text-right tabular-nums">{data.backNextDay?.liftPts ?? "—"} pts{pv(data.backNextDay?.p)}</td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="py-2 pr-3 font-semibold">Back within 7 days</td>
                <td className="py-2 pr-3 text-right tabular-nums">{pct(data.backWithin7?.a)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{pct(data.backWithin7?.b)}</td>
                <td className="py-2 text-right tabular-nums">{data.backWithin7?.liftPts ?? "—"} pts{pv(data.backWithin7?.p)}</td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="py-2 pr-3">Visitors in the test</td>
                <td className="py-2 pr-3 text-right tabular-nums">{data.visitors?.groups.media.toLocaleString() ?? "—"}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{data.visitors?.groups.holdout.toLocaleString() ?? "—"}</td>
                <td />
              </tr>
              <tr className="border-b border-border/60">
                <td className="py-2 pr-3">Visitors back the next day</td>
                <td className="py-2 pr-3 text-right tabular-nums">{pct(data.visitors?.backNextDay.a)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{pct(data.visitors?.backNextDay.b)}</td>
                <td className="py-2 text-right tabular-nums">{data.visitors?.backNextDay.liftPts ?? "—"} pts{pv(data.visitors?.backNextDay.p)}</td>
              </tr>
              <tr className="border-b border-border/60">
                <td className="py-2 pr-3">Visitors back within 7 days</td>
                <td className="py-2 pr-3 text-right tabular-nums">{pct(data.visitors?.backWithin7.a)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{pct(data.visitors?.backWithin7.b)}</td>
                <td className="py-2 text-right tabular-nums">{data.visitors?.backWithin7.liftPts ?? "—"} pts{pv(data.visitors?.backWithin7.p)}</td>
              </tr>
              {(["activeDays", "applies", "saves"] as const).map((k) => (
                <tr key={k} className="border-b border-border/60 last:border-0">
                  <td className="py-2 pr-3">{{ activeDays: "Active days per member", applies: "Applies per member", saves: "Saves per member" }[k]}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{data[k]?.a ?? "—"}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{data[k]?.b ?? "—"}</td>
                  <td className="py-2 text-right tabular-nums">{data[k]?.liftPct === null || data[k]?.liftPct === undefined ? "—" : `${data[k]!.liftPct! > 0 ? "+" : ""}${data[k]!.liftPct}%`}{pv(data[k]?.p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">
            A random {data.holdoutPct}% of members (fixed by their account) see text-only Stories, plain feed cards, no flyer on listing pages and pushes without the picture. Same days for both groups, so the difference is the media. The call is made on {data.decidedOn}; p under 0.05 means the difference is unlikely to be chance.
          </p>
        </div>
      ) : (
        <Link href="/dashboard/admin/analytics/stories" className="mt-2 inline-block text-xs font-medium text-primary hover:underline">
          See the full comparison
        </Link>
      )}
    </div>
  )
}
