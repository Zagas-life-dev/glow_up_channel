import { describe, expect, it } from "vitest"

import { analyticsLocation, ANALYTICS_SECTIONS } from "./analytics-sections"
import { activeAdminHref } from "./nav"

const A = "/dashboard/admin/analytics"

describe("admin navigation", () => {
  it("highlights the analytics section for each page", () => {
    expect(activeAdminHref(A)).toBe(A)
    expect(activeAdminHref(`${A}/traffic`)).toBe(`${A}/traffic`)
    expect(activeAdminHref(`${A}/shares`)).toBe(`${A}/traffic`)
    expect(activeAdminHref(`${A}/journey`)).toBe(`${A}/signup`)
    expect(activeAdminHref(`${A}/listings`)).toBe(`${A}/retention`)
    expect(activeAdminHref(`${A}/digest-test`)).toBe(`${A}/digest-test`)
    expect(activeAdminHref("/dashboard/admin/users/pending")).toBe("/dashboard/admin/users/pending")
    expect(activeAdminHref("/dashboard/admin")).toBe("/dashboard/admin")
  })

  it("finds the section and page for a path", () => {
    expect(analyticsLocation(`${A}/shares`)?.section.key).toBe("growth")
    expect(analyticsLocation(`${A}/shares`)?.page?.label).toBe("Shares")
    expect(analyticsLocation(`${A}/growth`)?.section.key).toBe("growth")
    expect(analyticsLocation(`${A}/listings`)?.section.key).toBe("engagement")
    expect(analyticsLocation("/dashboard/admin/users/abc")?.section.key).toBe("users")
    expect(analyticsLocation(A)?.section.key).toBe("overview")
  })

  it("keeps every old analytics page reachable from a section or the tools", () => {
    const old = ["traffic", "discovery", "journey", "interactions", "signup", "retention", "listings", "playlists", "locations", "demographics", "sources", "shares", "stories", "email"]
    const all = ANALYTICS_SECTIONS.flatMap((s) => s.pages.map((p) => p.href))
    for (const o of old) expect(all).toContain(`${A}/${o}`)
  })
})
