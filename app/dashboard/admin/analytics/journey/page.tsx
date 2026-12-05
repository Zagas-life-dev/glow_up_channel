"use client"

/**
 * Admin: from a listing to the other site and back (tracking list #28-31).
 *
 *   Opened -> saved -> apply clicked -> came back · saves never opened again and
 *   the "still interested?" reminder · clicks out per site and organisation ·
 *   visits to listings that had already closed
 */

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { RiArrowGoBackLine, RiBookmarkLine, RiExternalLinkLine, RiTimeLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { TYPE_LABEL, TYPE_PATH } from "@/lib/analytics/discovery"
import { STATE_LABELS, awayTime, fetchJourneyReport, type JourneyReport } from "@/lib/analytics/journey"
import { SURVEY_WHO, answerLabel, fetchSurveyReport, surveyQuestion, type SurveyReport } from "@/lib/analytics/surveys"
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

function ListingLink({ contentType, contentId, title }: { contentType: string; contentId: string; title?: string }) {
  const path = TYPE_PATH[contentType]
  return path ? (
    <Link href={`/${path}/${contentId}`} className="hover:underline">{title || "Untitled"}</Link>
  ) : (
    <span>{title || "Untitled"}</span>
  )
}

/** The four steps as bars against the first, single hue; each step's rate from the one before. */
function FunnelBars({ row }: { row: JourneyReport["funnel"]["totals"] }) {
  const steps = [
    { label: "Opened a listing", value: row.opened, note: null as string | null },
    { label: "Saved it", value: row.saved, note: row.saveRate != null ? `${pct(row.saveRate)} of opens` : null },
    { label: "Clicked apply", value: row.applyClicks, note: row.applyRate != null ? `${pct(row.applyRate)} of opens` : null },
    { label: "Came back to UP", value: row.returned, note: row.returnRate != null ? `${pct(row.returnRate)} of apply clicks` : null },
  ]
  const top = Math.max(1, row.opened)
  return (
    <div className="space-y-3">
      {steps.map((s) => (
        <div key={s.label} className="grid grid-cols-[9rem_1fr_auto] items-center gap-3" title={`${s.label}: ${num(s.value)}${s.note ? ` (${s.note})` : ""}`}>
          <p className="text-sm text-foreground">{s.label}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, (s.value / top) * 100)}%`, background: ORANGE }} />
          </div>
          <p className="w-40 text-right text-sm tabular-nums text-foreground">
            {num(s.value)}
            {s.note ? <span className="ml-1.5 text-xs text-muted-foreground">{s.note}</span> : null}
          </p>
        </div>
      ))}
    </div>
  )
}

export default function AdminJourney() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<JourneyReport | null>(null)
  const [surveys, setSurveys] = useState<SurveyReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [journey, survey] = await Promise.all([fetchJourneyReport(Number(range)), fetchSurveyReport(Number(range)).catch(() => null)])
      setData(journey)
      setSurveys(survey)
    } catch (error: any) {
      toast.error(error?.message || "Failed to load journey")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const f = data?.funnel
  const u = data?.unopened
  const p = data?.partners
  const e = data?.expired

  return (
    <AdminShell
      title="Journey"
      description="From a listing to the other site and back: saves, apply clicks, returns, partners and closed listings."
      onRefresh={load}
      refreshing={loading}
      width="wide"
    >
      <div className="space-y-5">
        <AnalyticsTabs />
        <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />

        <AdminStatGrid>
          <AdminStat
            label="Opens that led to apply"
            value={f ? pct(f.totals.applyRate) : "—"}
            hint={f ? `${num(f.totals.applyClicks)} apply clicks from ${num(f.totals.opened)} opens` : undefined}
            icon={RiExternalLinkLine}
          />
          <AdminStat
            label="Came back after applying"
            value={f ? pct(f.totals.returnRate) : "—"}
            hint={f && f.medianAwayMs != null ? `Typically away ${awayTime(f.medianAwayMs)}` : "Counted within a day of leaving"}
            icon={RiArrowGoBackLine}
          />
          <AdminStat
            label="Saves never opened again"
            value={u ? pct(u.share) : "—"}
            hint={u ? `${num(u.neverReopened)} of ${num(u.saves)} saves older than ${u.afterDays} days` : undefined}
            icon={RiBookmarkLine}
            emphasis={u && (u.share ?? 0) > 0.6 ? "attention" : "none"}
          />
          <AdminStat
            label="Visits to closed listings"
            value={e ? pct(e.share) : "—"}
            hint={e ? `${num(e.expiredVisits)} of ${num(e.listingVisits)} listing visits` : undefined}
            icon={RiTimeLine}
            emphasis={e && (e.share ?? 0) > 0.2 ? "attention" : "none"}
          />
        </AdminStatGrid>

        <AdminSection
          title="Opened, saved, applied, came back"
          description="Each person and listing counted once. Saves are members only; apply clicks and returns include guests. Came back: UP opened again within a day."
        >
          {loading && !data ? (
            <AdminSkeletonRows rows={4} />
          ) : !f?.totals.opened && !f?.totals.applyClicks ? (
            <AdminEmpty title="No listing visits yet" />
          ) : (
            <div className="space-y-6">
              <FunnelBars row={f.totals} />
              <Table
                head={["Content type", "Opened", "Saved", "Apply clicks", "Apply rate", "Came back"]}
                rows={f.byType.map((r) => [TYPE_LABEL[r.contentType] ?? r.contentType, num(r.opened), num(r.saved), num(r.applyClicks), pct(r.applyRate), pct(r.returnRate)])}
              />
            </div>
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection
            title="Saved and forgotten"
            description={
              u
                ? `Saves at least ${u.afterDays} days old that were never opened again. "Still interested?" reminders: ${num(u.reminders.sent)} sent, ${pct(u.reminders.openRate)} opened.`
                : "Saves never opened again."
            }
          >
            {!u?.top.length ? (
              <AdminEmpty title="Nothing forgotten yet" />
            ) : (
              <Table head={["Listing", "Saves never reopened"]} rows={u.top.map((r) => [<ListingLink key="l" {...r} />, num(r.saves)])} />
            )}
          </AdminSection>
          <AdminSection title="Forgotten saves by type" description="Share of saves never opened again.">
            {!u?.byType.length ? (
              <AdminEmpty title="No saves yet" />
            ) : (
              <Table
                head={["Content type", "Saves", "Never reopened", "Share"]}
                rows={u.byType.map((r) => [TYPE_LABEL[r.contentType] ?? r.contentType, num(r.saves), num(r.neverReopened), pct(r.share)])}
              />
            )}
          </AdminSection>
        </div>

        <AdminSection title="Clicks out, by site" description="Every link off UP, by where it went. Only the site is recorded, never the full address.">
          {!p?.hosts.length ? (
            <AdminEmpty title="No clicks out yet" />
          ) : (
            <Table
              head={["Site", "Clicks", "Apply clicks", "People", "Listings", "Came back"]}
              rows={p.hosts.map((h) => [h.host, num(h.clicks), num(h.applyClicks), num(h.people), num(h.listings), pct(h.returnRate)])}
            />
          )}
        </AdminSection>

        <AdminSection title="Partners: opens to apply clicks" description="Per organisation behind the listings: how many people opened them, and how many clicked apply.">
          {!p?.organisations.length ? (
            <AdminEmpty title="No apply clicks yet" />
          ) : (
            <Table
              head={["Organisation", "Listings", "Opened", "Apply clicks", "Click-through"]}
              rows={p.organisations.map((o) => [o.organisation, num(o.listings), num(o.opened), num(o.applyClicks), pct(o.clickThrough)])}
            />
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection
            title="Closed listings people still visit"
            description={e && e.stayedShare != null ? `${pct(e.stayedShare)} of these visits went on to another page on UP.` : "Closed, taken down or removed by the time of the visit."}
          >
            {!e?.top.length ? (
              <AdminEmpty title="No visits to closed listings" />
            ) : (
              <Table
                head={["Listing", "State", "Visits", "Mostly from"]}
                rows={e.top.map((r) => [<ListingLink key="l" {...r} />, STATE_LABELS[r.state] ?? r.state, num(r.visits), r.topSource])}
              />
            )}
          </AdminSection>
          <AdminSection title="Where those visits come from" description="Search engines and old shares keep sending people to closed listings.">
            {!e?.bySource.length ? (
              <AdminEmpty title="No visits to closed listings" />
            ) : (
              <Table head={["Source", "Kind", "Visits", "Share"]} rows={e.bySource.map((s) => [s.source, s.medium, num(s.visits), pct(s.share)])} />
            )}
          </AdminSection>
        </div>

        <AdminSection
          title="After an apply: one quick question"
          description="Asked in a small card after an apply, at most once every two days per person. Members are asked how it went; visitors not signed in are asked whether they applied."
        >
          {!surveys?.surveys.some((x) => x.shown) ? (
            <AdminEmpty title="No answers yet" />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {surveys.surveys.map((x) => (
                <div key={x.survey} className="space-y-3" data-survey-report={x.survey}>
                  <div>
                    <p className="text-sm font-bold text-foreground">{surveyQuestion(x.survey)}</p>
                    <p className="text-xs text-muted-foreground">
                      {SURVEY_WHO[x.survey]} · asked {num(x.shown)} · {pct(x.responseRate)} answered
                    </p>
                  </div>
                  {x.answers.map((a) => (
                    <div key={a.answer} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3" title={`${answerLabel(x.survey, a.answer)}: ${num(a.count)}`}>
                      <p className="truncate text-sm">{answerLabel(x.survey, a.answer)}</p>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-[#d95f00]" style={{ width: `${(a.share ?? 0) * 100}%` }} />
                      </div>
                      <p className="w-20 text-right text-sm tabular-nums">
                        {num(a.count)} <span className="text-xs text-muted-foreground">{pct(a.share)}</span>
                      </p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </AdminSection>

        <AdminSection title="Apply pages people struggle with" description="Listings where people said applying was hard, or that they couldn't apply: check the link and the form.">
          {!surveys?.troubleListings.length ? (
            <AdminEmpty title="No complaints yet" />
          ) : (
            <Table
              head={["Listing", "Answers", "Hard", "Couldn't apply", "Share with trouble"]}
              rows={surveys.troubleListings.map((r) => [
                <ListingLink key="l" contentType={r.contentType} contentId={r.contentId} title={r.title} />,
                num(r.answers),
                num(r.hard),
                num(r.couldnt),
                pct(r.troubleShare),
              ])}
            />
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
