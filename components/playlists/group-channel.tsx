"use client"

/**
 * Channel tab of a group playlist: a WhatsApp-channel style feed.
 * Owner + editors post (text, a poll, a listing from this playlist); every member
 * reads, reacts and votes. Reactions are icons, never emoji.
 * Backend: latest-glowup-channel/src/services/groupChannelService.js.
 */

import Link from "next/link"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import type { IconType } from "react-icons"
import {
  RiAddLine,
  RiBarChartHorizontalLine,
  RiCheckboxCircleFill,
  RiCloseLine,
  RiDeleteBinLine,
  RiEmotionLaughFill,
  RiEmotionLine,
  RiFireFill,
  RiHandHeartFill,
  RiHeart3Fill,
  RiLoader4Line,
  RiMegaphoneLine,
  RiPlayList2Fill,
  RiSendPlane2Fill,
  RiThumbUpFill,
} from "react-icons/ri"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { playlistItemHref, typeConfigFor } from "@/lib/playlist-item-display"
import {
  REACTION_KEYS,
  createChannelPost,
  deleteChannelPost,
  getChannel,
  reactToChannelPost,
  voteInChannelPoll,
  type ChannelPost,
  type NewChannelPost,
  type ReactionKey,
} from "@/lib/groups"

const REACTION: Record<ReactionKey, { icon: IconType; label: string; color: string }> = {
  like: { icon: RiThumbUpFill, label: "Like", color: "text-sky-500" },
  love: { icon: RiHeart3Fill, label: "Love", color: "text-rose-500" },
  fire: { icon: RiFireFill, label: "Fire", color: "text-up-orange" },
  laugh: { icon: RiEmotionLaughFill, label: "Funny", color: "text-amber-500" },
  clap: { icon: RiHandHeartFill, label: "Support", color: "text-emerald-500" },
}

const MAX_TEXT = 2000
const MAX_OPTIONS = 6
const REFRESH_MS = 30_000

type Item = { _id?: string; contentId?: string; contentType?: string; title?: string }

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "now"
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

/** Plain text with http(s) links made clickable. No HTML is ever injected. */
function Linkified({ text }: { text: string }) {
  const parts: ReactNode[] = []
  const re = /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/gi
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    parts.push(
      <a key={m.index} href={m[0]} target="_blank" rel="noopener noreferrer nofollow" className="break-all font-medium text-up-orange-ink underline underline-offset-2">
        {m[0]}
      </a>,
    )
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground">{parts}</p>
}

function Avatar({ author }: { author: ChannelPost["author"] }) {
  const initial = (author.firstName || "?").charAt(0).toUpperCase()
  if (author.profileImage) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={author.profileImage} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-up-orange-tint text-sm font-bold text-up-orange-ink" aria-hidden>
      {initial}
    </span>
  )
}

/** Merge a fresh first page into what is shown: new posts on top, known ones updated. */
function mergeTop(current: ChannelPost[], fresh: ChannelPost[]) {
  const byId = new Map(fresh.map((p) => [p._id, p]))
  const freshIds = new Set(fresh.map((p) => p._id))
  const oldestFresh = fresh.length ? fresh[fresh.length - 1].createdAt : null
  // Anything inside the fresh page's window that is missing from it was deleted.
  const kept = current
    .filter((p) => freshIds.has(p._id) || (oldestFresh !== null && p.createdAt < oldestFresh))
    .map((p) => byId.get(p._id) ?? p)
  const added = fresh.filter((p) => !current.some((c) => c._id === p._id))
  return [...added, ...kept].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
}

export function GroupChannel({ playlistId, items, onSeen }: { playlistId: string; items: Item[]; onSeen?: () => void }) {
  const [posts, setPosts] = useState<ChannelPost[] | null>(null)
  const [canPost, setCanPost] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const seenRef = useRef(onSeen)
  useEffect(() => {
    seenRef.current = onSeen
  }, [onSeen])

  const refresh = useCallback(async () => {
    try {
      const d = await getChannel(playlistId)
      setCanPost(d.canPost)
      setPosts((cur) => {
        if (cur === null) {
          setHasMore(d.hasMore)
          return d.posts
        }
        return mergeTop(cur, d.posts)
      })
      seenRef.current?.()
    } catch {
      setPosts((cur) => cur ?? [])
    }
  }, [playlistId])

  // Remounted per playlist (key), so the first load always starts from null.
  useEffect(() => {
    void refresh()
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh()
    }, REFRESH_MS)
    return () => window.clearInterval(t)
  }, [refresh])

  const loadMore = async () => {
    if (!posts?.length) return
    setLoadingMore(true)
    try {
      const d = await getChannel(playlistId, posts[posts.length - 1].createdAt)
      setPosts((cur) => [...(cur ?? []), ...d.posts.filter((p) => !cur?.some((c) => c._id === p._id))])
      setHasMore(d.hasMore)
    } catch (err) {
      toast.error((err as Error).message || "Couldn't load older posts")
    } finally {
      setLoadingMore(false)
    }
  }

  const replace = (post: ChannelPost) => setPosts((cur) => (cur ?? []).map((p) => (p._id === post._id ? post : p)))

  const react = async (post: ChannelPost, key: ReactionKey) => {
    try {
      replace((await reactToChannelPost(playlistId, post._id, key)).post)
    } catch (err) {
      toast.error((err as Error).message || "Couldn't react")
    }
  }

  const vote = async (post: ChannelPost, optionId: string) => {
    try {
      replace((await voteInChannelPoll(playlistId, post._id, optionId)).post)
    } catch (err) {
      toast.error((err as Error).message || "Couldn't save your vote")
    }
  }

  const remove = async (post: ChannelPost) => {
    if (!window.confirm("Delete this post for everyone?")) return
    try {
      await deleteChannelPost(playlistId, post._id)
      setPosts((cur) => (cur ?? []).filter((p) => p._id !== post._id))
      toast.success("Post deleted")
    } catch (err) {
      toast.error((err as Error).message || "Couldn't delete the post")
    }
  }

  return (
    <div className="space-y-3">
      {canPost ? (
        <Composer playlistId={playlistId} items={items} onPosted={(p) => setPosts((cur) => [p, ...(cur ?? [])])} />
      ) : posts !== null ? (
        <p className="flex items-center gap-2 rounded-up-xl bg-up-fill px-4 py-3 text-[13px] text-muted-foreground">
          <RiMegaphoneLine className="h-4 w-4 shrink-0" aria-hidden />
          Only the owner and editors post here. You can react and vote.
        </p>
      ) : null}

      {posts === null ? (
        <RiLoader4Line className="mx-auto my-10 h-5 w-5 animate-spin text-muted-foreground" />
      ) : posts.length === 0 ? (
        <div className="rounded-up-xl border border-dashed border-border px-6 py-10 text-center">
          <RiMegaphoneLine className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
          <p className="mt-2 text-sm font-semibold text-foreground">No posts yet</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {canPost ? "Share an update, a deadline or a poll with the group." : "Updates from the group's owner and editors show up here."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {posts.map((post) => (
            <PostCard key={post._id} post={post} onReact={(k) => react(post, k)} onVote={(o) => vote(post, o)} onDelete={() => remove(post)} />
          ))}
        </ul>
      )}

      {hasMore ? (
        <div className="flex justify-center pt-1">
          <Button variant="ghost" size="sm" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? <RiLoader4Line className="h-4 w-4 animate-spin" /> : "Older posts"}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function PostCard({
  post,
  onReact,
  onVote,
  onDelete,
}: {
  post: ChannelPost
  onReact: (k: ReactionKey) => void
  onVote: (optionId: string) => void
  onDelete: () => void
}) {
  const [tray, setTray] = useState(false)
  const used = REACTION_KEYS.filter((k) => post.reactions[k] > 0)
  const name = [post.author.firstName, post.author.lastName].filter(Boolean).join(" ") || "Member"

  return (
    <li className="rounded-up-xl border border-border bg-card px-4 py-3">
      <div className="flex items-start gap-3">
        <Avatar author={post.author} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-bold text-foreground">{name}</span>
            {post.author.role === "owner" || post.author.role === "editor" ? (
              <span className="rounded-full bg-up-fill px-2 py-0.5 text-[11px] font-semibold capitalize text-muted-foreground">{post.author.role}</span>
            ) : null}
            <span className="ml-auto shrink-0 text-[12px] tabular-nums text-muted-foreground">{ago(post.createdAt)}</span>
            {post.canDelete ? (
              <button
                type="button"
                onClick={onDelete}
                aria-label="Delete post"
                className="-mr-2 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-up-fill hover:text-foreground"
              >
                <RiDeleteBinLine className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <div className="mt-1 space-y-3">
            {post.text ? <Linkified text={post.text} /> : null}
            {post.listing ? <ListingCard listing={post.listing} /> : null}
            {post.poll ? <Poll poll={post.poll} onVote={onVote} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {used.map((k) => {
              const R = REACTION[k]
              const mine = post.myReaction === k
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onReact(k)}
                  aria-pressed={mine}
                  aria-label={`${R.label}, ${post.reactions[k]}`}
                  className={cn(
                    "inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-[13px] font-semibold tabular-nums transition-colors",
                    mine ? "border-up-orange bg-up-orange-tint text-foreground" : "border-border bg-up-fill text-muted-foreground hover:text-foreground",
                  )}
                >
                  <R.icon className={cn("h-4 w-4", R.color)} aria-hidden />
                  {post.reactions[k]}
                </button>
              )
            })}
            <div className="relative">
              <button
                type="button"
                onClick={() => setTray((v) => !v)}
                aria-label="Add a reaction"
                aria-expanded={tray}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-up-fill hover:text-foreground"
              >
                <RiEmotionLine className="h-[18px] w-[18px]" />
              </button>
              {tray ? (
                <div className="absolute bottom-full left-0 z-10 mb-1 flex gap-0.5 rounded-full border border-border bg-popover p-1 shadow-lg">
                  {REACTION_KEYS.map((k) => {
                    const R = REACTION[k]
                    return (
                      <button
                        key={k}
                        type="button"
                        title={R.label}
                        aria-label={R.label}
                        onClick={() => {
                          setTray(false)
                          onReact(k)
                        }}
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-110 hover:bg-up-fill",
                          post.myReaction === k && "bg-up-orange-tint",
                        )}
                      >
                        <R.icon className={cn("h-5 w-5", R.color)} />
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

function ListingCard({ listing }: { listing: NonNullable<ChannelPost["listing"]> }) {
  const config = typeConfigFor(listing.contentType)
  return (
    <Link
      href={playlistItemHref(listing)}
      className="flex items-center gap-3 rounded-up-lg border border-border bg-up-fill px-3 py-2.5 transition-colors hover:border-up-orange"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card">
        <RiPlayList2Fill className="h-4 w-4 text-up-orange" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{config.label}</span>
        <span className="block truncate text-sm font-semibold text-foreground">{listing.title || "Open listing"}</span>
      </span>
    </Link>
  )
}

function Poll({ poll, onVote }: { poll: NonNullable<ChannelPost["poll"]>; onVote: (optionId: string) => void }) {
  const voted = poll.myVote !== null
  return (
    <div className="rounded-up-lg border border-border px-3 py-3">
      <p className="flex items-start gap-2 text-sm font-bold text-foreground">
        <RiBarChartHorizontalLine className="mt-0.5 h-4 w-4 shrink-0 text-up-orange" aria-hidden />
        {poll.question}
      </p>
      <div className="mt-2 space-y-1.5">
        {poll.options.map((o) => {
          const pct = poll.totalVotes ? Math.round((o.votes / poll.totalVotes) * 100) : 0
          const mine = poll.myVote === o.id
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => onVote(o.id)}
              aria-pressed={mine}
              className={cn(
                "relative flex min-h-10 w-full items-center gap-2 overflow-hidden rounded-lg border px-3 text-left text-sm transition-colors",
                mine ? "border-up-orange" : "border-border hover:border-foreground/30",
              )}
            >
              {voted ? <span className="absolute inset-y-0 left-0 bg-up-orange-tint transition-[width]" style={{ width: `${pct}%` }} aria-hidden /> : null}
              <span className="relative flex min-w-0 flex-1 items-center gap-2">
                {mine ? <RiCheckboxCircleFill className="h-4 w-4 shrink-0 text-up-orange" aria-hidden /> : null}
                <span className="truncate font-medium text-foreground">{o.text}</span>
              </span>
              {voted ? <span className="relative shrink-0 text-[13px] font-semibold tabular-nums text-muted-foreground">{pct}%</span> : null}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-[12px] text-muted-foreground">
        {poll.totalVotes} {poll.totalVotes === 1 ? "vote" : "votes"}
        {voted ? " · tap your choice again to take it back" : " · tap to vote"}
      </p>
    </div>
  )
}

function Composer({ playlistId, items, onPosted }: { playlistId: string; items: Item[]; onPosted: (p: ChannelPost) => void }) {
  const [text, setText] = useState("")
  const [pollOpen, setPollOpen] = useState(false)
  const [question, setQuestion] = useState("")
  const [options, setOptions] = useState(["", ""])
  const [listingKey, setListingKey] = useState("")
  const [listingOpen, setListingOpen] = useState(false)
  const [sending, setSending] = useState(false)

  const shareable = items.filter((i) => i.contentId && i.contentType)
  const filledOptions = options.map((o) => o.trim()).filter(Boolean)
  const pollReady = pollOpen && question.trim() && filledOptions.length >= 2
  const pollStarted = pollOpen && (question.trim() || filledOptions.length > 0)
  const canSend = !sending && (text.trim() || pollReady || listingKey) && !(pollStarted && !pollReady)

  const reset = () => {
    setText("")
    setPollOpen(false)
    setQuestion("")
    setOptions(["", ""])
    setListingKey("")
    setListingOpen(false)
  }

  const send = async () => {
    if (!canSend) return
    const body: NewChannelPost = {}
    if (text.trim()) body.text = text.trim()
    if (pollReady) body.poll = { question: question.trim(), options: filledOptions }
    if (listingKey) {
      const [contentType, contentId] = listingKey.split(":")
      body.listing = { contentType, contentId }
    }
    setSending(true)
    try {
      const { post } = await createChannelPost(playlistId, body)
      onPosted(post)
      reset()
    } catch (err) {
      toast.error((err as Error).message || "Couldn't post")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="rounded-up-xl border border-border bg-card px-4 py-3">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT))}
        placeholder="Post an update to the group"
        rows={2}
        className="w-full resize-none bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
        aria-label="Post text"
      />

      {listingOpen ? (
        <div className="mt-2 flex items-center gap-2">
          <select
            value={listingKey}
            onChange={(e) => setListingKey(e.target.value)}
            className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            aria-label="Listing to share"
          >
            <option value="">Pick a listing from this playlist</option>
            {shareable.map((i) => (
              <option key={`${i.contentType}:${i.contentId}`} value={`${i.contentType}:${i.contentId}`}>
                {i.title || "Untitled"}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setListingOpen(false)
              setListingKey("")
            }}
            aria-label="Remove listing"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-up-fill"
          >
            <RiCloseLine className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {pollOpen ? (
        <div className="mt-2 space-y-2 rounded-up-lg border border-border p-3">
          <div className="flex items-center gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value.slice(0, 200))}
              placeholder="Ask a question"
              className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-up-orange"
              aria-label="Poll question"
            />
            <button
              type="button"
              onClick={() => {
                setPollOpen(false)
                setQuestion("")
                setOptions(["", ""])
              }}
              aria-label="Remove poll"
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-up-fill"
            >
              <RiCloseLine className="h-4 w-4" />
            </button>
          </div>
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                value={o}
                onChange={(e) => setOptions((cur) => cur.map((x, j) => (j === i ? e.target.value.slice(0, 100) : x)))}
                placeholder={`Option ${i + 1}`}
                className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-up-orange"
                aria-label={`Option ${i + 1}`}
              />
              {options.length > 2 ? (
                <button
                  type="button"
                  onClick={() => setOptions((cur) => cur.filter((_, j) => j !== i))}
                  aria-label={`Remove option ${i + 1}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-up-fill"
                >
                  <RiCloseLine className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ))}
          {options.length < MAX_OPTIONS ? (
            <button
              type="button"
              onClick={() => setOptions((cur) => [...cur, ""])}
              className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-up-orange-ink"
            >
              <RiAddLine className="h-4 w-4" /> Add option
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-2 flex items-center gap-1 border-t border-up-hairline pt-2">
        <button
          type="button"
          onClick={() => setPollOpen(true)}
          disabled={pollOpen}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-up-fill hover:text-foreground disabled:opacity-40"
        >
          <RiBarChartHorizontalLine className="h-4 w-4" /> Poll
        </button>
        <button
          type="button"
          onClick={() => setListingOpen(true)}
          disabled={listingOpen || shareable.length === 0}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-up-fill hover:text-foreground disabled:opacity-40"
        >
          <RiPlayList2Fill className="h-4 w-4" /> Listing
        </button>
        <span className="ml-auto mr-2 text-[12px] tabular-nums text-muted-foreground">{text.length > MAX_TEXT - 200 ? `${MAX_TEXT - text.length}` : ""}</span>
        <Button size="sm" onClick={send} disabled={!canSend} className="gap-1.5 rounded-full">
          {sending ? <RiLoader4Line className="h-4 w-4 animate-spin" /> : <RiSendPlane2Fill className="h-4 w-4" />}
          Post
        </Button>
      </div>
    </div>
  )
}
