import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

const mocks = vi.hoisted(() => ({
  getChannel: vi.fn(),
  createChannelPost: vi.fn(),
  deleteChannelPost: vi.fn(),
  reactToChannelPost: vi.fn(),
  voteInChannelPoll: vi.fn(),
}))
vi.mock("@/lib/groups", () => ({ ...mocks, REACTION_KEYS: ["like", "love", "fire", "laugh", "clap"] }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode; className?: string }) => <a href={p.href} className={p.className}>{p.children}</a> }))

import { GroupChannel } from "./group-channel"
import type { ChannelPost } from "@/lib/groups"

const zero = { like: 0, love: 0, fire: 0, laugh: 0, clap: 0 }
const textPost: ChannelPost = {
  _id: "p1",
  author: { _id: "u1", firstName: "Ada", lastName: "Obi", profileImage: null, role: "owner" },
  text: "Shell closes Friday, apply at https://shell.com/jobs today",
  poll: null,
  listing: null,
  reactions: { ...zero, fire: 2 },
  myReaction: null,
  canDelete: false,
  createdAt: new Date().toISOString(),
}
const pollPost: ChannelPost = {
  ...textPost,
  _id: "p2",
  text: "",
  reactions: zero,
  poll: { question: "Study Saturday?", options: [{ id: "a", text: "Yes", votes: 0 }, { id: "b", text: "No", votes: 0 }], totalVotes: 0, myVote: null },
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("GroupChannel", () => {
  it("viewers see posts, a clickable link, reaction counts and no composer", async () => {
    mocks.getChannel.mockResolvedValue({ posts: [textPost], canPost: false, hasMore: false })
    const seen = vi.fn()
    render(<GroupChannel playlistId="g1" items={[]} onSeen={seen} />)
    expect(await screen.findByText(/Only the owner and editors post here/)).toBeTruthy()
    expect(screen.queryByLabelText("Post text")).toBeNull()
    expect(screen.getByRole("link", { name: "https://shell.com/jobs" }).getAttribute("target")).toBe("_blank")
    expect(screen.getByLabelText("Fire, 2")).toBeTruthy()
    expect(screen.getByText("owner")).toBeTruthy()
    expect(seen).toHaveBeenCalled()
  })

  it("reacting sends the key and shows the updated count", async () => {
    mocks.getChannel.mockResolvedValue({ posts: [textPost], canPost: false, hasMore: false })
    mocks.reactToChannelPost.mockResolvedValue({ post: { ...textPost, reactions: { ...zero, fire: 3 }, myReaction: "fire" } })
    render(<GroupChannel playlistId="g1" items={[]} />)
    fireEvent.click(await screen.findByLabelText("Fire, 2"))
    await waitFor(() => expect(screen.getByLabelText("Fire, 3").getAttribute("aria-pressed")).toBe("true"))
    expect(mocks.reactToChannelPost).toHaveBeenCalledWith("g1", "p1", "fire")
  })

  it("voting shows percentages", async () => {
    mocks.getChannel.mockResolvedValue({ posts: [pollPost], canPost: false, hasMore: false })
    mocks.voteInChannelPoll.mockResolvedValue({
      post: { ...pollPost, poll: { ...pollPost.poll!, options: [{ id: "a", text: "Yes", votes: 1 }, { id: "b", text: "No", votes: 0 }], totalVotes: 1, myVote: "a" } },
    })
    render(<GroupChannel playlistId="g1" items={[]} />)
    fireEvent.click(await screen.findByRole("button", { name: /Yes/ }))
    await waitFor(() => expect(screen.getByText("100%")).toBeTruthy())
    expect(mocks.voteInChannelPoll).toHaveBeenCalledWith("g1", "p2", "a")
  })

  it("posters can send a poll with a listing from the playlist", async () => {
    mocks.getChannel.mockResolvedValue({ posts: [], canPost: true, hasMore: false })
    mocks.createChannelPost.mockImplementation(async (_id, body) => ({ post: { ...pollPost, _id: "new", poll: { ...pollPost.poll!, question: body.poll.question } } }))
    render(<GroupChannel playlistId="g1" items={[{ contentId: "j1", contentType: "job", title: "Graduate Trainee" }]} />)
    expect(await screen.findByText("No posts yet")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /Poll/ }))
    fireEvent.change(screen.getByLabelText("Poll question"), { target: { value: "Who is applying?" } })
    const post = screen.getByRole("button", { name: /Post$/ })
    expect((post as HTMLButtonElement).disabled).toBe(true) // half-made poll can't be sent
    fireEvent.change(screen.getByLabelText("Option 1"), { target: { value: "Me" } })
    fireEvent.change(screen.getByLabelText("Option 2"), { target: { value: "Not me" } })
    fireEvent.click(screen.getByRole("button", { name: /Listing/ }))
    fireEvent.change(screen.getByLabelText("Listing to share"), { target: { value: "job:j1" } })
    fireEvent.click(post)

    await waitFor(() =>
      expect(mocks.createChannelPost).toHaveBeenCalledWith("g1", {
        poll: { question: "Who is applying?", options: ["Me", "Not me"] },
        listing: { contentType: "job", contentId: "j1" },
      }),
    )
    expect(await screen.findByText("Who is applying?")).toBeTruthy()
  })
})
