"use client"

/**
 * Admin analytics Overview: "Is UP healthy right now?"
 *
 * Read top to bottom: what needs a look, the five headline numbers against the
 * period before, where people drop off between visiting and applying, the daily
 * trend, how visits start, and where to go for more. Data from
 * /api/analytics/health (services/healthAnalyticsService.js).
 */

import { MediaHoldoutCard, OverviewTrendsSection } from "@/components/admin/overview-trends"
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
  RiAlarmWarningLine,
  RiArrowRightLine,
  RiCheckboxCircleLine,
  RiErrorWarningLine,
} from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { ANALYTICS_SECTIONS } from "@/components/admin/analytics-sections"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { Kpi } from "@/components/admin/kpi"
import { SmallTrend } from "@/components/admin/small-trend"
import { AdminSection, AdminSkeletonStats } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import {
  biggestDrop,
  countChange,
  fetchHealth,
  rateChange,
  reopenAlert,
  resolveAlert,
  stepRate,
  type HealthReport,
} from "@/lib/analytics/health"
import { MEDIUM_LABELS, num, pct } from "@/lib/analytics/traffic"
import { cn } from "@/lib/utils"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
] as const
type Range = (typeof RANGES)[number]["id"]

const ORANGE = "#d95f00"

function Alerts({ alerts: given, onChanged }: { alerts: HealthReport["alerts"]; onChanged: () => void }) {
  const [hidden, setHidden] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const alerts = given.filter((a) => !a.key || !hidden.includes(a.key))

  const markFixed = async (a: HealthReport["alerts"][number]) => {
    if (!a.key) return
    const key = a.key
    setBusy(key)
    try {
      await resolveAlert(key, a.title)
      setHidden((h) => [...h, key])
      toast.success("Marked fixed. It comes back by itself if it happens again.", {
        action: {
          label: "Undo",
          onClick: () => {
            void reopenAlert(key)
              .then(() => {
                setHidden((h) => h.filter((k) => k !== key))
                onChanged()
              })
              .catch(() => toast.error("Could not undo that."))
          },
        },
      })
    } catch {
      toast.error("Could not mark it fixed. Try again.")
    } finally {
      setBusy(null)
    }
  }

  if (!alerts.length) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4" data-alerts="clear">
        <RiCheckboxCircleLine className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden />
        <p className="text-sm text-foreground">All clear. Nothing needs a look right now.</p>
      </div>
    )
  }
  return (
    <ul className="space-y-2" data-alerts={alerts.length}>
      {alerts.map((a, i) => (
        <li key={a.key ?? `${a.kind}-${i}`} className="flex items-stretch gap-2">
          <Link
            href={a.href}
            data-alert={a.kind}
            className="flex min-w-0 flex-1 items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/40"
          >
            {a.level === "serious" ? (
              <RiErrorWarningLine className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-label="Serious" />
            ) : (
              <RiAlarmWarningLine className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-label="Worth a look" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">{a.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{a.detail}</p>
            </div>
            <RiArrowRightLine className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
          {a.key && (
            <button
              type="button"
              onClick={() => void markFixed(a)}
              disabled={busy === a.key}
              data-alert-fix={a.key}
              title="Fixed it? Hide this until it happens again."
              className="shrink-0 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted/40 disabled:opacity-50"
            >
              {busy === a.key ? "…" : "Mark fixed"}
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

function Funnel({ funnel }: { funnel: HealthReport["funnel"] }) {
  const top = funnel[0]?.people || 0
  const drop = biggestDrop(funnel)
  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        {funnel.map((step, i) => {
          const share = top ? step.people / top : 0
          const fromPrev = i ? stepRate(step.people, funnel[i - 1].people) : null
          return (
            <li
              key={step.key}
              data-step={step.key}
              className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 sm:grid-cols-[11rem_1fr_9rem]"
              title={`${step.label}: ${num(step.people)} ${step.people === 1 ? "person" : "people"}`}
            >
              <p className="text-sm text-foreground">{step.label}</p>
              <div className="h-3 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: `${Math.max(share * 100, step.people ? 1 : 0)}%`, background: ORANGE }} />
              </div>
              <p className="text-right text-sm tabular-nums text-foreground">
                {num(step.people)}
                {i ? <span className="ml-1.5 text-xs text-muted-foreground">{pct(fromPrev)} of step before</span> : null}
              </p>
            </li>
          )
        })}
      </ol>
      {drop && drop.lost > 0 ? (
        <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm text-foreground" data-biggest-drop>
          Biggest drop: <span className="font-medium">{drop.from}</span> to <span className="font-medium">{drop.to}</span>. Only{" "}
          {pct(drop.rate)} go on ({num(drop.lost)} {drop.lost === 1 ? "person stops" : "people stop"} here).
        </p>
      ) : null}
    </div>
  )
}

function Sources({ sources }: { sources: HealthReport["sources"] }) {
  if (!sources.length) return <p className="text-sm text-muted-foreground">No visits in this period yet.</p>
  return (
    <div className="space-y-3">
      {sources.slice(0, 6).map((s) => (
        <div key={s.medium} className="grid grid-cols-[7rem_1fr_6rem] items-center gap-3" title={`${MEDIUM_LABELS[s.medium] ?? s.medium}: ${num(s.sessions)} visits`}>
          <p className="text-sm text-foreground">{MEDIUM_LABELS[s.medium] ?? s.medium}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${(s.share ?? 0) * 100}%`, background: ORANGE }} />
          </div>
          <p className="text-right text-sm tabular-nums text-foreground">
            {pct(s.share)} <span className="text-xs text-muted-foreground">{num(s.sessions)}</span>
          </p>
        </div>
      ))}
    </div>
  )
}

export default function AdminAnalyticsOverview() {
  const [range, setRange] = useState<Range>("7")
  const [data, setData] = useState<HealthReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchHealth(Number(range)))
    } catch (err) {
      console.error("Overview failed:", err)
      toast.error("Could not load the overview")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    void load()
  }, [load])

  const period = range === "7" ? "the week before" : `the ${range} days before`
  const c = data?.kpis.current
  const p = data?.kpis.previous
  const total = (k: "visitors" | "signups" | "applies") => num((data?.series ?? []).reduce((s, d) => s + d[k], 0))

  return (
    <AdminShell
      title="Analytics"
      description="How UP is doing, and where to look next."
      onRefresh={load}
      refreshing={loading}
      width="wide"
      actions={<SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={(id) => setRange(id as Range)} />}
    >
      <AnalyticsTabs className="mb-6" />

      <div className="space-y-6">
        <AdminSection title="Needs a look" description="Problems found in this period, worst first. Each one links to the detail.">
          {loading && !data ? <AdminSkeletonStats count={2} /> : <Alerts alerts={data?.alerts ?? []} onChanged={load} />}
        </AdminSection>

        <section aria-label="Headline numbers">
          {loading && !data ? (
            <AdminSkeletonStats count={6} />
          ) : c && p ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <Kpi label="Visitors" value={num(c.visitors)} change={countChange(c.visitors, p.visitors)} period={period} explain="Different people who opened UP." href="/dashboard/admin/analytics/traffic" />
              <Kpi
                label="Account visitors"
                value={num(c.accountVisitors ?? 0)}
                change={countChange(c.accountVisitors ?? 0, p.accountVisitors ?? 0)}
                period={period}
                explain={`People with an account who opened UP${c.accountVisitorsSignedOut ? `; ${num(c.accountVisitorsSignedOut)} without signing in` : ""}.`}
                href="/dashboard/admin/analytics/traffic"
              />
              <Kpi label="Sign-ups" value={num(c.signups)} change={countChange(c.signups, p.signups)} period={period} explain="New accounts made." href="/dashboard/admin/analytics/signup" />
              <Kpi label="Apply clicks" value={num(c.applies)} change={countChange(c.applies, p.applies)} period={period} explain={`By ${num(c.appliers)} ${c.appliers === 1 ? "person" : "people"}.`} href="/dashboard/admin/analytics/journey" />
              <Kpi
                label="Came back in week 2"
                value={pct(c.d7)}
                change={rateChange(c.d7, p.d7)}
                period={period}
                explain={c.d7Cohort ? `Of ${num(c.d7Cohort)} who signed up 7-13 days ago.` : "Nobody signed up 7-13 days ago."}
                href="/dashboard/admin/analytics/retention"
              />
              <Kpi label="Members gone quiet" value={num(c.atRisk ?? 0)} change={{ text: `${num(c.atRiskNew ?? 0)} new in this period`, tone: (c.atRiskNew ?? 0) > 0 ? "bad" : "flat" }} period="" explain="Away 14+ days after using UP." href="/dashboard/admin/analytics/retention" />
            </div>
          ) : null}
        </section>

        <MediaHoldoutCard />

        <AdminSection
          title="Visitors, active members and sign-ups"
          description="The day-by-day chart and table, split by type: who visited, who was active, how people joined."
        >
          <OverviewTrendsSection days={Number(range)} />
        </AdminSection>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <AdminSection
            title="From visit to outcome"
            description="Different people at each step in this period."
            actions={<Link href="/dashboard/admin/analytics/flow" className="text-xs font-medium text-primary hover:underline">See the full flow</Link>}
          >
            {data ? <Funnel funnel={data.funnel} /> : <AdminSkeletonStats count={2} />}
          </AdminSection>
          <AdminSection
            title="How visits start"
            description="Where each visit came from."
            actions={<Link href="/dashboard/admin/analytics/growth" className="text-xs font-medium text-primary hover:underline">See growth</Link>}
          >
            {data ? <Sources sources={data.sources} /> : <AdminSkeletonStats count={2} />}
          </AdminSection>
        </div>

        <AdminSection title="Day by day" description="Each chart has its own scale, so small numbers stay readable.">
          {data ? (
            <div className="grid gap-3 md:grid-cols-3">
              <SmallTrend title="Visitors" total={total("visitors")} data={data.series} dataKey="visitors" />
              <SmallTrend title="Sign-ups" total={total("signups")} data={data.series} dataKey="signups" />
              <SmallTrend title="Apply clicks" total={total("applies")} data={data.series} dataKey="applies" />
            </div>
          ) : (
            <AdminSkeletonStats count={3} />
          )}
        </AdminSection>

        <AdminSection title="Go deeper">
          <div className="grid gap-3 sm:grid-cols-2">
            {ANALYTICS_SECTIONS.filter((s) => s.key !== "overview" && s.key !== "users").map((s) => (
              <Link key={s.key} href={s.href} className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40">
                <p className="flex items-center justify-between text-sm font-semibold text-foreground">
                  {s.label}
                  <RiArrowRightLine className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{s.question}</p>
                <p className="mt-2 text-xs text-muted-foreground">{s.pages.map((pg) => pg.label).join(" · ")}</p>
              </Link>
            ))}
          </div>
        </AdminSection>
      </div>
    </AdminShell>
  )
}
