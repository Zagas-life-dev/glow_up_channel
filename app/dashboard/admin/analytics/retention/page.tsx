"use client"

/**
 * Admin: retention and revenue (tracking list #40-43).
 *
 *   Who comes back on day 1, 7 and 30, by sign-up week and where they came from ·
 *   push and email from sent to came back · people away 14+ days · Work with us
 *   payments from price seen to paid or abandoned
 */

import { useCallback, useEffect, useState } from "react"
import { RiAlarmWarningLine, RiArrowGoBackLine, RiMoneyDollarCircleLine, RiNotification3Line } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { awayTime } from "@/lib/analytics/journey"
import {
  KIND_LABELS,
  METHOD_LABELS,
  STATE_LABELS,
  TRACK_LABELS,
  fetchRetentionReport,
  naira,
  type CohortRow,
  type NotificationRow,
  type RetentionReport,
  type WindowKey,
} from "@/lib/analytics/retention"
import { num, pct } from "@/lib/analytics/traffic"
import { cn } from "@/lib/utils"

const RANGES = [
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "1 year" },
] as const
type Range = (typeof RANGES)[number]["id"]

const ORANGE = "#d95f00"
const plural = (n: number, word: string) => `${num(n)} ${n === 1 ? word.replace(/s$/, "") : word}`
const WINDOW_KEYS: WindowKey[] = ["d1", "d7", "d30"]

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

function Bars({ rows }: { rows: { label: string; value: string; share: number | null; note?: string | null }[] }) {
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[9rem_1fr_auto] items-center gap-3" title={`${r.label}: ${r.value}${r.note ? ` (${r.note})` : ""}`}>
          <p className="text-sm text-foreground">{r.label}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${Math.min(1, r.share ?? 0) * 100}%`, background: ORANGE }} />
          </div>
          <p className="w-48 text-right text-sm tabular-nums text-foreground">
            {r.value}
            {r.note ? <span className="ml-1.5 text-xs text-muted-foreground">{r.note}</span> : null}
          </p>
        </div>
      ))}
    </div>
  )
}

/** A return rate, shaded by how high it is (one hue), or "too new" when nobody can answer yet. */
function RateCell({ row, k }: { row: CohortRow; k: WindowKey }) {
  const rate = row[`${k}Rate` as const]
  const eligible = row[`${k}Eligible` as const]
  if (!eligible) return <span className="text-xs text-muted-foreground">too new</span>
  return (
    <span
      className="inline-block min-w-[3.5rem] rounded-md px-2 py-0.5 text-right"
      style={{ background: `color-mix(in srgb, ${ORANGE} ${Math.round((rate ?? 0) * 70)}%, transparent)` }}
      title={`${num(row[k])} of ${num(eligible)} came back`}
    >
      {pct(rate)}
    </span>
  )
}

const cohortCells = (row: CohortRow) => WINDOW_KEYS.map((k) => <RateCell key={k} row={row} k={k} />)
const weekLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
const shortDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—")

function notificationBars(c: NotificationRow) {
  return [
    { label: "Sent", value: num(c.sent), share: c.sent ? 1 : 0 },
    { label: "Opened", value: num(c.opened), share: c.openRate, note: pct(c.openRate) },
    { label: "Clicked", value: num(c.clicked), share: c.clickRate, note: pct(c.clickRate) },
    { label: "Came back in 24h", value: num(c.returned), share: c.returnRate, note: pct(c.returnRate) },
  ]
}

export default function AdminRetention() {
  const [range, setRange] = useState<Range>("90")
  const [data, setData] = useState<RetentionReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchRetentionReport(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load retention")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const r = data?.retention
  const push = data?.notifications.channels.find((c) => c.channel === "push")
  const email = data?.notifications.channels.find((c) => c.channel === "email")
  const risk = data?.atRisk
  const pay = data?.payments

  return (
    <AdminShell title="Retention" description="Who comes back, what brings them back, who is slipping away, and who pays." onRefresh={load} refreshing={loading} width="wide">
      <div className="space-y-5">
        <AnalyticsTabs />
        <SegmentedTabs items={RANGES.map((x) => ({ id: x.id, label: x.label }))} value={range} onChange={setRange} />

        <AdminStatGrid>
          <AdminStat
            label="Back within a week"
            value={r?.overall ? pct(r.overall.d7Rate) : "—"}
            hint={r?.overall ? `Day 1: ${pct(r.overall.d1Rate)} · Day 30: ${pct(r.overall.d30Rate)}` : "New members in this period"}
            icon={RiArrowGoBackLine}
          />
          <AdminStat
            label="Push that brought people back"
            value={push ? pct(push.returnRate) : "—"}
            hint={email ? `Email: ${pct(email.returnRate)} · opened ${pct(email.openRate)}` : undefined}
            icon={RiNotification3Line}
          />
          <AdminStat
            label="At risk now"
            value={risk ? num(risk.total) : "—"}
            hint={risk?.flaggedInWindow ? `${pct(risk.cameBackRate)} of ${num(risk.flaggedInWindow)} flagged came back` : `Away ${risk?.rule.afterDays ?? 14}+ days`}
            icon={RiAlarmWarningLine}
          />
          <AdminStat
            label="Paid"
            value={pay ? naira(pay.revenueNg) : "—"}
            hint={pay ? `${plural(pay.paid, "orders")} · ${num(pay.abandoned)} abandoned (${naira(pay.abandonedNg)})` : undefined}
            icon={RiMoneyDollarCircleLine}
          />
        </AdminStatGrid>

        <AdminSection
          title="Who comes back"
          description="Signed-in visits after the sign-up day. Day 1 is the next day, day 7 any day in the second week, day 30 any day 30-59 days in. Members too new to answer are left out."
        >
          {loading && !data ? (
            <AdminSkeletonRows rows={6} />
          ) : !r?.users ? (
            <AdminEmpty title="No new members in this period" />
          ) : (
            <div className="space-y-6">
              <Table head={["Signed up week of", "Members", "Day 1", "Day 7", "Day 30"]} rows={r.byWeek.map((w) => [weekLabel(w.week), num(w.users), ...cohortCells(w)])} />
              <Table head={["First came from", "Members", "Day 1", "Day 7", "Day 30"]} rows={r.bySource.map((s) => [s.source, num(s.users), ...cohortCells(s)])} />
            </div>
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Push notifications" description="Opening a push is the click. Came back: any signed-in visit within 24 hours of sending.">
            {!push?.sent ? <AdminEmpty title="No pushes sent in this period" /> : <Bars rows={notificationBars(push)} />}
          </AdminSection>
          <AdminSection title="Email" description="Opens are a rough guide: some mail apps open every email. Clicks and coming back are firmer.">
            {!email?.sent ? <AdminEmpty title="No emails sent in this period" /> : <Bars rows={notificationBars(email)} />}
          </AdminSection>
        </div>

        <AdminSection title="By kind of message" description="The notification log keeps 90 days, so longer ranges show the last 90.">
          {!data?.notifications.byKind.length ? (
            <AdminEmpty title="Nothing sent yet" />
          ) : (
            <Table
              head={["Message", "Channel", "Sent", "Opened", "Clicked", "Came back", "Typical time to open"]}
              rows={data.notifications.byKind.map((k) => [
                KIND_LABELS[k.kind ?? "other"] ?? k.kind,
                k.channel === "push" ? "Push" : "Email",
                num(k.sent),
                pct(k.openRate),
                pct(k.clickRate),
                pct(k.returnRate),
                awayTime(k.medianOpenMs),
              ])}
            />
          )}
        </AdminSection>

        <AdminSection
          title="People slipping away"
          description={`Signed-in members who used UP on at least ${risk?.rule.minActiveDays ?? 2} days and have not been back for ${risk?.rule.afterDays ?? 14}+. Checked once a day; the flag clears when they return. Most engaged first.`}
        >
          {!risk?.total ? (
            <AdminEmpty title={risk?.lastFlaggedAt ? "Nobody is at risk right now" : "Not checked yet: the daily job has not run"} />
          ) : (
            <div className="space-y-6">
              <Bars rows={risk.bands.map((b) => ({ label: b.label, value: num(b.users), share: risk.total ? b.users / risk.total : 0 }))} />
              {risk.winback && (
                <Table
                  head={["Win-back emails", "Sent", "Members reached", "Came back", "Came back %"]}
                  rows={[[
                    `${risk.winback.perWeek} a week (Mon + Thu)`,
                    num(risk.winback.sent),
                    num(risk.winback.reached),
                    num(risk.winback.cameBack),
                    risk.winback.cameBackRate == null ? "—" : `${risk.winback.cameBackRate}%`,
                  ]]}
                />
              )}
              <Table
                head={["Member", "Email", "Days away", "Active days before", "Last seen", "Joined"]}
                rows={risk.people.map((p) => [
                  <span key="n" data-private>{p.name}</span>,
                  <span key="e" data-private className="font-mono text-[12px]">{p.email ?? "—"}</span>,
                  num(p.daysAway ?? 0),
                  num(p.activeDays ?? 0),
                  shortDate(p.lastSeenAt),
                  shortDate(p.joined),
                ])}
              />
            </div>
          )}
        </AdminSection>

        <AdminSection title="Work with us payments" description="Saw the price and pressed pay: visitors. Reached Paystack and paid: orders. Abandoned: unpaid after a day.">
          {!pay?.steps[0]?.count && !pay?.steps[2]?.count ? (
            <AdminEmpty title="No paid orders started in this period" />
          ) : (
            <div className="space-y-6">
              <Bars
                rows={pay.steps.map((s, i) => ({
                  label: s.label,
                  value: plural(s.count, s.unit),
                  share: s.ofFirst ?? (s.count ? 1 : 0),
                  note: i && s.ofPrevious != null ? `${pct(s.ofPrevious)} of previous` : null,
                }))}
              />
              <p className="text-xs text-muted-foreground">
                {num(pay.stillOpen)} still open (under a day) · {pct(pay.abandonRate)} abandoned · {num(pay.cameBackUnpaid)} came back from Paystack unpaid ·{" "}
                {num(pay.resumeOffered)} offered their unpaid order again{pay.medianTimeToPayMs != null ? ` · paid typically ${awayTime(pay.medianTimeToPayMs)} after starting` : ""}
              </p>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Table
                  head={["How they paid", "Paid", "Amount", "Tried, failed"]}
                  rows={pay.methods.map((m) => [METHOD_LABELS[m.method] ?? m.method, num(m.paid), naira(m.amountNg), num(m.failed)])}
                />
                <Table head={["Came back unpaid because", "Times"]} rows={pay.unpaidStates.map((s) => [STATE_LABELS[s.state] ?? s.state, num(s.count)])} />
              </div>
              <Table
                head={["What for", "Orders", "Paid", "Abandoned", "Paid share", "Amount"]}
                rows={pay.byTrack.map((t) => [TRACK_LABELS[t.track] ?? t.track, num(t.orders), num(t.paid), num(t.abandoned), pct(t.paidRate), naira(t.amountNg)])}
              />
              <p className="text-xs text-muted-foreground">
                Paystack only tells us the method for payments that were finished or that people came back from. Someone who closes the Paystack page shows as &quot;Not known&quot;.
              </p>
            </div>
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
