"use client"

/**
 * Admin: where people heard about UP.
 *
 * From onboarding's last step. Exact counts per source, the pages and videos
 * people pasted (most-mentioned first), and what they typed for "Other" and
 * "Who told you?". Unlike Demographics nothing is folded into Other, so the
 * first few answers show up straight away.
 */

import { useCallback, useEffect, useState } from "react"
import { RiExternalLinkLine, RiLinksLine, RiMegaphoneLine, RiQuestionAnswerLine, RiUserAddLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { fetchHeardFromReport, type HeardFromReport } from "@/lib/analytics/heard-from"
import { heardFromLabel } from "@/lib/heard-from"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "1 year" },
] as const

type Range = (typeof RANGES)[number]["id"]

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" })

/** Answers per day across the window, as plain bars. */
function DailyBars({ daily }: { daily: HeardFromReport["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.count))
  return (
    <div>
      <div className="flex h-28 items-end gap-[2px]" role="img" aria-label="Answers per day">
        {daily.map((d) => (
          <div
            key={d.date}
            title={`${shortDate(d.date)}: ${d.count}`}
            className="min-w-[2px] flex-1 rounded-t-sm"
            style={{ height: `${Math.max(d.count ? 6 : 2, (d.count / max) * 100)}%`, background: d.count ? "#d95f00" : "var(--muted)" }}
          />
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

export default function AdminSources() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<HeardFromReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchHeardFromReport(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load sources")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const totals = data?.totals
  const inWindow = totals?.answeredInWindow ?? 0
  const answeredSources = (data?.sources ?? []).filter((s) => s.total > 0)
  const top = answeredSources.find((s) => s.inWindow > 0)
  const windowTotal = (data?.sources ?? []).reduce((sum, s) => sum + s.inWindow, 0)
  const days = `last ${range === "365" ? "year" : `${range} days`}`

  return (
    <AdminShell
      title="Sources"
      description="Where people heard about UP, from the last question of onboarding."
      onRefresh={load}
      refreshing={loading}
      width="wide"
    >
      <div className="space-y-5">
        <AnalyticsTabs />

        <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />

        <AdminStatGrid>
          <AdminStat
            label="Answers in window"
            value={inWindow.toLocaleString()}
            hint={`${(totals?.answered ?? 0).toLocaleString()} all time`}
            icon={RiQuestionAnswerLine}
          />
          <AdminStat
            label="Answer rate"
            value={`${pct(inWindow, totals?.signupsInWindow ?? 0)}%`}
            hint={`of ${(totals?.signupsInWindow ?? 0).toLocaleString()} sign-ups in the ${days}`}
            icon={RiUserAddLine}
          />
          <AdminStat
            label="Top source"
            value={top ? top.name : "—"}
            hint={top ? `${top.inWindow.toLocaleString()} people (${pct(top.inWindow, windowTotal)}%)` : "No answers in window yet"}
            icon={RiMegaphoneLine}
            emphasis="positive"
          />
          <AdminStat
            label="Links shared"
            value={(data?.links.length ?? 0).toLocaleString()}
            hint="Distinct pages and videos people pasted"
            icon={RiLinksLine}
          />
        </AdminStatGrid>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="By source" description={`People per source in the ${days}. All-time count on the right.`}>
            {loading && !data ? (
              <AdminSkeletonRows rows={6} />
            ) : answeredSources.length === 0 ? (
              <AdminEmpty title="No answers yet" description="New sign-ups answer this at the end of onboarding." />
            ) : (
              <div className="space-y-4">
                {answeredSources.map((row) => {
                  const share = pct(row.inWindow, windowTotal)
                  return (
                    <div key={row.key}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm text-foreground">
                          {row.name}
                          {row.withLink ? (
                            <span className="ml-1 text-xs text-muted-foreground">· {row.withLink} with link</span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                          {row.inWindow.toLocaleString()} <span className="text-xs">({share}%)</span>
                          <span className="ml-2 text-xs">· {row.total.toLocaleString()} all time</span>
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: `${share}%`, background: "#d95f00" }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </AdminSection>

          <AdminSection title="Answers per day" description={`How many people answered each day in the ${days}.`}>
            {loading && !data ? <AdminSkeletonRows rows={3} /> : <DailyBars daily={data?.daily ?? []} />}
          </AdminSection>
        </div>

        <AdminSection
          title="Pages and videos"
          description="The links people pasted, most-mentioned first. The same video pasted twice counts once."
        >
          {loading && !data ? (
            <AdminSkeletonRows rows={4} />
          ) : !data || data.links.length === 0 ? (
            <AdminEmpty title="No links yet" description="People who pick a social app can paste the page or video." />
          ) : (
            <ul className="divide-y divide-border">
              {data.links.map((row) => (
                <li key={`${row.source}-${row.link}`} className="flex items-center gap-3 py-2.5">
                  <span className="w-24 shrink-0 text-xs font-semibold text-muted-foreground">{heardFromLabel(row.source)}</span>
                  {row.href ? (
                    <a
                      href={row.href}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="flex min-w-0 flex-1 items-center gap-1 text-sm text-primary hover:underline"
                    >
                      <span className="truncate">{row.link}</span>
                      <RiExternalLinkLine className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    </a>
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground">{row.link}</span>
                  )}
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                    {row.inWindow.toLocaleString()}
                    <span className="ml-1 text-xs">· {row.total.toLocaleString()} all time</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection title="In their own words" description='What people typed for "Other" and "Who told you?".'>
          {loading && !data ? (
            <AdminSkeletonRows rows={3} />
          ) : !data || data.details.length === 0 ? (
            <AdminEmpty title="Nothing typed yet" />
          ) : (
            <ul className="divide-y divide-border">
              {data.details.map((row) => (
                <li key={`${row.source}-${row.text}`} className="flex items-center gap-3 py-2.5">
                  <span className="w-24 shrink-0 text-xs font-semibold text-muted-foreground">{heardFromLabel(row.source)}</span>
                  <span className="min-w-0 flex-1 text-sm text-foreground">{row.text}</span>
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{row.total.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
