import { describe, expect, it } from "vitest"
import { easterSunday, eidAlFitr, resolveSeason, seasonForDate, seasonKey } from "./seasons"

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)

describe("easterSunday", () => {
  it.each([
    [2024, 3, 31],
    [2025, 4, 20],
    [2026, 4, 5],
    [2027, 3, 28],
    [2028, 4, 16],
  ])("%i is %i/%i", (year, month, day) => {
    const e = easterSunday(year)
    expect([e.getMonth() + 1, e.getDate()]).toEqual([month, day])
  })
})

describe("seasonForDate", () => {
  it("Christmas runs 1-31 Dec, New Year 1-3 Jan", () => {
    expect(seasonForDate(d(2026, 11, 30))).toBeNull()
    expect(seasonForDate(d(2026, 12, 1))).toBe("christmas")
    expect(seasonForDate(d(2026, 12, 31))).toBe("christmas")
    expect(seasonForDate(d(2027, 1, 1))).toBe("newyear")
    expect(seasonForDate(new Date(2027, 0, 3, 23, 59, 59))).toBe("newyear")
    expect(seasonForDate(new Date(2027, 0, 4, 0, 0, 0))).toBeNull()
    expect(seasonForDate(d(2027, 1, 31))).toBeNull()
  })

  it("Eid wins over New Year when it falls in January (2031)", () => {
    const eid = eidAlFitr(2031)!
    expect(eid.getMonth()).toBe(0)
    expect(seasonForDate(eid)).toBe("eid")
  })

  it("Easter runs 14 days before to 7 days after Easter Sunday", () => {
    // Easter 2028 = 16 April (no Eid overlap that year)
    expect(seasonForDate(d(2028, 4, 1))).toBeNull()
    expect(seasonForDate(d(2028, 4, 2))).toBe("easter")
    expect(seasonForDate(d(2028, 4, 16))).toBe("easter")
    expect(seasonForDate(d(2028, 4, 23))).toBe("easter")
    expect(seasonForDate(d(2028, 4, 24))).toBeNull()
  })

  it("Halloween runs all of October", () => {
    expect(seasonForDate(d(2027, 9, 30))).toBeNull()
    expect(seasonForDate(d(2027, 10, 1))).toBe("halloween")
    expect(seasonForDate(d(2027, 10, 31))).toBe("halloween")
    expect(seasonForDate(d(2027, 11, 1))).toBeNull()
  })

  it("Eid al-Fitr week follows the Umm al-Qura calendar", () => {
    // 1 Shawwal 1448 = 9 March 2027
    expect(eidAlFitr(2027)?.getDate()).toBe(9)
    expect(eidAlFitr(2027)?.getMonth()).toBe(2)
    expect(seasonForDate(d(2027, 3, 7))).toBeNull()
    expect(seasonForDate(d(2027, 3, 8))).toBe("eid")
    expect(seasonForDate(d(2027, 3, 15))).toBe("eid")
    expect(seasonForDate(d(2027, 3, 16))).toBe("easter") // Easter 2027 window starts 14 March
  })

  it("Eid wins over Valentine's when they overlap (2029)", () => {
    expect(seasonForDate(d(2029, 2, 14))).toBe("eid")
  })

  it("Valentine's runs 12-16 Feb, Workers' Day 29 Apr - 3 May", () => {
    expect(seasonForDate(d(2027, 2, 11))).toBeNull()
    expect(seasonForDate(d(2027, 2, 12))).toBe("valentines")
    expect(seasonForDate(d(2027, 2, 16))).toBe("valentines")
    expect(seasonForDate(d(2027, 2, 17))).toBeNull()
    expect(seasonForDate(d(2027, 4, 28))).toBeNull()
    expect(seasonForDate(d(2027, 4, 29))).toBe("workers")
    expect(seasonForDate(d(2027, 5, 3))).toBe("workers")
    expect(seasonForDate(d(2027, 5, 4))).toBeNull()
  })

  it("ordinary days have no season", () => {
    expect(seasonForDate(d(2027, 7, 15))).toBeNull()
  })
})

describe("resolveSeason", () => {
  it("off beats the calendar, a forced season beats it too", () => {
    expect(resolveSeason(d(2026, 12, 25), "off")).toBeNull()
    expect(resolveSeason(d(2027, 7, 15), "easter")).toBe("easter")
    expect(resolveSeason(d(2026, 12, 25), "auto")).toBe("christmas")
  })
})

describe("seasonKey", () => {
  it("early January belongs to the previous December's Christmas", () => {
    expect(seasonKey("christmas", d(2027, 1, 3))).toBe("christmas-2026")
    expect(seasonKey("christmas", d(2026, 12, 3))).toBe("christmas-2026")
  })
})
