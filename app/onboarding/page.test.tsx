import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
const createUserProfile = vi.fn()
const patchProfileFields = vi.fn()
const saveItem = vi.fn()
const refreshUser = vi.fn()

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }))
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ user: { _id: "u1", emailVerified: true, firstName: "Ada" }, isLoading: false, isOnboardingCompleted: false, refreshUser }),
}))
vi.mock("@/lib/api-client", () => ({
  default: {
    createUserProfile: (...a: unknown[]) => createUserProfile(...a),
    patchProfileFields: (...a: unknown[]) => patchProfileFields(...a),
    saveItem: (...a: unknown[]) => saveItem(...a),
  },
}))
vi.mock("@/components/uppie-says", () => ({ UppieSays: ({ children }: { children: React.ReactNode }) => <p>{children}</p> }))
vi.mock("@/components/onboarding/finish-screen", () => ({ FinishScreen: () => <div>finish screen</div> }))
vi.mock("@/lib/geo/timezone", () => ({ countryFromBrowser: () => ({ code: "GH", name: "Ghana" }) }))
const samples = [
  { _id: "o1", kind: "opportunity", title: "Chevening", organization: null, country: "UK", deadline: null, tags: ["type:scholarship"], allTags: ["type:scholarship", "level:masters"] },
  { _id: "j1", kind: "job", title: "MTN Trainee", organization: "MTN", country: "Nigeria", deadline: null, tags: ["type:graduate"], allTags: ["type:graduate"] },
]
vi.mock("@/lib/onboarding/preview", () => ({
  fetchOnboardingPreview: vi.fn(async () => ({ total: 12, byKind: { job: 4, opportunity: 8, event: 0 }, skills: [], samples, industries: [] })),
}))

import OnboardingPage from "./page"
import { interestsFor } from "@/lib/onboarding/quick-start"

describe("onboarding (30 seconds)", () => {
  beforeEach(() => {
    vi.useRealTimers()
    for (const f of [push, createUserProfile, patchProfileFields, saveItem, refreshUser]) f.mockReset().mockResolvedValue({})
  })
  afterEach(cleanup)

  it("maps goals and the founder stage to interests", () => {
    expect(interestsFor(["scholarships", "fellowships"], null)).toEqual(["scholarships-grants", "international-programs", "research-opportunities"])
    expect(interestsFor([], "founder")).toEqual(["entrepreneurship-funding"])
  })

  it("saves the basics with the detected country, swipes save + teach, then finishes", async () => {
    render(<OnboardingPage />)
    fireEvent.click(screen.getByRole("button", { name: /Scholarships/ }))
    fireEvent.click(screen.getByRole("button", { name: "Student" }))
    expect(screen.getByRole("button", { name: /Ghana/ })).toBeTruthy()
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Next" })))
    expect(createUserProfile).toHaveBeenCalledWith(expect.objectContaining({ country: "Ghana", interests: ["Scholarships & Grants"], careerStage: "Student" }))

    await waitFor(() => screen.getByText("Chevening"))
    fireEvent.click(screen.getByRole("button", { name: "Yes, save it" }))
    expect(saveItem).toHaveBeenCalledWith("opportunities", "o1")
    await waitFor(() => screen.getByText("MTN Trainee"))
    fireEvent.click(screen.getByRole("button", { name: "Not for me" }))
    await waitFor(() => screen.getByText("finish screen"))
    expect(patchProfileFields).toHaveBeenCalledWith({ likedTags: ["type:scholarship", "level:masters"], dislikedTags: ["type:graduate"] })
  })

  it("a tap on the card shows all of it; a swipe right saves it", async () => {
    render(<OnboardingPage />)
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Next" })))
    const card = await waitFor(() => screen.getByRole("button", { name: /^Chevening\./ }))
    fireEvent.click(card)
    expect(card.getAttribute("aria-expanded")).toBe("true")
    expect(screen.getByText("Tap to show less")).toBeTruthy()
    fireEvent.pointerDown(card, { clientX: 100, clientY: 100 })
    fireEvent.pointerMove(card, { clientX: 160, clientY: 102 })
    fireEvent.pointerMove(card, { clientX: 260, clientY: 104 })
    fireEvent.pointerUp(card, { clientX: 260, clientY: 104 })
    expect(saveItem).toHaveBeenCalledWith("opportunities", "o1")
  })

  it("Skip on the first screen still saves the country and moves on", async () => {
    render(<OnboardingPage />)
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Skip" })))
    expect(createUserProfile).toHaveBeenCalledWith(expect.objectContaining({ country: "Ghana" }))
    await waitFor(() => screen.getByText("Teach your feed"))
  })
})
