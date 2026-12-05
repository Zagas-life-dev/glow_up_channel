import { describe, expect, it } from "vitest"

import { ago, byDay, personSummary, roleLabel, type PersonInsight } from "./people"

describe("ago", () => {
  const now = Date.parse("2026-12-05T12:00:00Z")
  it("reads like speech", () => {
    expect(ago(null, now)).toBe("—")
    expect(ago("2026-12-05T11:59:30Z", now)).toBe("just now")
    expect(ago("2026-12-05T09:00:00Z", now)).toBe("3 hours ago")
    expect(ago("2026-12-04T12:00:00Z", now)).toBe("1 day ago")
    expect(ago("2026-10-01T12:00:00Z", now)).toBe("2 months ago")
  })
})

describe("byDay", () => {
  it("groups items on the same day, keeping order", () => {
    const g = byDay([{ at: "2026-12-05T10:00:00" }, { at: "2026-12-05T09:00:00" }, { at: "2026-12-03T09:00:00" }])
    expect(g.map((d) => d.items.length)).toEqual([2, 1])
  })
})

describe("roleLabel", () => {
  it("names roles in plain words", () => {
    expect(roleLabel("opportunity_seeker")).toBe("Member")
    expect(roleLabel("weird_role")).toBe("weird role")
  })
})

describe("personSummary", () => {
  it("says who they are in one line", () => {
    const p = {
      account: { joinedAt: new Date(Date.now() - 3 * 864e5).toISOString() },
      signup: { source: "Shared link", method: "google" },
      activity: { activeDays: 2, applyClicks: 1 },
      atRisk: null,
    } as unknown as PersonInsight
    expect(personSummary(p)).toBe("Joined 3 days ago via Shared link, signed up with Google, active on 2 days, 1 apply click.")
  })
})
