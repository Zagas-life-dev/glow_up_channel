import { describe, expect, it } from "vitest"

import { flowFindings, reasonLabel, signupCompletion, worstSignupStep } from "./flow"
import type { SignupReport } from "./signup"

const steps = [
  { step: "start", visitors: 200, ofStart: 1, ofPrevious: null },
  { step: "email", visitors: 150, ofStart: 0.75, ofPrevious: 0.75 },
  { step: "code_sent", visitors: 148, ofStart: 0.74, ofPrevious: 0.99 },
  { step: "code_entered", visitors: 60, ofStart: 0.3, ofPrevious: 0.41 },
  { step: "verified", visitors: 58, ofStart: 0.29, ofPrevious: 0.97 },
]

describe("user flow findings", () => {
  it("finds the worst sign-up step and completion", () => {
    expect(worstSignupStep(steps)).toEqual({ from: "Code sent", to: "Typed the code", lost: 88, kept: 60 / 148 })
    expect(signupCompletion(steps)).toBe(0.29)
    expect(signupCompletion([])).toBeNull()
  })

  it("puts serious problems first, in plain words", () => {
    const signup = {
      funnel: { all: steps, signupPage: [], signinPage: [], medianCodeWaitMs: null, errors: [{ step: "code_failed", reason: "http_500", count: 7 }] },
      firstAction: { newUsers: 40, acted: 10, actedShare: 0.25 },
    } as unknown as SignupReport
    const f = flowFindings({ signup })
    expect(f.map((x) => x.level)).toEqual(["serious", "serious", "warning"])
    expect(f[0].text).toBe('Sign-up loses the most people between "Code sent" and "Typed the code": only 41% go on (88 stop).')
    expect(f[1].text).toBe('"Code could not be sent" happened 7 times (server error).')
    expect(f[2].text).toBe("Only 25% of new members saved, applied or shared anything yet.")
  })

  it("stays quiet on small numbers", () => {
    const signup = {
      funnel: { all: steps.map((s) => ({ ...s, visitors: Math.round(s.visitors / 40) })), errors: [{ step: "code_wrong", reason: "http_400", count: 1 }] },
      firstAction: { newUsers: 3, acted: 0, actedShare: 0 },
    } as unknown as SignupReport
    expect(flowFindings({ signup })).toEqual([])
  })
})

describe("reasonLabel", () => {
  it("says what went wrong in plain words", () => {
    expect(["http_500", "http_429", "http_400", "network", "error", "http_404"].map(reasonLabel)).toEqual(["server error", "too many tries", "rejected input", "no connection", "unknown error", "error 404"])
  })
})
