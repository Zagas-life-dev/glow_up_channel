import { describe, expect, it } from "vitest"

import { analyticsLocation, ANALYTICS_SECTIONS } from "./analytics-sections"
import { activeAdminHref, adminPageGroupFor } from "./nav"

const A = "/dashboard/admin/analytics"

describe("admin navigation", () => {
  it("highlights the analytics section for each page", () => {
    expect(activeAdminHref(A)).toBe(A)
    expect(activeAdminHref(`${A}/growth`)).toBe(`${A}/growth`)
    expect(activeAdminHref(`${A}/shares`)).toBe(`${A}/growth`)
    expect(activeAdminHref(`${A}/journey`)).toBe(`${A}/flow`)
    expect(activeAdminHref(`${A}/listings`)).toBe(`${A}/listings`)
    expect(activeAdminHref(`${A}/listings/job/abc`)).toBe(`${A}/listings`)
    // Out of the sidebar: still lands under Overview by prefix, not its own entry.
    expect(activeAdminHref(`${A}/digest-test`)).toBe(A)
    expect(activeAdminHref("/dashboard/admin/users/pending")).toBe("/dashboard/admin/users/pending")
    expect(activeAdminHref("/dashboard/admin")).toBe("/dashboard/admin")
  })

  it("puts merged screens under one entry with tabs", () => {
    expect(activeAdminHref("/dashboard/admin/duplicates")).toBe("/dashboard/admin/content")
    expect(activeAdminHref("/dashboard/admin/past-posts")).toBe("/dashboard/admin/content")
    expect(activeAdminHref("/dashboard/admin/business-upload")).toBe("/dashboard/admin/users/pending")
    expect(activeAdminHref("/dashboard/admin/tagging/local")).toBe("/dashboard/admin/tagging")
    expect(activeAdminHref("/dashboard/admin/seasons")).toBe("/dashboard/admin/gifts")
    expect(adminPageGroupFor("/dashboard/admin/duplicates", false)?.pages.map((p) => p.label)).toEqual(["Listings", "Duplicates", "Past posts"])
    // Provider pages are super-admin only, so a plain admin gets no tabs there.
    expect(adminPageGroupFor("/dashboard/admin/users/pending", false)).toBeNull()
    expect(adminPageGroupFor("/dashboard/admin/users/pending", true)?.pages).toHaveLength(2)
    expect(adminPageGroupFor("/dashboard/admin/create-content", true)).toBeNull()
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
