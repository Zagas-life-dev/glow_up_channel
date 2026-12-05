import { describe, expect, it } from "vitest"

import { biggestDrop, countChange, rateChange, stepRate } from "./health"

describe("overview helpers", () => {
  it("compares counts with the period before", () => {
    expect(countChange(120, 100)).toEqual({ text: "+20%", tone: "good" })
    expect(countChange(80, 100)).toEqual({ text: "−20%", tone: "bad" })
    expect(countChange(3, 1)).toEqual({ text: "+2", tone: "good" })
    expect(countChange(4, 0)).toEqual({ text: "+4 (none before)", tone: "good" })
    expect(countChange(0, 0)).toEqual({ text: "No change", tone: "flat" })
    // Fewer members at risk is good.
    expect(countChange(5, 10, false)).toEqual({ text: "−50%", tone: "good" })
  })

  it("compares rates in points", () => {
    expect(rateChange(0.32, 0.25)).toEqual({ text: "+7 pts", tone: "good" })
    expect(rateChange(0.2, 0.25)).toEqual({ text: "−5 pts", tone: "bad" })
    expect(rateChange(null, 0.2)).toEqual({ text: "No earlier figure to compare", tone: "none" })
  })

  it("finds the step that loses the most people", () => {
    const f = [
      { key: "a", label: "Visited", people: 1000 },
      { key: "b", label: "Opened", people: 400 },
      { key: "c", label: "Applied", people: 40 },
      { key: "d", label: "Reported", people: 20 },
    ]
    expect(stepRate(400, 1000)).toBe(0.4)
    expect(biggestDrop(f)).toEqual({ from: "Opened", to: "Applied", lost: 360, rate: 0.1 })
    expect(biggestDrop([{ key: "a", label: "V", people: 0 }, { key: "b", label: "O", people: 0 }])).toBeNull()
  })
})
