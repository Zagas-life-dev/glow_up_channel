// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import { isPushAskDueByNotes, notePushNotifications, pushNotesNeeded, snoozePushByNotes } from "./prompt-cadence"

describe("push ask by notifications", () => {
  beforeEach(() => localStorage.clear())

  it("waits 5, then 7, then 9 notifications after each Later", () => {
    expect([1, 2, 3, 4].map(pushNotesNeeded)).toEqual([5, 7, 9, 11])
  })

  it("is due before any Later, then only after enough new notifications", () => {
    expect(isPushAskDueByNotes()).toBe(true)
    snoozePushByNotes()
    notePushNotifications(4)
    expect(isPushAskDueByNotes()).toBe(false)
    notePushNotifications(1)
    expect(isPushAskDueByNotes()).toBe(true)

    snoozePushByNotes() // 2nd Later: count starts again, now needs 7
    notePushNotifications(6)
    expect(isPushAskDueByNotes()).toBe(false)
    notePushNotifications(1)
    expect(isPushAskDueByNotes()).toBe(true)
  })
})
