"use client"

/**
 * Admin User flow summary: "Where do people drop off?"
 *
 * One path in four stages (becoming a member, finding a listing, applying,
 * after applying), the findings worth acting on first, and the problem lists
 * behind them. Built from the sign-up, discovery, journey and survey reports;
 * each block links to its detail tab.
 */

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { Kpi } from "@/components/admin/kpi"
import { Bars, DetailLink, Findings, StepBars, Table } from "@/components/admin/report-parts"
import { AdminSection, AdminSkeletonRows, AdminSkeletonStats } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { fetchDiscoveryReport, type DiscoveryReport } from "@/lib/analytics/discovery"
import { flowFindings, reasonLabel, signupCompletion } from "@/lib/analytics/flow"
import { fetchJourneyReport, type JourneyReport } from "@/lib/analytics/journey"
import { ERROR_LABELS, STEP_LABELS, fetchSignupReport, type SignupReport } from "@/lib/analytics/signup"
import { answerLabel, fetchSurveyReport, surveyQuestion, type SurveyReport } from "@/lib/analytics/surveys"
import { num, pct } from "@/lib/analytics/traffic"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
] as const
type Range = (typeof RANGES)[number]["id"]

const A = "/dashboard/admin/analytics"
const value = <T,>(r: PromiseSettledResult<T>) => (r.status === "fulfilled" ? r.value : null)

type Data = { signup: SignupReport | null; discovery: DiscoveryReport | null; journey: JourneyReport | null; surveys: SurveyReport | null }

function Stage({ n, title, sub, href, linkLabel, children }: { n: number; title: string; sub: string; href: string; linkLabel: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4" data-stage={n}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{n}</span>
          <div>
            <p className="text-sm font-semibold text-foreground">{title}</p>
            <p className="text-xs text-muted-foreground">{sub}</p>
          </div>
        </div>
        <DetailLink href={href}>{linkLabel}</DetailLink>
      </div>
      {children}
    </div>
  )
}

export default function AdminUserFlow() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<Data>({ signup: null, discovery: null, journey: null, surveys: null })
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const days = Number(range)
    const r = await Promise.allSettled([fetchSignupReport(days), fetchDiscoveryReport(days), fetchJourneyReport(days), fetchSurveyReport(days)])
    const next = { signup: value(r[0]), discovery: value(r[1]), journey: value(r[2]), surveys: value(r[3]) }
    if (!next.signup && !next.journey) toast.error("Could not load the user flow")
    setData(next)
    setLoading(false)
  }, [range])

  useEffect(() => {
    void load()
  }, [load])

  const { signup, discovery, journey, surveys } = data
  const findings = flowFindings(data)
  const week = signup?.firstAction.within.find((w) => w.label === "7 days")
  const cards = discovery?.cards.totals
  const jf = journey?.funnel.totals
  const afterSurveys = (surveys?.surveys ?? []).filter((s) => s.answered > 0 && s.survey !== "apply_blocker")

  return (
    <AdminShell
      title="User flow"
      description="The path from first visit to applying, and where people stop."
      onRefresh={load}
      refreshing={loading}
      width="wide"
      actions={<SegmentedTabs items={RANGES.map((x) => ({ id: x.id, label: x.label }))} value={range} onChange={(id) => setRange(id as Range)} />}
    >
      <AnalyticsTabs className="mb-6" />

      <div className="space-y-6">
        <section aria-label="Headline numbers">
          {loading && !signup ? (
            <AdminSkeletonStats count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label="Finish signing up" value={pct(signup ? signupCompletion(signup.funnel.all) : null)} explain="Of people who saw the sign-up form." href={`${A}/signup`} />
              <Kpi label="New members active in week 1" value={pct(week?.share)} explain={week?.eligible ? `Saved, applied or shared within 7 days (of ${num(week.eligible)}).` : "Nobody old enough yet."} href={`${A}/signup`} />
              <Kpi label="Open a card they see" value={pct(cards?.ctr)} explain={cards ? `${num(cards.clicks)} opens of ${num(cards.impressions)} cards seen.` : "Listing cards in feeds and search."} href={`${A}/discovery`} />
              <Kpi label="Apply after opening" value={pct(jf?.applyRate)} explain={jf ? `${num(jf.applyClicks)} apply clicks from ${num(jf.opened)} opens.` : "Apply clicks ÷ listing opens."} href={`${A}/journey`} />
            </div>
          )}
        </section>

        <AdminSection title="What to fix first" description="The biggest drops and problems in this period, worst first.">
          {loading && !signup ? <AdminSkeletonRows rows={3} /> : <Findings items={findings} />}
        </AdminSection>

        <AdminSection title="The path, step by step" description="Bars show how many of the stage's first step got this far. The % is how many of the step before went on; red when fewer than half.">
          <div className="grid gap-4 lg:grid-cols-2">
            <Stage n={1} title="Becoming a member" sub="Different visitors at each step of the sign-up form." href={`${A}/signup`} linkLabel="Sign-up">
              {signup ? <StepBars steps={signup.funnel.all.map((s) => ({ label: STEP_LABELS[s.step] ?? s.step, people: s.visitors }))} /> : <AdminSkeletonRows rows={4} />}
            </Stage>
            <Stage n={2} title="Finding a listing" sub="Cards seen and opened, in feeds, search and playlists." href={`${A}/discovery`} linkLabel="Finding listings">
              {discovery ? (
                <div className="space-y-4">
                  <StepBars
                    unit="times"
                    steps={[
                      { label: "Cards seen", people: discovery.cards.totals.impressions },
                      { label: "Cards opened", people: discovery.cards.totals.clicks },
                    ]}
                  />
                  <p className="text-xs text-muted-foreground">
                    {num(discovery.search.searches)} searches; {pct(discovery.search.zeroRate)} found nothing, {pct(discovery.search.clickRate)} led to an opened result.
                  </p>
                </div>
              ) : (
                <AdminSkeletonRows rows={3} />
              )}
            </Stage>
            <Stage n={3} title="Applying" sub="From opening a listing to clicking apply and coming back." href={`${A}/journey`} linkLabel="Applying">
              {jf ? (
                <StepBars
                  unit="times"
                  steps={[
                    { label: "Opened a listing", people: jf.opened },
                    { label: "Clicked apply", people: jf.applyClicks },
                    { label: "Came back to UP", people: jf.returned },
                  ]}
                />
              ) : (
                <AdminSkeletonRows rows={3} />
              )}
            </Stage>
            <Stage n={4} title="After applying" sub="One-question surveys after an apply." href={`${A}/journey`} linkLabel="Applying">
              {surveys ? (
                afterSurveys.length ? (
                  <div className="space-y-4">
                    {afterSurveys.map((s) => (
                      <div key={s.survey}>
                        <p className="mb-2 text-xs font-medium text-foreground">
                          {surveyQuestion(s.survey)} <span className="font-normal text-muted-foreground">({num(s.answered)} answers, {pct(s.responseRate)} answered)</span>
                        </p>
                        <Bars rows={s.answers.map((a) => ({ label: answerLabel(s.survey, a.answer), value: num(a.count), share: a.share, note: pct(a.share) }))} labelWidth="8rem" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No survey answers in this period.</p>
                )
              ) : (
                <AdminSkeletonRows rows={3} />
              )}
            </Stage>
          </div>
        </AdminSection>

        <div className="grid gap-6 lg:grid-cols-2">
          <AdminSection title="Sign-up problems" description="Errors people hit while signing up or in." actions={<DetailLink href={`${A}/signup`}>Sign-up</DetailLink>}>
            {signup ? (
              <Table
                head={["What went wrong", "Why", "Times"]}
                rows={[...signup.funnel.errors].sort((a, b) => b.count - a.count).slice(0, 6).map((e) => [ERROR_LABELS[e.step] ?? e.step, reasonLabel(e.reason), num(e.count)])}
                empty="No sign-up errors in this period."
              />
            ) : (
              <AdminSkeletonRows rows={3} />
            )}
          </AdminSection>

          <AdminSection title="Searches that find nothing" description="What people looked for and UP could not show." actions={<DetailLink href={`${A}/discovery`}>Finding listings</DetailLink>}>
            {discovery ? (
              <Table head={["Search", "Times"]} rows={discovery.search.zeroResultQueries.slice(0, 6).map((q) => [`"${q.q}"`, num(q.searches)])} empty="Every search found something." />
            ) : (
              <AdminSkeletonRows rows={3} />
            )}
          </AdminSection>

          <AdminSection title="Listings people struggle with" description="Said it was hard to apply, or that they couldn't." actions={<DetailLink href={`${A}/journey`}>Applying</DetailLink>}>
            {surveys ? (
              <Table
                head={["Listing", "Trouble", "Answers"]}
                rows={surveys.troubleListings.slice(0, 6).map((t) => [t.title, `${num(t.trouble)} (${pct(t.troubleShare)})`, num(t.answers)])}
                empty="No listing stands out."
              />
            ) : (
              <AdminSkeletonRows rows={3} />
            )}
          </AdminSection>

          <AdminSection title="Dead ends" description="Visits to closed or removed listings, and saves never opened again." actions={<DetailLink href={`${A}/journey`}>Applying</DetailLink>}>
            {journey ? (
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xl font-semibold tabular-nums text-foreground">{pct(journey.expired.share)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">of listing visits hit a closed listing ({num(journey.expired.expiredVisits)})</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xl font-semibold tabular-nums text-foreground">{pct(journey.unopened.share)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">of saves never opened again after {journey.unopened.afterDays} days</p>
                </div>
              </div>
            ) : (
              <AdminSkeletonRows rows={2} />
            )}
          </AdminSection>
        </div>
      </div>
    </AdminShell>
  )
}
