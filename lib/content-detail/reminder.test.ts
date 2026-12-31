import { expect, it } from "vitest"
import { listingReminder } from "./reminder"

const now = Date.parse("2026-12-31T14:00:00Z")
const remind = (dates: object) => listingReminder({ path: "/jobs/1", title: "Trainee", ...dates }, now)

it("reminds about the deadline, on its day too", () => {
  expect(remind({ deadline: "2027-01-05T00:00:00.000Z" })).toMatchObject({ title: "Deadline: Trainee", allDay: true })
  expect(remind({ deadline: "2026-12-31T00:00:00.000Z" })?.start).toBe("2026-12-31T00:00:00.000Z")
  expect(remind({ deadline: "2026-12-29T00:00:00.000Z" })).toBeNull()
})

it("reminds about the event once registration is over", () => {
  const start = "2027-01-02T10:00:00.000Z"
  expect(remind({ start })).toMatchObject({ title: "Trainee", start })
  expect(remind({ deadline: "2026-12-01T00:00:00.000Z", start })).toMatchObject({ title: "Trainee", start })
  expect(remind({ start: "2026-12-30T10:00:00.000Z" })).toBeNull()
})

it("nudges in a week when no date was given", () => {
  expect(remind({})).toMatchObject({ title: "Look at: Trainee", start: new Date("2027-01-07T14:00:00Z") })
})
