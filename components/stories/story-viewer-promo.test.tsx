/**
 * Extreme promotions pop up full screen inside Stories after every 3–5 listing
 * slides (here pinned to 3), with the whole photo, and tapping carries on.
 */
import { afterEach, beforeAll, expect, it, vi } from "vitest"
import { act } from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ isAuthenticated: false, profile: null }) }))
vi.mock("@/contexts/tracker-context", () => ({ useOptionalTracker: () => null }))
vi.mock("@/lib/media/holdout", () => ({ useMediaHidden: () => true }))
vi.mock("@/components/seasonal/season-context", () => ({ useSeason: () => ({ season: null }) }))
vi.mock("@/components/seasonal/story-season-frame", () => ({ StorySeasonFrame: () => null, StorySeasonString: () => null }))
vi.mock("@/lib/tracking", () => ({ setTrackingSurface: vi.fn(), trackApply: vi.fn(), trackSave: vi.fn(), trackStoryEngaged: vi.fn() }))
vi.mock("@/lib/listing-impressions", () => ({ queueListingImpression: vi.fn(), SEEN_DWELL_MS: 2000 }))
vi.mock("@/lib/traffic", () => ({ trackOutbound: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ default: {} }))
vi.mock("@/lib/stories/store", () => ({
  closeStoryViewer: vi.fn(), flushStoryEvents: vi.fn(), markSeen: vi.fn(), newSessionId: () => "s1",
  patchStories: vi.fn(), queueStoryEvent: vi.fn(), rememberStoryReturn: vi.fn(), setSavedPlaylist: vi.fn(),
}))
vi.mock("@/components/stories/story-promo-break", async (orig) => ({
  ...(await orig<typeof import("@/components/stories/story-promo-break")>()),
  nextPromoGap: () => 3,
}))
import { StoryViewer } from "@/components/stories/story-viewer"
import type { Story, StoryItem } from "@/lib/stories/api"

beforeAll(() => {
  window.matchMedia = window.matchMedia || ((() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never)
})
afterEach(cleanup)

const item = (id: string, over: Partial<StoryItem> = {}): StoryItem => ({
  id, type: "opportunity", title: `Listing ${id}`, org: "Org", place: "Lagos", image: null, blurb: null,
  closes: null, closesLabel: null, url: `/opportunities/${id}`, applyUrl: null, carry: 0, ...over,
})
const story = (id: string, kind: Story["kind"], items: StoryItem[]): Story => ({
  id, kind, categoryId: null, title: id, subtitle: null, reason: null, urgent: false, seen: false, seenIds: [], items,
})

it("pops the extreme promo after 3 slides, whole photo, and tapping carries on", async () => {
  const promo = item("p1", { title: "Bootcamp", image: "https://res.cloudinary.com/x/full.jpg", promoted: true })
  const stories = [
    story("featured", "featured", [promo]),
    story("digest", "digest", [item("a"), item("b"), item("c"), item("d"), item("e")]),
  ]
  render(<StoryViewer stories={stories} startIndex={1} source="rail" showTutorial={false} onClose={() => {}} />)
  const featured = () => screen.queryByRole("dialog", { name: "Featured: Bootcamp" })

  // Slides 1–3: no promo.
  for (let i = 0; i < 2; i++) {
    expect(featured()).toBeNull()
    await act(async () => fireEvent.keyDown(window, { key: "ArrowRight" }))
  }
  expect(screen.getByText("Listing c")).toBeTruthy()
  expect(featured()).toBeNull()
  // The 4th slide arrives: the promo pops up over it first.
  await act(async () => fireEvent.keyDown(window, { key: "ArrowRight" }))
  expect(featured()).not.toBeNull()
  expect(featured()!.querySelector("img")!.getAttribute("src")).toBe("https://res.cloudinary.com/x/full.jpg")
  // Tap carries on, back to slide 4.
  await act(async () => fireEvent.click(featured()!))
  expect(featured()).toBeNull()
  expect(screen.getByText("Listing d")).toBeTruthy()
})
