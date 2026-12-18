"use client"

/** Groups and shared tracking. Backend: latest-glowup-channel/src/routes/groups.js. */

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080"

function authHeaders(): HeadersInit {
  const out: Record<string, string> = { "Content-Type": "application/json" }
  try {
    const token = localStorage.getItem("accessToken")
    if (token) out.Authorization = `Bearer ${token}`
  } catch {
    // Storage blocked.
  }
  return out
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE_URL}/api${path}`, {
    method,
    headers: authHeaders(),
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) {
    throw Object.assign(new Error(json?.message || "Request failed"), { status: res.status, code: json?.code })
  }
  return (json.data ?? {}) as T
}

export type GroupActivity = {
  _id: string
  type: "member_joined" | "member_left" | "item_added" | "item_removed" | "status_changed" | "deadline_soon"
  actor: { _id: string; firstName: string | null } | null
  title: string | null
  status: string | null
  createdAt: string
}

export type GroupTrackingItem = {
  contentId: string
  contentType: string
  myStatus: string | null
  members: { userId: string; firstName: string | null; label: string }[]
  applied: number
}

export type DirectStatus = "started" | "submitted" | "not_for_me"

const p = (id: string) => `/playlists/${encodeURIComponent(id)}`

export const createInviteLink = (id: string) => request<{ inviteLink: { token: string; expiresAt: string } }>("POST", `${p(id)}/invite-link`)
export const revokeInviteLink = (id: string) => request<object>("DELETE", `${p(id)}/invite-link`)
export const joinGroup = (token: string) => request<{ playlistId: string; already?: boolean; role?: "viewer" | "editor" }>("POST", `/playlists/join/${encodeURIComponent(token)}`)
export const getGroupActivity = (id: string) => request<{ activity: GroupActivity[] }>("GET", `${p(id)}/activity`)
export const getGroupTracking = (id: string) =>
  request<{ memberCount: number; myStatusVisible: boolean | null; items: GroupTrackingItem[] }>("GET", `${p(id)}/tracking`)
export const getMyStatuses = (id: string) => request<{ statuses: Record<string, string> }>("GET", `${p(id)}/my-status`)
export const setGroupStatus = (id: string, contentType: string, contentId: string, status: DirectStatus) =>
  request<{ status: string }>("POST", `${p(id)}/status`, { contentType, contentId, status })
export const setStatusVisible = (id: string, statusVisible: boolean) =>
  request<{ statusVisible: boolean }>("PATCH", `${p(id)}/members/me`, { statusVisible })
export const leavePlaylist = (id: string) => request<object>("DELETE", `${p(id)}/members/me`)

// Channel: owner + editors post, every member reads, reacts and votes.
export type ReactionKey = "like" | "love" | "fire" | "laugh" | "clap"
export const REACTION_KEYS: ReactionKey[] = ["like", "love", "fire", "laugh", "clap"]

export type ChannelPost = {
  _id: string
  author: { _id: string; firstName: string | null; lastName: string | null; profileImage: string | null; role: "owner" | "editor" | "viewer" | null }
  text: string
  poll: { question: string; options: { id: string; text: string; votes: number }[]; totalVotes: number; myVote: string | null } | null
  listing: { contentType: string; contentId: string; title: string | null } | null
  reactions: Record<ReactionKey, number>
  myReaction: ReactionKey | null
  canDelete: boolean
  createdAt: string
}

export type NewChannelPost = {
  text?: string
  poll?: { question: string; options: string[] }
  listing?: { contentType: string; contentId: string }
}

export const getChannel = (id: string, before?: string) =>
  request<{ posts: ChannelPost[]; canPost: boolean; hasMore: boolean }>(
    "GET",
    `${p(id)}/channel${before ? `?before=${encodeURIComponent(before)}` : ""}`,
  )
export const getChannelUnread = (id: string) => request<{ unread: number }>("GET", `${p(id)}/channel/unread`)
export const createChannelPost = (id: string, body: NewChannelPost) => request<{ post: ChannelPost }>("POST", `${p(id)}/channel`, body)
export const deleteChannelPost = (id: string, postId: string) => request<object>("DELETE", `${p(id)}/channel/${encodeURIComponent(postId)}`)
export const reactToChannelPost = (id: string, postId: string, key: ReactionKey | null) =>
  request<{ post: ChannelPost }>("PUT", `${p(id)}/channel/${encodeURIComponent(postId)}/reaction`, { key })
export const voteInChannelPoll = (id: string, postId: string, optionId: string | null) =>
  request<{ post: ChannelPost }>("PUT", `${p(id)}/channel/${encodeURIComponent(postId)}/vote`, { optionId })

/** The viewer's own status as a badge on any playlist item. */
export const MY_STATUS_LABEL: Record<string, string> = {
  pending: "Looking",
  started: "Started",
  submitted: "Submitted",
  accepted: "Got it",
  declined: "Closed",
  no_response: "Closed",
  not_for_me: "Not for me",
  used: "Used",
  not_useful: "Not useful",
  other: "Didn't apply",
  unknown: "No answer",
}

export function inviteUrl(token: string) {
  const origin = typeof window !== "undefined" ? window.location.origin : ""
  return `${origin}/playlists/join/${token}`
}
