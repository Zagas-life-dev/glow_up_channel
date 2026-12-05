/**
 * Engagement summary: plain-language findings from the retention, email,
 * interactions, listings and playlists reports, worst problem first. Pure, so it
 * is tested.
 */

import type { DeliverabilityReport } from "@/lib/email/deliverability";
import type { Finding } from "@/lib/analytics/flow";
import type { InteractionsReport } from "@/lib/analytics/interactions";
import type { ListingOverview } from "@/lib/analytics/listing-overview";
import type { PlaylistOverview } from "@/lib/analytics/playlists";
import {
  KIND_LABELS,
  type NotificationRow,
  type RetentionReport,
} from "@/lib/analytics/retention";

const A = "/dashboard/admin/analytics";
const p = (r: number | null | undefined) => `${Math.round((r ?? 0) * 100)}%`;
const ORDER = { serious: 0, warning: 1, info: 2 } as const;

/** At least this many people before a rate is called good or bad. */
export const MIN_PEOPLE = 20;

/** All notifications together: of everything sent, how much brought someone back. */
export function notificationReturn(rows: NotificationRow[]): {
  sent: number;
  returned: number;
  rate: number | null;
} {
  const sent = rows.reduce((n, r) => n + r.sent, 0);
  const returned = rows.reduce((n, r) => n + r.returned, 0);
  return { sent, returned, rate: sent ? returned / sent : null };
}

/** Day-7 return of the two latest sign-up weeks that are old enough to answer. */
export function d7Trend(
  weeks: RetentionReport["retention"]["byWeek"],
): { latest: number; before: number; week: string } | null {
  const ready = weeks
    .filter((w) => w.d7Eligible >= MIN_PEOPLE && w.d7Rate != null)
    .sort((a, b) => a.week.localeCompare(b.week));
  if (ready.length < 2) return null;
  const [b, l] = ready.slice(-2);
  return {
    latest: l.d7Rate as number,
    before: b.d7Rate as number,
    week: l.week,
  };
}

export function engagementFindings({
  retention,
  email,
  interactions,
  listings,
  playlists,
}: {
  retention?: RetentionReport | null;
  email?: DeliverabilityReport | null;
  interactions?: InteractionsReport | null;
  listings?: ListingOverview | null;
  playlists?: PlaylistOverview | null;
}): Finding[] {
  const out: Finding[] = [];

  if (email?.health.status === "tripped") {
    const why = email.health.reasons[0];
    out.push({
      level: "serious",
      text: `Email sending is held back: ${why ?? "too many bounces or spam reports"}.`,
      href: `${A}/email`,
    });
  }

  const overall = retention?.retention.overall;
  if (
    overall &&
    overall.d7Eligible >= MIN_PEOPLE &&
    overall.d7Rate != null &&
    overall.d7Rate < 0.2
  ) {
    out.push({
      level: overall.d7Rate < 0.1 ? "serious" : "warning",
      text: `Only ${p(overall.d7Rate)} of new members came back in their second week.`,
      href: `${A}/retention`,
    });
  }
  const trend = retention ? d7Trend(retention.retention.byWeek) : null;
  if (trend && trend.before - trend.latest >= 0.05) {
    out.push({
      level: "warning",
      text: `Week-2 return fell from ${p(trend.before)} to ${p(trend.latest)} for the week of ${trend.week}.`,
      href: `${A}/retention`,
    });
  }
  const risk = retention?.atRisk;
  if (risk && risk.flaggedInWindow > 0) {
    const back = risk.cameBack
      ? ` ${risk.cameBack.toLocaleString()} of them came back.`
      : " None have come back yet.";
    out.push({
      level: "warning",
      text: `${risk.flaggedInWindow.toLocaleString()} members went quiet in this period.${back}`,
      href: `${A}/retention`,
    });
  }

  const taps = interactions?.taps;
  if (taps && taps.totals.taps >= 200 && (taps.totals.deadRate ?? 0) > 0.05) {
    const top = taps.dead[0];
    out.push({
      level: "warning",
      text: `${p(taps.totals.deadRate)} of taps did nothing${top ? `; "${top.label}" on ${top.page} most (${top.n.toLocaleString()})` : ""}.`,
      href: `${A}/interactions`,
    });
  }

  const kinds = (retention?.notifications.byKind ?? []).filter(
    (k) => k.sent >= 50 && k.returnRate != null,
  );
  if (kinds.length >= 2) {
    const sorted = [...kinds].sort(
      (a, b) => (a.returnRate as number) - (b.returnRate as number),
    );
    const low = sorted[0];
    const high = sorted[sorted.length - 1];
    const name = (k: NotificationRow) =>
      KIND_LABELS[k.kind ?? "other"] ?? k.kind ?? "Other";
    out.push({
      level: "info",
      text: `${name(high)} brings the most people back (${p(high.returnRate)}); ${name(low)} the fewest (${p(low.returnRate)}).`,
      href: `${A}/retention`,
    });
  }

  const sources = (retention?.retention.bySource ?? []).filter(
    (s) => s.d7Eligible >= MIN_PEOPLE && s.d7Rate != null,
  );
  if (sources.length >= 2) {
    const best = [...sources].sort(
      (a, b) => (b.d7Rate as number) - (a.d7Rate as number),
    )[0];
    out.push({
      level: "info",
      text: `Members who came from ${best.source} return most often (${p(best.d7Rate)} in week 2).`,
      href: `${A}/retention`,
    });
  }

  const st = interactions?.plays.stories;
  if (
    st &&
    st.plays >= 50 &&
    st.completionRate != null &&
    st.completionRate < 0.3
  ) {
    const at = st.dropAt != null ? ` Most stop at frame ${st.dropAt}.` : "";
    out.push({
      level: "info",
      text: `Only ${p(st.completionRate)} of Stories are watched to the end.${at}`,
      href: `${A}/stories`,
    });
  }

  const lt = listings?.totals;
  if (lt && lt.views >= 200 && lt.saveRate < 0.02) {
    out.push({
      level: "info",
      text: `People save ${p(lt.saveRate)} of the listings they open.`,
      href: `${A}/listings`,
    });
  }

  const pt = playlists?.totals;
  if (pt && pt.views >= 100 && pt.clickThroughRate < 0.2) {
    out.push({
      level: "info",
      text: `${p(pt.clickThroughRate)} of playlist visits open anything inside.`,
      href: `${A}/playlists`,
    });
  }

  return out.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}
