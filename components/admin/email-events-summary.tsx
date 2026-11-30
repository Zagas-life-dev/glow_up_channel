"use client"

/**
 * Email: the six Resend webhook events (delivered, opened, clicked, bounced,
 * complained, suppressed) for the last 7 days, plus the guardrail verdict.
 * Its own section on the analytics overview; the Email tab has the detail.
 */

import { useEffect, useState } from "react"
import Link from "next/link"

import { AdminSection, AdminSkeletonStats, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { fetchDeliverability, pct, type DeliverabilityReport } from "@/lib/email/deliverability"
import { cn } from "@/lib/utils"

/** The six event tiles, shared by the overview section and the Email tab. */
export function EmailEventTiles({ health }: { health: DeliverabilityReport["health"] }) {
  const t = health.totals
  const over = (rate: number, limit: number) => (rate > limit ? "attention" : "none")
  return (
    <AdminStatGrid className="lg:grid-cols-3 xl:grid-cols-6">
      <AdminStat label="Delivered" value={t.delivered.toLocaleString()} hint={`of ${t.sent.toLocaleString()} sent`} />
      <AdminStat label="Opened" value={t.opened.toLocaleString()} hint={`${pct(health.openRate, 1)} of delivered`} />
      <AdminStat label="Clicked" value={t.clicked.toLocaleString()} hint={`${pct(health.clickRate, 1)} of delivered`} />
      <AdminStat
        label="Bounced"
        value={t.bounced.toLocaleString()}
        hint={`${pct(health.bounceRate)} · ${t.hardBounced} hard`}
        emphasis={over(health.bounceRate, health.limits.bounceRate)}
      />
      <AdminStat
        label="Marked as spam"
        value={t.complained.toLocaleString()}
        hint={`${pct(health.spamRate, 3)} of delivered`}
        emphasis={over(health.spamRate, health.limits.spamRate)}
      />
      <AdminStat label="Suppressed" value={t.suppressed.toLocaleString()} hint="Blocked: on the suppression list" />
    </AdminStatGrid>
  )
}

export function EmailEventsSummary() {
  const [data, setData] = useState<DeliverabilityReport | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    fetchDeliverability(14)
      .then(setData)
      .catch(() => setFailed(true))
  }, [])

  const h = data?.health
  const verdict = !h
    ? null
    : h.status === "ok"
      ? { text: `Healthy · cap ${h.weeklyCap.effective}/week`, tone: "text-emerald-600 dark:text-emerald-400" }
      : h.status === "tripped"
        ? { text: `Stop scaling · ${h.reasons.join("; ")}`, tone: "text-red-600 dark:text-red-400" }
        : { text: `Waiting for webhook data · cap ${h.weeklyCap.base}/week`, tone: "text-amber-600 dark:text-amber-400" }

  return (
    <AdminSection
      title="Email"
      description="Resend webhook events, last 7 days."
      actions={
        <Link href="/dashboard/admin/analytics/email" className="text-xs font-medium text-primary hover:underline">
          View all
        </Link>
      }
    >
      {failed ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Could not load email stats.</p>
      ) : !h ? (
        <AdminSkeletonStats count={6} />
      ) : (
        <div className="space-y-3">
          {verdict ? <p className={cn("text-sm font-medium", verdict.tone)}>{verdict.text}</p> : null}
          <EmailEventTiles health={h} />
        </div>
      )}
    </AdminSection>
  )
}
