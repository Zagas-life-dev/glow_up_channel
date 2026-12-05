"use client"

/**
 * Admin: sign-up (tracking list #37-39).
 *
 *   Where people drop out between seeing the form and being verified · email
 *   code vs Google button vs One Tap · how long new members take to do
 *   something that matters
 *
 * Sign-up is passwordless: the emailed code is the verification step.
 */

import { useCallback, useEffect, useState } from "react"
import { RiFlashlightLine, RiMailCheckLine, RiTimerLine, RiUserAddLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { awayTime } from "@/lib/analytics/journey"
import {
  ACTION_LABELS,
  ERROR_LABELS,
  METHOD_LABELS,
  STEP_LABELS,
  fetchSignupReport,
  type FunnelStep,
  type SignupReport,
} from "@/lib/analytics/signup"
import { num, pct } from "@/lib/analytics/traffic"
import { cn } from "@/lib/utils"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "1 year" },
] as const
type Range = (typeof RANGES)[number]["id"]

const ORANGE = "#d95f00"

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

/** One bar per step against the first, single hue; the step's rate from the one before. */
function Bars({ rows }: { rows: { label: string; value: number; share: number | null; note?: string | null }[] }) {
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[9rem_1fr_auto] items-center gap-3" title={`${r.label}: ${num(r.value)}${r.note ? ` (${r.note})` : ""}`}>
          <p className="text-sm text-foreground">{r.label}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${(r.share ?? 0) * 100}%`, background: ORANGE }} />
          </div>
          <p className="w-44 text-right text-sm tabular-nums text-foreground">
            {num(r.value)}
            {r.note ? <span className="ml-1.5 text-xs text-muted-foreground">{r.note}</span> : null}
          </p>
        </div>
      ))}
    </div>
  )
}

const funnelBars = (steps: FunnelStep[]) =>
  steps.map((s, i) => ({
    label: STEP_LABELS[s.step] ?? s.step,
    value: s.visitors,
    share: s.ofStart,
    note: i && s.ofPrevious != null ? `${pct(s.ofPrevious)} of previous` : null,
  }))

const last = (steps: FunnelStep[] | undefined) => steps?.[steps.length - 1]

export default function AdminSignup() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<SignupReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchSignupReport(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load sign-up")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const f = data?.funnel
  const fa = data?.firstAction
  const oneTap = data?.methods.find((m) => m.method === "one_tap")

  return (
    <AdminShell title="Sign-up" description="Where people drop out, which way they sign up, and how soon they do something that matters." onRefresh={load} refreshing={loading} width="wide">
      <div className="space-y-5">
        <AnalyticsTabs />
        <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />

        <AdminStatGrid>
          <AdminStat label="Accounts created" value={data ? num(data.accountsCreated) : "—"} icon={RiUserAddLine} />
          <AdminStat
            label="Form to verified"
            value={f ? pct(last(f.signupPage)?.ofStart ?? null) : "—"}
            hint={f?.medianCodeWaitMs != null ? `Sign-up page · code typically back in ${awayTime(f.medianCodeWaitMs)}` : "Sign-up page, email code"}
            icon={RiMailCheckLine}
          />
          <AdminStat
            label="One Tap sign-ups"
            value={oneTap ? num(oneTap.newAccounts) : "—"}
            hint={oneTap?.offered ? `${pct(oneTap.conversion)} of ${num(oneTap.offered)} offered signed in` : "Not offered yet"}
            icon={RiFlashlightLine}
          />
          <AdminStat
            label="Time to first action"
            value={fa?.medianMs != null ? awayTime(fa.medianMs) : "—"}
            hint={fa ? `Typical new member · ${pct(fa.actedShare)} have done one` : undefined}
            icon={RiTimerLine}
          />
        </AdminStatGrid>

        <AdminSection title="Sign-up page: where people drop out" description="Each visitor counted once at the furthest step they reached. The emailed code is the verification.">
          {loading && !data ? (
            <AdminSkeletonRows rows={5} />
          ) : !f?.signupPage[0]?.visitors ? (
            <AdminEmpty title="Nobody has opened the sign-up form yet" />
          ) : (
            <Bars rows={funnelBars(f.signupPage)} />
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Sign-in page" description="The same code also makes an account for someone new.">
            {!f?.signinPage[0]?.visitors ? <AdminEmpty title="No sign-ins yet" /> : <Bars rows={funnelBars(f.signinPage)} />}
          </AdminSection>
          <AdminSection title="What went wrong" description="Failures by step and reason (an HTTP status, or network).">
            {!f?.errors.length ? (
              <AdminEmpty title="No failures" />
            ) : (
              <Table head={["Step", "Reason", "Times"]} rows={f.errors.map((e) => [ERROR_LABELS[e.step] ?? e.step, <span key="r" className="font-mono text-[12px]">{e.reason}</span>, num(e.count)])} />
            )}
          </AdminSection>
        </div>

        <AdminSection title="Email code vs Google vs One Tap" description="Offered: saw the form (email code), saw the Google button, or got the One Tap prompt. Signed in: any account; new: accounts made that way.">
          {!data?.methods.some((m) => m.offered || m.accounts) ? (
            <AdminEmpty title="No sign-ups yet" />
          ) : (
            <Table
              head={["Method", "Offered", "Signed in", "New accounts", "Signed in of offered", "Share of new"]}
              rows={data.methods.map((m) => [METHOD_LABELS[m.method] ?? m.method, num(m.offered), num(m.accounts), num(m.newAccounts), pct(m.conversion), pct(m.shareOfNew)])}
            />
          )}
        </AdminSection>

        <AdminSection title="Guest sign-up nudge" description="Guests are asked to sign up after 5 listings seen in a day, or straight away when they tap something that needs an account. Signed up: made an account after seeing it.">
          {!data?.nudges || !(data.nudges.seen.shown + data.nudges.engaged.shown) ? (
            <AdminEmpty title="No nudges shown yet" />
          ) : (
            <Table
              head={["Why it showed", "Shown", "Waved away", "Signed up", "Signed up of shown"]}
              rows={(["seen", "engaged"] as const).map((k) => [
                k === "seen" ? "Saw 5 listings" : "Tapped like, save, share…",
                num(data.nudges![k].shown),
                num(data.nudges![k].dismissed),
                num(data.nudges![k].signedUp),
                pct(data.nudges![k].signUpRate),
              ])}
            />
          )}
        </AdminSection>

        <AdminSection
          title="Time to a new member's first real action"
          description="Saving, applying, liking, sharing, or adding to or making a playlist. Only accounts old enough count for each mark."
        >
          {!fa?.newUsers ? (
            <AdminEmpty title="No new accounts in this period" />
          ) : (
            <div className="space-y-6">
              <Bars
                rows={fa.within.map((w) => ({
                  label: `Within ${w.label}`,
                  value: Math.round((w.share ?? 0) * w.eligible),
                  share: w.share,
                  note: w.eligible ? `${pct(w.share)} of ${num(w.eligible)}` : "too early to tell",
                }))}
              />
              {fa.medianOpenMs != null ? (
                <p className="text-xs text-muted-foreground">First listing opened typically {awayTime(fa.medianOpenMs)} after signing up.</p>
              ) : null}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Table head={["First action", "Members", "Share"]} rows={fa.firstActions.map((a) => [ACTION_LABELS[a.action] ?? a.action, num(a.users), pct(a.share)])} />
                <Table
                  head={["Came from", "New", "Acted", "Typical time", "Within 7 days"]}
                  rows={fa.bySource.map((g) => [g.source === "shared link" ? "A shared link" : "Elsewhere", num(g.newUsers), pct(g.actedShare), awayTime(g.medianMs), pct(g.within7d)])}
                />
              </div>
              <Table
                head={["Signed up with", "New", "Acted", "Typical time", "Within 7 days"]}
                rows={fa.byMethod.map((g) => [METHOD_LABELS[g.method] ?? g.method, num(g.newUsers), pct(g.actedShare), awayTime(g.medianMs), pct(g.within7d)])}
              />
            </div>
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
