// @vitest-environment jsdom
import { describe, expect, it } from "vitest"

import { APP_EVENTS, MIRRORED, eventName, safeProps } from "./events"

describe("event names (#46)", () => {
  it("match the backend's trafficService.eventName (same fixture as its test)", () => {
    expect(
      [
        { type: "view" },
        { type: "card", action: "click" },
        { type: "card", action: "impression" },
        { type: "outbound", via: "apply" },
        { type: "outbound", via: "link" },
        { type: "tap", kind: "rage" },
        { type: "auth", step: "account", newUser: true },
        { type: "auth", step: "account" },
        { type: "auth", step: "code_wrong" },
        { type: "pay", step: "paid" },
        { type: "survey", step: "answered" },
        { type: "nonsense" },
      ].map(eventName),
    ).toEqual([
      "page_viewed",
      "listing_card_opened",
      "listing_card_seen",
      "apply_clicked",
      "link_out_clicked",
      "rage_clicked",
      "signed_up",
      "signed_in",
      "auth_code_rejected",
      "payment_completed",
      "survey_answered",
      null,
    ])
  })

  it("are all object_action snake_case", () => {
    for (const n of MIRRORED) expect(n).toMatch(/^[a-z]+(_[a-z]+)+$/)
  })

  it("mirror app events but not the busy ones", () => {
    for (const n of APP_EVENTS) expect(MIRRORED.has(n)).toBe(true)
    for (const n of ["listing_card_seen", "element_tapped", "page_scrolled", "page_time_recorded", "page_performance_measured"])
      expect(MIRRORED.has(n)).toBe(false)
  })

  it("send PostHog nothing typed", () => {
    expect(safeProps({ type: "search", q: "nurse jobs lagos", label: "Ada's profile", email: "a@b.c", path: "/jobs", results: 3 })).toEqual({
      path: "/jobs",
      results: 3,
    })
  })
})
