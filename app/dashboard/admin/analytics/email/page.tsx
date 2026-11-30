"use client"

/**
 * Admin: is it safe to send more email?
 *
 * Bounce rate and spam rate over the last 7 days decide it. Over 2% bounce or
 * 0.1% spam, the backend holds the weekly marketing cap at 2 and freezes
 * campaign ramps; with too little feedback it holds too. Below that, the cap is
 * the raised one (3 a week).
 */

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { EmailEventTiles } from "@/components/admin/email-events-summary"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminSection, AdminSkeletonStats, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { fetchDeliverability, pct, type DeliverabilityReport } from "@/lib/email/deliverability"
import { cn } from "@/lib/utils"

const WINDOWS = [14, 30, 90]

const SUPPRESSION_NAMES: Record<string, string> = {
  bounced: "Hard bounced",
  complained: "Marked as spam",
  resend_suppressed: "Suppressed by Resend",
}

function StatusBanner({ data }: { data: DeliverabilityReport }) {
  const h = data.health
  const tone =
    h.status === "ok"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
      : h.status === "tripped"
        ? "border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-300"
        : "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-300"
  const title =
    h.status === "ok"
      ? `Safe to scale: cap is ${h.weeklyCap.effective} marketing emails a week`
      : h.status === "tripped"
        ? `Stop scaling: cap held at ${h.weeklyCap.base} a week`
        : `Not enough feedback: cap held at ${h.weeklyCap.base} a week`
  const body =
    h.status === "ok"
      ? `Last ${h.windowDays} days: bounce ${pct(h.bounceRate)} (limit ${pct(h.limits.bounceRate)}), spam ${pct(h.spamRate, 3)} (limit ${pct(h.limits.spamRate, 3)}).`
      : h.status === "tripped"
        ? `${h.reasons.join("; ")}. Campaign ramps are frozen until this clears.`
        : h.webhookConfigured
          ? `Fewer than ${h.limits.minSample} delivery outcomes in the last ${h.windowDays} days.`
          : "The Resend webhook is not configured (RESEND_WEBHOOK_SECRET is unset), so no bounces or complaints are coming in."
  return (
    <div role="status" className={cn("rounded-xl border px-4 py-3", tone)}>
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-0.5 text-xs opacity-90">{body}</p>
    </div>
  )
}

function RateCell({ rate, limit, digits = 2 }: { rate: number; limit?: number; digits?: number }) {
  const over = limit !== undefined && rate > limit
  return <td className={cn("px-3 py-2 text-right tabular-nums", over && "font-semibold text-red-600 dark:text-red-400")}>{pct(rate, digits)}</td>
}

export default function EmailDeliverabilityPage() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState<DeliverabilityReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchDeliverability(days))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load email deliverability")
    } finally {
      setLoading(false)
    }
  }, [days])

  useEffect(() => {
    load()
  }, [load])

  const h = data?.health
  const daily = data ? [...data.daily].reverse().filter((d) => d.sent || d.attempted) : []

  return (
    <AdminShell
      title="Email"
      description="Bounce and spam rates, and whether it is safe to send more."
      onRefresh={load}
      refreshing={loading}
      width="wide"
    >
      <div className="space-y-5">
        <AnalyticsTabs />

        <div className="flex gap-1" role="group" aria-label="Window">
          {WINDOWS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={cn(
                "h-9 rounded-lg px-3 text-sm font-medium",
                d === days ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
              )}
            >
              Last {d} days
            </button>
          ))}
        </div>

        {loading && !data ? <AdminSkeletonStats /> : null}

        {data && h ? (
          <>
            <StatusBanner data={data} />

            <AdminSection title="Webhook events" description={`Last ${h.windowDays} days, from Resend: delivered, opened, clicked, bounced, marked as spam, suppressed.`}>
              <EmailEventTiles health={h} />
            </AdminSection>

            <AdminSection title={`Last ${h.windowDays} days`} description="Bounce rate = bounced / (delivered + bounced). Spam rate = complaints / delivered.">
              <AdminStatGrid>
                <AdminStat
                  label="Bounce rate"
                  value={pct(h.bounceRate)}
                  hint={`${h.totals.bounced} bounced (${h.totals.hardBounced} hard) · limit ${pct(h.limits.bounceRate)}`}
                  emphasis={h.bounceRate > h.limits.bounceRate ? "attention" : "none"}
                />
                <AdminStat
                  label="Spam rate"
                  value={pct(h.spamRate, 3)}
                  hint={`${h.totals.complained} complaints · limit ${pct(h.limits.spamRate, 3)}`}
                  emphasis={h.spamRate > h.limits.spamRate ? "attention" : "none"}
                />
                <AdminStat label="Delivered" value={h.totals.delivered.toLocaleString()} hint={`${h.totals.sent.toLocaleString()} sent by UP`} />
                <AdminStat
                  label="Weekly marketing cap"
                  value={`${h.weeklyCap.effective} / week`}
                  hint={h.canScale ? "Raised: rates are healthy" : `Held at ${h.weeklyCap.base} until safe`}
                  emphasis={h.canScale ? "positive" : "attention"}
                />
              </AdminStatGrid>
              <p className="mt-3 text-xs text-muted-foreground">
                Opens and clicks only arrive when open and click tracking are switched on for the sending domain in Resend. Gmail reports spam
                complaints only in aggregate (Postmaster Tools), so the spam rate here undercounts Gmail readers.
              </p>
            </AdminSection>

            <AdminSection title="By week" description="Monday to Sunday, UTC.">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Week of</th>
                      <th className="px-3 py-2 text-right font-medium">Sent</th>
                      <th className="px-3 py-2 text-right font-medium">Delivered</th>
                      <th className="px-3 py-2 text-right font-medium">Opened</th>
                      <th className="px-3 py-2 text-right font-medium">Clicked</th>
                      <th className="px-3 py-2 text-right font-medium">Bounced</th>
                      <th className="px-3 py-2 text-right font-medium">Complaints</th>
                      <th className="px-3 py-2 text-right font-medium">Bounce rate</th>
                      <th className="px-3 py-2 text-right font-medium">Spam rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...data.weekly].reverse().map((w) => (
                      <tr key={w.week} className="border-t border-border">
                        <td className="px-3 py-2">{w.week}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{w.sent.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{w.delivered.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{w.opened.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{w.clicked.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{w.bounced}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{w.complained}</td>
                        <RateCell rate={w.bounceRate} limit={h.limits.bounceRate} />
                        <RateCell rate={w.spamRate} limit={h.limits.spamRate} digits={3} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </AdminSection>

            <AdminSection title="By day" description="UTC days with any email.">
              {daily.length === 0 ? (
                <p className="text-sm text-muted-foreground">No email events recorded in this window yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Day</th>
                        <th className="px-3 py-2 text-right font-medium">Sent</th>
                        <th className="px-3 py-2 text-right font-medium">Delivered</th>
                        <th className="px-3 py-2 text-right font-medium">Opened</th>
                        <th className="px-3 py-2 text-right font-medium">Clicked</th>
                      <th className="px-3 py-2 text-right font-medium">Opened</th>
                      <th className="px-3 py-2 text-right font-medium">Clicked</th>
                        <th className="px-3 py-2 text-right font-medium">Bounced</th>
                        <th className="px-3 py-2 text-right font-medium">Complaints</th>
                        <th className="px-3 py-2 text-right font-medium">Bounce rate</th>
                        <th className="px-3 py-2 text-right font-medium">Spam rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {daily.map((d) => (
                        <tr key={d.day} className="border-t border-border">
                          <td className="px-3 py-2">{d.day}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{d.sent.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{d.delivered.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{d.opened.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{d.clicked.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{d.bounced}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{d.complained}</td>
                          <RateCell rate={d.bounceRate} limit={h.limits.bounceRate} />
                          <RateCell rate={d.spamRate} limit={h.limits.spamRate} digits={3} />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AdminSection>

            <AdminSection title="Suppression list" description="Never mailed again. Soft bounces (mailbox full) are counted but not suppressed.">
              {Object.keys(data.suppressions).length === 0 ? (
                <p className="text-sm text-muted-foreground">No suppressed addresses.</p>
              ) : (
                <AdminStatGrid>
                  {Object.entries(data.suppressions).map(([reason, n]) => (
                    <AdminStat key={reason} label={SUPPRESSION_NAMES[reason] ?? reason} value={n.toLocaleString()} />
                  ))}
                </AdminStatGrid>
              )}
            </AdminSection>
          </>
        ) : null}
      </div>
    </AdminShell>
  )
}
