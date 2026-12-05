import { describe, expect, it } from "vitest";

import { d7Trend, engagementFindings, notificationReturn } from "./engagement";

const week = (week: string, d7Rate: number | null, d7Eligible = 40) => ({
  week,
  users: d7Eligible,
  d1: 0,
  d1Eligible: 0,
  d1Rate: null,
  d7: 0,
  d7Eligible,
  d7Rate,
  d30: 0,
  d30Eligible: 0,
  d30Rate: null,
});
const note = (kind: string, sent: number, returned: number) => ({
  channel: "push" as const,
  kind,
  sent,
  opened: 0,
  clicked: 0,
  returned,
  openRate: null,
  clickRate: null,
  clickOfOpened: null,
  returnRate: sent ? returned / sent : null,
  medianOpenMs: null,
});

describe("notificationReturn", () => {
  it("adds every channel together", () => {
    expect(
      notificationReturn([note("a", 100, 10), note("b", 100, 30)]),
    ).toEqual({ sent: 200, returned: 40, rate: 0.2 });
    expect(notificationReturn([]).rate).toBeNull();
  });
});

describe("d7Trend", () => {
  it("compares the two latest weeks with enough people, in date order", () => {
    expect(
      d7Trend([
        week("2026-11-16", 0.2),
        week("2026-11-02", 0.4),
        week("2026-11-09", 0.3),
        week("2026-11-23", null, 5),
      ]),
    ).toEqual({ latest: 0.2, before: 0.3, week: "2026-11-16" });
    expect(d7Trend([week("2026-11-02", 0.4)])).toBeNull();
  });
});

describe("engagementFindings", () => {
  it("puts serious problems first and stays quiet on small numbers", () => {
    const retention = {
      retention: {
        overall: week("all", 0.08, 50),
        byWeek: [week("2026-11-02", 0.3), week("2026-11-09", 0.2)],
        bySource: [
          { ...week("x", 0.3), source: "Search" },
          { ...week("y", 0.1), source: "Social" },
        ],
      },
      notifications: {
        channels: [],
        byKind: [note("weekly", 100, 20), note("picks", 100, 5)],
      },
      atRisk: { flaggedInWindow: 3, cameBack: 0 },
    };
    const email = {
      health: { status: "tripped", reasons: ["bounce rate 6% is over 5%"] },
    };
    const f = engagementFindings({ retention, email } as never);
    expect(f.map((x) => x.level)).toEqual([
      "serious",
      "serious",
      "warning",
      "warning",
      "info",
      "info",
    ]);
    expect(f[0].text).toBe(
      "Email sending is held back: bounce rate 6% is over 5%.",
    );
    expect(f[1].text).toBe(
      "Only 8% of new members came back in their second week.",
    );
    expect(f[2].text).toBe(
      "Week-2 return fell from 30% to 20% for the week of 2026-11-09.",
    );
    expect(f[3].text).toBe(
      "3 members went quiet in this period. None have come back yet.",
    );
    expect(f[4].text).toBe(
      "Weekly digest brings the most people back (20%); Daily picks and nudges the fewest (5%).",
    );
    expect(f[5].text).toBe(
      "Members who came from Search return most often (30% in week 2).",
    );

    const small = {
      ...retention,
      retention: { overall: week("all", 0.05, 5), byWeek: [], bySource: [] },
      notifications: { channels: [], byKind: [] },
      atRisk: { flaggedInWindow: 0, cameBack: 0 },
    };
    expect(engagementFindings({ retention: small } as never)).toEqual([]);
  });
});
