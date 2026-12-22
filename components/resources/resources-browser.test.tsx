import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true, user: { firstName: "Ada" } },
  prompt: vi.fn(),
  modal: vi.fn(),
  recordAdd: vi.fn(),
  readOnly: false,
}))
vi.mock("@/lib/auth-context", () => ({ useAuth: () => mocks.auth }))
vi.mock("@/hooks/use-category-data", () => ({ useCategoryData: () => ({ counts: null }) }))
vi.mock("@/hooks/use-online-status", () => ({ useReadOnly: () => mocks.readOnly }))
vi.mock("@/components/playlists/playlist-browse", () => ({ PlaylistHero: () => null }))
vi.mock("@/components/sign-up-better-experience-popup", () => ({ promptGuestSignUp: mocks.prompt }))
vi.mock("@/lib/api-client", () => ({ default: { recordFeedPlaylistAdd: mocks.recordAdd } }))
vi.mock("@/lib/fetch-public-hub-page", () => ({
  fetchPublicHubPage: vi.fn(async () => ({
    items: [{ _id: "r1", title: "Excel course", description: "Learn Excel", category: "course" }],
    lastId: null,
    hasMore: false,
  })),
}))
vi.mock("@/components/add-to-playlist-modal", () => ({
  default: (props: { item: unknown; onItemAddedToPlaylist: () => void }) => {
    mocks.modal(props.item)
    return <button onClick={props.onItemAddedToPlaylist}>pick a list</button>
  },
}))

import { ResourcesBrowser } from "./resources-browser"

const LABEL = "Add Excel course to a playlist"

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://api.test")
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ data: { resources: [] } }) })))
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} })
  mocks.auth = { isAuthenticated: true, user: { firstName: "Ada" } }
  mocks.readOnly = false
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe("adding a resource to a playlist from the resources feed", () => {
  it("opens the playlist picker with the resource, and records the add", async () => {
    render(<ResourcesBrowser category="tech" onCategory={() => {}} />)
    fireEvent.click(await screen.findByRole("button", { name: LABEL }))
    expect(mocks.modal).toHaveBeenCalledWith(expect.objectContaining({ _id: "r1", title: "Excel course", type: "resource" }))
    fireEvent.click(screen.getByText("pick a list"))
    expect(mocks.recordAdd).toHaveBeenCalledWith("resource", "r1")
  })

  it("asks a guest to sign up instead", async () => {
    mocks.auth = { isAuthenticated: false, user: null as never }
    render(<ResourcesBrowser category="tech" onCategory={() => {}} />)
    fireEvent.click(await screen.findByRole("button", { name: LABEL }))
    expect(mocks.prompt).toHaveBeenCalledWith({ action: "playlist", kind: "resource", id: "r1" }, expect.any(String))
    expect(mocks.modal).not.toHaveBeenCalled()
  })

  it("hides the button offline", async () => {
    mocks.readOnly = true
    render(<ResourcesBrowser category="tech" onCategory={() => {}} />)
    await screen.findByText("Excel course")
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull()
  })
})
