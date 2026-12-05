"use client"

/**
 * Admin: site traffic (tracking list #18–22).
 *
 *   Visitors and sessions per day, week or month, and where sessions come from
 *   Entry and exit pages · page-to-page steps · busiest hours · page speed
 *
 * A visitor is one browser (the anonymous `up_vid` id); a session ends after 30
 * idle minutes or when someone comes back from a new source. Hours are the
 * visitor's own local time. Speed is real visitors' page loads (Core Web Vitals).
 */

import { useCallback, useEffect, useState } from "react"
import { RiFileList3Line, RiFlashlightLine, RiTimeLine, RiUserLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { DOW, MEDIUM_LABELS, fetchTrafficReport, ms, num, pct, rating, type Period, type Speed, type TrafficReport } from "@/lib/analytics/traffic"
import { cn } from "@/lib/utils"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "1 year" },
] as const
type Range = (typeof RANGES)[number]["id"]

const GRAINS = [
  { id: "day", label: "Daily" },
  { id: "week", label: "Weekly" },
  { id: "month", label: "Monthly" },
] as const
type Grain = (typeof GRAINS)[number]["id"]

const ORANGE = "#d95f00"

const periodLabel = (p: string, grain: Grain) => {
  if (grain === "month") return new Date(`${p}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" })
  const d = new Date(`${p}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" })
  return grain === "week" ? `Week of ${d}` : d
}

function VisitorsChart({ rows, grain }: { rows: Period[]; grain: Grain }) {
  if (!rows.length) return <AdminEmpty title="No visits yet" description="Page views appear here as people browse." />
  const max = Math.max(1, ...rows.map((r) => r.visitors))
  return (
    <div>
      <div className="flex h-44 items-end gap-[2px]" role="img" aria-label={`Unique visitors per ${grain}`}>
        {rows.map((r) => (
          <div
            key={r.period}
            className="group relative flex h-full min-w-[3px] max-w-12 flex-1 items-end"
            title={`${periodLabel(r.period, grain)}: ${num(r.visitors)} visitors · ${num(r.sessions)} sessions · ${num(r.views)} page views`}
          >
            <div className="w-full rounded-t-[4px] transition-opacity group-hover:opacity-80" style={{ height: `${Math.max(2, (r.visitors / max) * 100)}%`, background: ORANGE }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
        <span>{periodLabel(rows[0].period, grain)}</span>
        {rows.length > 1 ? <span>{periodLabel(rows[rows.length - 1].period, grain)}</span> : null}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Bar height: unique visitors. Hover a bar for sessions and page views.</p>
    </div>
  )
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, background: ORANGE }} />
    </div>
  )
}

/** `mono`: the first column holds page paths, set in the code font. */
function Table({ head, rows, mono = false }: { head: string[]; rows: React.ReactNode[][]; mono?: boolean }) {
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
                <td key={j} className={cn("py-2.5", j === 0 ? cn("max-w-[18rem] truncate", mono && "font-mono text-[13px]") : "whitespace-nowrap pl-3 text-right tabular-nums")}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Weekday × hour, one hue light→dark by page views. */
function Heatmap({ cells }: { cells: TrafficReport["heatmap"] }) {
  const grid = new Map(cells.map((c) => [`${c.dow}:${c.hour}`, c]))
  const max = Math.max(1, ...cells.map((c) => c.views))
  const order = [1, 2, 3, 4, 5, 6, 0]
  return (
    <div className="overflow-x-auto">
      <div className="inline-grid min-w-full gap-[2px]" style={{ gridTemplateColumns: "2.5rem repeat(24, minmax(14px, 1fr))" }} role="img" aria-label="Page views by weekday and hour, visitor's local time">
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center text-[10px] text-muted-foreground">{h % 3 === 0 ? h : ""}</span>
        ))}
        {order.map((d) => (
          <div key={d} className="contents">
            <span className="pr-1 text-xs leading-[18px] text-muted-foreground">{DOW[d]}</span>
            {Array.from({ length: 24 }, (_, h) => {
              const c = grid.get(`${d}:${h}`)
              const v = c?.views ?? 0
              return (
                <span
                  key={h}
                  className="h-[18px] rounded-[3px]"
                  style={{ background: v ? `rgba(217,95,0,${0.12 + 0.88 * (v / max)})` : "var(--muted)" }}
                  title={`${DOW[d]} ${String(h).padStart(2, "0")}:00: ${num(v)} page views · ${num(c?.sessions ?? 0)} sessions`}
                />
              )
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span>Fewer</span>
        {[0.15, 0.4, 0.65, 0.9].map((a) => (
          <i key={a} className="h-2.5 w-4 rounded-sm" style={{ background: `rgba(217,95,0,${a})` }} />
        ))}
        <span>More page views</span>
      </div>
    </div>
  )
}

const RATING_CLASS = {
  good: "text-emerald-700 dark:text-emerald-400",
  needs: "text-amber-700 dark:text-amber-400",
  poor: "text-red-700 dark:text-red-400",
}
const RATING_WORD = { good: "good", needs: "needs work", poor: "poor" }

function Vital({ metric, v }: { metric: "lcp" | "inp" | "cls" | "fcp" | "ttfb"; v: number | null }) {
  const r = rating(metric, v)
  const text = metric === "cls" ? (v == null ? "—" : v.toFixed(2)) : ms(v)
  return (
    <span className={r ? RATING_CLASS[r] : undefined} title={r ? RATING_WORD[r] : undefined}>
      {text}
      {r ? <span className="sr-only"> ({RATING_WORD[r]})</span> : null}
    </span>
  )
}

function speedRow(label: string, s: Speed) {
  return [
    label,
    num(s.samples),
    <Vital key="lcp" metric="lcp" v={s.lcp.p75} />,
    <Vital key="fcp" metric="fcp" v={s.fcp.p75} />,
    <Vital key="ttfb" metric="ttfb" v={s.ttfb.p75} />,
    <Vital key="inp" metric="inp" v={s.inp.p75} />,
    pct(s.goodLcpShare),
  ]
}
const SPEED_HEAD = ["", "Loads", "Main content (LCP)", "First paint (FCP)", "Server (TTFB)", "Tap response (INP)", "Fast loads"]

const DEVICE_LABELS: Record<string, string> = { mobile: "Phone", tablet: "Tablet", desktop: "Computer" }
const NET_LABELS: Record<string, string> = { "4g": "4G or Wi-Fi", "3g": "3G", "2g": "2G", "slow-2g": "Slow 2G", unknown: "Not reported (iPhone)" }

export default function AdminTraffic() {
  const [range, setRange] = useState<Range>("30")
  const [grain, setGrain] = useState<Grain>("day")
  const [data, setData] = useState<TrafficReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchTrafficReport(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load traffic")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const t = data?.totals
  const s = data?.speed.overall
  const maxMedium = Math.max(0, ...(data?.byMedium ?? []).map((m) => m.sessions))
  const busiestHour = data ? [...data.byHour].sort((a, b) => b.views - a.views)[0] : null
  const busiestDay = data ? [...data.byDow].sort((a, b) => b.views - a.views)[0] : null

  return (
    <AdminShell title="Traffic" description="Visitors, sources, pages, busy hours and page speed." onRefresh={load} refreshing={loading} width="wide">
      <div className="space-y-5">
        <AnalyticsTabs />
        <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />

        <AdminStatGrid>
          <AdminStat label="Visitors" value={t ? num(t.visitors) : "—"} hint={t ? `${num(t.signedInVisitors)} signed in` : undefined} icon={RiUserLine} />
          <AdminStat label="Sessions" value={t ? num(t.sessions) : "—"} hint={t ? `${t.pagesPerSession.toFixed(1)} pages per session` : undefined} icon={RiFileList3Line} />
          <AdminStat
            label="Busiest time"
            value={busiestHour && busiestHour.views ? `${String(busiestHour.hour).padStart(2, "0")}:00` : "—"}
            hint={busiestDay && busiestDay.views ? `Busiest day: ${DOW[busiestDay.dow]} · local time` : undefined}
            icon={RiTimeLine}
          />
          <AdminStat
            label="Main content loads in"
            value={s ? ms(s.lcp.p75) : "—"}
            hint={s && s.samples ? `75% of ${num(s.samples)} loads · ${pct(s.goodLcpShare)} under 2.5 s` : "No speed reports yet"}
            icon={RiFlashlightLine}
            emphasis={s && rating("lcp", s.lcp.p75) === "poor" ? "attention" : "none"}
          />
        </AdminStatGrid>

        <AdminSection
          title="Visitors over time"
          description="Each period counts a visitor once, however many days they came."
          actions={<SegmentedTabs items={GRAINS.map((g) => ({ id: g.id, label: g.label }))} value={grain} onChange={setGrain} />}
        >
          {loading && !data ? <AdminSkeletonRows rows={3} /> : <VisitorsChart rows={data?.series[grain] ?? []} grain={grain} />}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_2fr]">
          <AdminSection title="Where sessions come from" description="Grouped by kind of source.">
            {!data?.byMedium.length ? (
              <AdminEmpty title="No sessions yet" />
            ) : (
              <div className="space-y-3">
                {data.byMedium.map((m) => (
                  <div key={m.medium}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{MEDIUM_LABELS[m.medium] ?? m.medium}</span>
                      <span className="tabular-nums text-muted-foreground">{num(m.sessions)}</span>
                    </div>
                    <Bar value={m.sessions} max={maxMedium} />
                  </div>
                ))}
              </div>
            )}
          </AdminSection>
          <AdminSection title="Top sources" description="Bounce: sessions that saw only one page.">
            {!data?.bySource.length ? (
              <AdminEmpty title="No sessions yet" />
            ) : (
              <Table
                head={["Source", "Kind", "Sessions", "Visitors", "Pages", "Bounce"]}
                rows={data.bySource.map((r) => [r.source, MEDIUM_LABELS[r.medium] ?? r.medium, num(r.sessions), num(r.visitors), num(r.views), pct(r.bounceRate)])}
              />
            )}
          </AdminSection>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Entry pages" description="The first page of each session.">
            {!data?.entryPages.length ? (
              <AdminEmpty title="No sessions yet" />
            ) : (
              <Table mono head={["Page", "Entries", "Bounce"]} rows={data.entryPages.map((r) => [r.page, num(r.entries), pct(r.bounceRate)])} />
            )}
          </AdminSection>
          <AdminSection title="Exit pages" description="The last page of each session. Exit rate: exits ÷ views of that page.">
            {!data?.exitPages.length ? (
              <AdminEmpty title="No sessions yet" />
            ) : (
              <Table mono head={["Page", "Exits", "Exit rate"]} rows={data.exitPages.map((r) => [r.page, num(r.exits), pct(r.exitRate)])} />
            )}
          </AdminSection>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Common next pages" description="Where people go from each page.">
            {!data?.steps.length ? (
              <AdminEmpty title="No page-to-page steps yet" />
            ) : (
              <Table mono head={["From → to", "Times"]} rows={data.steps.map((r) => [`${r.from} → ${r.to}`, num(r.count)])} />
            )}
          </AdminSection>
          <AdminSection title="Common journeys" description="The first three pages of sessions that saw more than one.">
            {!data?.journeys.length ? (
              <AdminEmpty title="No multi-page sessions yet" />
            ) : (
              <Table mono head={["Journey", "Sessions"]} rows={data.journeys.map((r) => [r.path, num(r.count)])} />
            )}
          </AdminSection>
        </div>

        <AdminSection title="When people visit" description="Page views by weekday and hour, in each visitor's own local time.">
          {loading && !data ? <AdminSkeletonRows rows={4} /> : !data?.heatmap.length ? <AdminEmpty title="No visits yet" /> : <Heatmap cells={data.heatmap} />}
        </AdminSection>

        <AdminSection
          title="Page speed"
          description="Real visitors' page loads, 75th percentile (3 in 4 loads are this fast or faster). Green is good, amber needs work, red is poor, by Google's lines."
        >
          {!s?.samples ? (
            <AdminEmpty title="No speed reports yet" description="Each page load reports its speed when the visitor leaves or after 15 seconds." />
          ) : (
            <div className="space-y-6">
              <Table head={["Device", ...SPEED_HEAD.slice(1)]} rows={data!.speed.byDevice.map((r) => speedRow(DEVICE_LABELS[r.device] ?? r.device, r))} />
              <Table head={["Network", ...SPEED_HEAD.slice(1)]} rows={data!.speed.byNetwork.map((r) => speedRow(NET_LABELS[r.net] ?? r.net, r))} />
              {data!.speed.slowestPages.length ? (
                <Table mono head={["Slowest pages", ...SPEED_HEAD.slice(1)]} rows={data!.speed.slowestPages.map((r) => speedRow(r.tpl, r))} />
              ) : null}
            </div>
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
