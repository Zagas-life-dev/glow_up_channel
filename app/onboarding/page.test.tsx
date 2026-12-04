import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
const createUserProfile = vi.fn()
const refreshUser = vi.fn()

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }))
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: { _id: "u1", emailVerified: true },
    isLoading: false,
    isOnboardingCompleted: false,
    refreshUser,
  }),
}))
vi.mock("@/lib/api-client", () => ({
  default: { createUserProfile: (...args: unknown[]) => createUserProfile(...args) },
}))

import OnboardingPage from "./page"

/** Every answer filled in, as a returning or Back-pressing user would have it. */
const COMPLETE = {
  country: "Nigeria",
  countryCode: "NG",
  phoneNumber: "+2348012345678",
  phoneCountryCode: "NG",
  // Already confirmed on an earlier pass, so the confirm sheet does not reopen.
  phoneConfirmed: "+2348012345678",
  educationLevel: "Undergraduate",
  careerStage: "Student",
  fieldOfStudy: "Technology",
  interests: ["Scholarships & Grants"],
  communities: [],
  industrySectors: ["Technology"],
  skills: ["Python"],
  aspirations: ["Skill development"],
  heardFrom: { source: "tiktok", link: "https://www.tiktok.com/@up/video/1" },
}

const continueButton = () => screen.getByRole("button", { name: /continue|build my feed/i })

/** Step 1 waits for the places table to load before the saved state counts as valid. */
const locationReady = () => waitFor(() => expect((continueButton() as HTMLButtonElement).disabled).toBe(false))

describe("onboarding", () => {
  beforeEach(() => {
    push.mockReset()
    createUserProfile.mockReset().mockResolvedValue({})
    refreshUser.mockReset().mockResolvedValue(undefined)
    localStorage.clear()
  })
  afterEach(cleanup)

  it("lets you continue past the optional communities step without picking anything", async () => {
    localStorage.setItem("onboardingFormData", JSON.stringify({ ...COMPLETE, communities: undefined }))
    render(<OnboardingPage />)
    await locationReady()

    // Steps 1-4 are already answered from the cache.
    for (let step = 1; step <= 4; step++) {
      expect(screen.getByText(`Step ${step} of 9`)).toBeTruthy()
      fireEvent.click(continueButton())
    }

    expect(screen.getByText("Step 5 of 9")).toBeTruthy()
    expect((continueButton() as HTMLButtonElement).disabled).toBe(false)
  })

  it("walks a fully answered profile through every step, saves it, and ends on the finish screen", async () => {
    localStorage.setItem("onboardingFormData", JSON.stringify(COMPLETE))
    render(<OnboardingPage />)
    await locationReady()

    for (let step = 1; step <= 9; step++) {
      expect(screen.getByText(`Step ${step} of 9`)).toBeTruthy()
      expect((continueButton() as HTMLButtonElement).disabled).toBe(false)
      await act(async () => {
        fireEvent.click(continueButton())
      })
    }

    expect(createUserProfile).toHaveBeenCalledTimes(1)
    expect(createUserProfile.mock.calls[0][0].heardFrom).toEqual({
      source: "tiktok",
      link: "https://www.tiktok.com/@up/video/1",
      detail: undefined,
    })
    expect(refreshUser).toHaveBeenCalled()
    // No redirect yet: the finish screen previews the feed and owns the exit.
    expect(push).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole("button", { name: /see my matches/i }))
    expect(push).toHaveBeenCalledWith("/dashboard")
  })

  it("asks to confirm a new phone number before moving on, and Edit goes back to the field", async () => {
    localStorage.setItem("onboardingFormData", JSON.stringify({ ...COMPLETE, phoneConfirmed: undefined }))
    render(<OnboardingPage />)
    await locationReady()
    fireEvent.click(continueButton())
    expect(screen.getByText("Step 2 of 9")).toBeTruthy()

    fireEvent.click(continueButton())
    expect(screen.getByText("Is this number correct?")).toBeTruthy()
    expect(screen.getAllByText(/234 801 234 5678/).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole("button", { name: "Edit" }))
    expect(screen.getByText("Step 2 of 9")).toBeTruthy()

    fireEvent.click(continueButton())
    fireEvent.click(screen.getByRole("button", { name: /yes, that/i }))
    expect(screen.getByText("Step 3 of 9")).toBeTruthy()
    expect(JSON.parse(localStorage.getItem("onboardingFormData")!).phoneConfirmed).toBe("+2348012345678")
  })

  it("keeps an answered step's Continue enabled after pressing Back", async () => {
    localStorage.setItem("onboardingFormData", JSON.stringify(COMPLETE))
    render(<OnboardingPage />)
    await locationReady()

    fireEvent.click(continueButton())
    expect(screen.getByText("Step 2 of 9")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Back" }))

    expect(screen.getByText("Step 1 of 9")).toBeTruthy()
    await locationReady()
  })

  it("asks where you heard about UP: Other needs a place, social shows the link field", async () => {
    localStorage.setItem("onboardingFormData", JSON.stringify({ ...COMPLETE, heardFrom: undefined }))
    render(<OnboardingPage />)
    await locationReady()

    for (let step = 1; step <= 8; step++) {
      await act(async () => {
        fireEvent.click(continueButton())
      })
    }
    expect(screen.getByText("Step 9 of 9")).toBeTruthy()
    expect((continueButton() as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(screen.getByRole("button", { name: /^Instagram/ }))
    expect(screen.getByLabelText(/Link to the page or video/)).toBeTruthy()
    expect((continueButton() as HTMLButtonElement).disabled).toBe(false)

    fireEvent.click(screen.getByRole("button", { name: /^Other/ }))
    expect((continueButton() as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText(/Where\?/), { target: { value: "A church flyer" } })
    expect((continueButton() as HTMLButtonElement).disabled).toBe(false)

    await act(async () => {
      fireEvent.click(continueButton())
    })
    expect(createUserProfile.mock.calls[0][0].heardFrom).toEqual({
      source: "other",
      link: undefined,
      detail: "A church flyer",
    })
  })
})
