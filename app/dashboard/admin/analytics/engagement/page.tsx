"use client";

/**
 * Admin Engagement summary: "Do people come back, and what do they use?"
 *
 * Coming back (week-2 return by sign-up week and by channel), what brings them
 * back (notifications, email health), and what they use (listings, playlists,
 * Stories, sharing). Built from the retention, email, interactions, listings and
 * playlists reports; each block links to its detail tab.
 */

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin/admin-shell";
import { AnalyticsTabs } from "@/components/admin/analytics-tabs";
import { Kpi } from "@/components/admin/kpi";
import {
  Bars,
  DetailLink,
  Findings,
  Table,
} from "@/components/admin/report-parts";
import {
  AdminSection,
  AdminSkeletonRows,
  AdminSkeletonStats,
} from "@/components/admin/ui";
import { SegmentedTabs } from "@/components/provider/provider-ui";
import {
  MIN_PEOPLE,
  engagementFindings,
  notificationReturn,
} from "@/lib/analytics/engagement";
import {
  fetchInteractionsReport,
  type InteractionsReport,
} from "@/lib/analytics/interactions";
import { CONTENT_TYPE_LABELS } from "@/lib/analytics/listing-analytics";
import {
  fetchListingOverview,
  type ListingOverview,
} from "@/lib/analytics/listing-overview";
import {
  fetchPlaylistOverview,
  type PlaylistOverview,
} from "@/lib/analytics/playlists";
import {
  KIND_LABELS,
  fetchRetentionReport,
  type RetentionReport,
} from "@/lib/analytics/retention";
import { num, pct } from "@/lib/analytics/traffic";
import {
  fetchDeliverability,
  type DeliverabilityReport,
} from "@/lib/email/deliverability";

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
] as const;
type Range = (typeof RANGES)[number]["id"];

const A = "/dashboard/admin/analytics";
const value = <T,>(r: PromiseSettledResult<T>) =>
  r.status === "fulfilled" ? r.value : null;
/** Week-2 return needs sign-ups at least two weeks old, so the cohort never looks back less than 30 days. */
const cohortDays = (days: number) => Math.max(days, 30);
const pct1 = (r: number | null | undefined) =>
  r == null ? "—" : `${(r * 100).toFixed(r > 0 && r < 0.1 ? 1 : 0)}%`;

type Data = {
  retention: RetentionReport | null;
  email: DeliverabilityReport | null;
  interactions: InteractionsReport | null;
  listings: ListingOverview | null;
  playlists: PlaylistOverview | null;
};

function Usage({
  title,
  href,
  linkLabel,
  rows,
}: {
  title: string;
  href: string;
  linkLabel: string;
  rows: [string, string][];
}) {
  return (
    <div
      className="rounded-xl border border-border bg-card p-4"
      data-usage={title}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <DetailLink href={href}>{linkLabel}</DetailLink>
      </div>
      <dl className="space-y-1.5">
        {rows.map(([k, v]) => (
          <div
            key={k}
            className="flex items-baseline justify-between gap-3 text-sm"
          >
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-semibold tabular-nums text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function EmailHealth({ email }: { email: DeliverabilityReport }) {
  const h = email.health;
  const state =
    h.status === "tripped"
      ? {
          Icon: AlertTriangle,
          label: "Held back",
          tone: "text-red-600 dark:text-red-400",
          text: h.reasons[0] ?? "Too many bounces or spam reports.",
        }
      : h.status === "ok"
        ? {
            Icon: CheckCircle2,
            label: "Healthy",
            tone: "text-emerald-600 dark:text-emerald-400",
            text: "Bounces and spam reports are under the limits.",
          }
        : {
            Icon: HelpCircle,
            label: "No data yet",
            tone: "text-muted-foreground",
            text: "No email results in this period.",
          };
  return (
    <div data-email-health={h.status}>
      <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
        <state.Icon className={`h-4 w-4 ${state.tone}`} aria-hidden />
        {state.label}
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">{state.text}</p>
      {h.status !== "no_data" && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Sent", num(h.totals.sent)],
            ["Opened", pct1(h.openRate)],
            ["Bounced", pct1(h.bounceRate)],
            [
              "Marked spam",
              h.spamRate ? `${(h.spamRate * 100).toFixed(2)}%` : "0%",
            ],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-muted/50 p-2 text-center">
              <p className="text-base font-semibold tabular-nums text-foreground">
                {v}
              </p>
              <p className="text-xs text-muted-foreground">{k}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminEngagement() {
  const [range, setRange] = useState<Range>("30");
  const [data, setData] = useState<Data>({
    retention: null,
    email: null,
    interactions: null,
    listings: null,
    playlists: null,
  });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const days = Number(range);
    const r = await Promise.allSettled([
      fetchRetentionReport(cohortDays(days)),
      fetchDeliverability(days),
      fetchInteractionsReport(days),
      fetchListingOverview(days),
      fetchPlaylistOverview(days),
    ]);
    const next = {
      retention: value(r[0]),
      email: value(r[1]),
      interactions: value(r[2]),
      listings: value(r[3]),
      playlists: value(r[4]),
    };
    if (!next.retention && !next.listings)
      toast.error("Could not load engagement");
    setData(next);
    setLoading(false);
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  const { retention, email, interactions, listings, playlists } = data;
  const days = Number(range);
  const findings = engagementFindings(data);
  const overall = retention?.retention.overall;
  const risk = retention?.atRisk;
  const notes = retention
    ? notificationReturn(retention.notifications.channels)
    : null;
  const weeks = (retention?.retention.byWeek ?? [])
    .filter((w) => w.d7Eligible > 0)
    .slice(-8);
  const sources = (retention?.retention.bySource ?? [])
    .filter((s) => s.users > 0)
    .sort((a, b) => b.users - a.users)
    .slice(0, 6);
  const kinds = [...(retention?.notifications.byKind ?? [])]
    .filter((k) => k.sent > 0)
    .sort((a, b) => b.sent - a.sent)
    .slice(0, 6);
  const lt = listings?.totals;
  const pt = playlists?.totals;
  const st = interactions?.plays.stories;
  const et = interactions?.engagement.totals;
  const loadingFirst = loading && !retention && !listings;

  return (
    <AdminShell
      title="Engagement"
      description="Whether people come back, what brings them back, and what they use."
      onRefresh={load}
      refreshing={loading}
      width="wide"
      actions={
        <SegmentedTabs
          items={RANGES.map((x) => ({ id: x.id, label: x.label }))}
          value={range}
          onChange={(id) => setRange(id as Range)}
        />
      }
    >
      <AnalyticsTabs className="mb-6" />

      <div className="space-y-6">
        <section aria-label="Headline numbers">
          {loadingFirst ? (
            <AdminSkeletonStats count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi
                label="New members back in week 2"
                value={pct(
                  overall && overall.d7Eligible ? overall.d7Rate : null,
                )}
                explain={
                  overall?.d7Eligible
                    ? `Used UP 7–13 days after joining (of ${num(overall.d7Eligible)} who joined in the last ${cohortDays(days)} days).`
                    : "Nobody joined long enough ago yet."
                }
                href={`${A}/retention`}
              />
              <Kpi
                label="Members gone quiet"
                value={risk ? num(risk.total) : "—"}
                explain={
                  risk
                    ? `Used UP on 2+ days, then nothing for ${risk.rule.afterDays}+ days. ${num(risk.flaggedInWindow)} new in this period.`
                    : "Members who stopped coming."
                }
                href={`${A}/retention`}
              />
              <Kpi
                label="Came back from a notification"
                value={pct1(notes?.rate)}
                explain={
                  notes?.sent
                    ? `${num(notes.returned)} visits from ${num(notes.sent)} push and email messages.`
                    : "No push or email sent in this period."
                }
                href={`${A}/retention`}
              />
              <Kpi
                label="Save a listing they open"
                value={pct1(lt && lt.views ? lt.saveRate : null)}
                explain={
                  lt
                    ? `${num(lt.saves)} saves from ${num(lt.views)} listing opens.`
                    : "Saves ÷ listing opens."
                }
                href={`${A}/listings`}
              />
            </div>
          )}
        </section>

        <AdminSection
          title="What to look at first"
          description="Problems and patterns in this period, worst first."
        >
          {loadingFirst ? (
            <AdminSkeletonRows rows={3} />
          ) : (
            <Findings items={findings} />
          )}
        </AdminSection>

        <div className="grid gap-6 lg:grid-cols-2">
          <AdminSection
            title="Coming back, by sign-up week"
            description={`Share of each week's new members who used UP again in their second week. Weeks with fewer than ${MIN_PEOPLE} people are rough.`}
            actions={
              <DetailLink href={`${A}/retention`}>Coming back</DetailLink>
            }
          >
            {retention ? (
              <Bars
                rows={weeks.map((w) => ({
                  label: `Week of ${w.week}`,
                  value: pct(w.d7Rate),
                  share: w.d7Rate,
                  note: `of ${num(w.d7Eligible)}`,
                }))}
                labelWidth="9rem"
                empty="No sign-up week is old enough yet."
              />
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>

          <AdminSection
            title="Coming back, by channel"
            description="Where members first came from, and how many came back in week 2."
            actions={
              <DetailLink href={`${A}/retention`}>Coming back</DetailLink>
            }
          >
            {retention ? (
              <Table
                head={["Came from", "New members", "Back in week 2"]}
                rows={sources.map((s) => [
                  s.source,
                  num(s.users),
                  s.d7Eligible >= MIN_PEOPLE
                    ? pct(s.d7Rate)
                    : s.d7Eligible
                      ? `${pct(s.d7Rate)} (few people)`
                      : "—",
                ])}
                empty="No new members in this period."
              />
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>

          <AdminSection
            title="What brings people back"
            description="Each kind of push and email message, and how many visits it led to."
            actions={
              <DetailLink href={`${A}/retention`}>Coming back</DetailLink>
            }
          >
            {retention ? (
              <Table
                head={["Message", "Sent", "Opened", "Came back"]}
                rows={kinds.map((k) => [
                  KIND_LABELS[k.kind ?? "other"] ?? k.kind ?? "Other",
                  num(k.sent),
                  pct1(k.openRate),
                  pct1(k.returnRate),
                ])}
                empty="Nothing sent in this period."
              />
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>

          <AdminSection
            title="Email health"
            description="Whether email is reaching inboxes. Too many bounces or spam reports holds sending back."
            actions={<DetailLink href={`${A}/email`}>Email</DetailLink>}
          >
            {email ? (
              <EmailHealth email={email} />
            ) : loading ? (
              <AdminSkeletonRows rows={3} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Email results could not be loaded.
              </p>
            )}
          </AdminSection>
        </div>

        <AdminSection
          title="What people use"
          description="The main things to do on UP, in this period."
        >
          {loadingFirst ? (
            <AdminSkeletonRows rows={4} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Usage
                title="Listings"
                href={`${A}/listings`}
                linkLabel="Listings"
                rows={
                  lt
                    ? [
                        ["Opened", num(lt.views)],
                        ["People", num(lt.uniqueViewers)],
                        ["Saved", num(lt.saves)],
                        ["Apply clicks", num(lt.applyClicks)],
                      ]
                    : [["Opened", "—"]]
                }
              />
              <Usage
                title="Playlists"
                href={`${A}/playlists`}
                linkLabel="Playlists"
                rows={
                  pt
                    ? [
                        ["Visits", num(pt.views)],
                        [
                          "Opened something inside",
                          pct1(pt.views ? pt.clickThroughRate : null),
                        ],
                        ["Saved", num(pt.saves)],
                        [
                          "New playlists",
                          num(playlists?.totals.playlistsCreated ?? 0),
                        ],
                      ]
                    : [["Visits", "—"]]
                }
              />
              <Usage
                title="Stories"
                href={`${A}/stories`}
                linkLabel="Stories"
                rows={
                  st
                    ? [
                        ["Played", num(st.plays)],
                        ["Watched to the end", pct1(st.completionRate)],
                        [
                          "Frames seen (median)",
                          st.medianFrames == null ? "—" : num(st.medianFrames),
                        ],
                      ]
                    : [["Played", "—"]]
                }
              />
              <Usage
                title="Sharing and following"
                href={`${A}/interactions`}
                linkLabel="Taps and clicks"
                rows={
                  et
                    ? [
                        ["Listings shared", num(et.listingShares)],
                        ["Playlists shared", num(et.playlistShares)],
                        ["Playlist subscribes", num(et.playlistSubscribes)],
                        ["Creator follows", num(et.creatorSubscribes)],
                      ]
                    : [["Shared", "—"]]
                }
              />
            </div>
          )}
        </AdminSection>

        <div className="grid gap-6 lg:grid-cols-2">
          <AdminSection
            title="Most opened listings"
            description="With saves and apply clicks."
            actions={<DetailLink href={`${A}/listings`}>Listings</DetailLink>}
          >
            {listings ? (
              <Table
                head={["Listing", "Opened", "Saved", "Apply clicks"]}
                rows={listings.topListings.slice(0, 6).map((l) => [
                  <span key="t">
                    {l.title}
                    <span className="ml-1 text-xs text-muted-foreground">
                      {CONTENT_TYPE_LABELS[l.contentType] ?? l.contentType}
                    </span>
                  </span>,
                  num(l.views),
                  num(l.saves),
                  num(l.applyClicks),
                ])}
                empty="No listing opened in this period."
              />
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>

          <AdminSection
            title="Most visited playlists"
            description="With how often a visit opened something inside."
            actions={<DetailLink href={`${A}/playlists`}>Playlists</DetailLink>}
          >
            {playlists ? (
              <Table
                head={["Playlist", "Visits", "Opened inside", "Saved"]}
                rows={playlists.topPlaylists
                  .slice(0, 6)
                  .map((pl) => [
                    pl.name,
                    num(pl.views),
                    pct1(pl.views ? pl.clickThroughRate : null),
                    num(pl.saves),
                  ])}
                empty="No playlist visited in this period."
              />
            ) : (
              <AdminSkeletonRows rows={4} />
            )}
          </AdminSection>
        </div>
      </div>
    </AdminShell>
  );
}
