"use client"

/**
 * Notifications: everything UP tells you in one list (playlist and creator updates,
 * group activity, listing requests, and soon replies to your feedback). Each row is
 * also sent as a push; tapping either opens the same link.
 *
 * Reached from the bell at the top of your own profile (its count also sits on the
 * Profile tab and the sidebar's My profile). /inbox redirects here.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import type { IconType } from "react-icons"
import {
  RiNotification3Line,
  RiLoader4Line,
  RiCheckDoubleLine,
  RiPlayList2Line,
  RiUserFollowLine,
  RiAddBoxLine,
  RiChat3Line,
  RiGroupLine,
  RiMegaphoneLine,
  RiTimerLine,
  RiLinkM,
  RiTrophyLine,
  RiUserStarLine,
} from "react-icons/ri"
import { Skeleton } from "@/components/ui/skeleton"
import { SectionEyebrow } from "@/components/feedback/status-bar"
import { PageShell } from "@/components/layout/page-shell"
import { AuthRequiredCard } from "@/components/auth-required-card"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import { getInbox, markInboxRead, type InboxItem } from "@/lib/subscriptions"
import { refreshUnreadNotifications } from "@/lib/use-unread-notifications"

const PAGE_SIZE = 30

/** One Ri icon per kind of notice (never emojis). Unknown kinds get the bell. */
const KIND_ICON: Record<string, IconType> = {
  playlist_subscribed: RiUserFollowLine,
  playlist_update: RiPlayList2Line,
  listing_added: RiAddBoxLine,
  creator_subscribed: RiUserFollowLine,
  creator_update: RiUserStarLine,
  feedback_reply: RiChat3Line,
  feedback_new: RiChat3Line,
  group_activity: RiGroupLine,
  group_channel: RiMegaphoneLine,
  group_deadline: RiTimerLine,
  listing_request: RiLinkM,
  program_available: RiTrophyLine,
  founders_batch: RiTrophyLine,
}

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "just now"
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

export default function NotificationsPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const [items, setItems] = useState<InboxItem[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getInbox()
      setItems(data.items)
      setUnread(data.unread)
      setHasMore(data.items.length >= PAGE_SIZE)
      refreshUnreadNotifications(data.unread)
      setError(null)
    } catch (err) {
      setError((err as Error).message || "Couldn't load your notifications")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthenticated) void load()
    else if (!authLoading) setLoading(false)
  }, [isAuthenticated, authLoading, load])

  const loadMore = async () => {
    const last = items[items.length - 1]
    if (!last || loadingMore) return
    setLoadingMore(true)
    try {
      const data = await getInbox(last.createdAt)
      setItems((list) => [...list, ...data.items])
      setHasMore(data.items.length >= PAGE_SIZE)
    } catch {
      // Leave the button so they can try again.
    } finally {
      setLoadingMore(false)
    }
  }

  const markAll = async () => {
    await markInboxRead().catch(() => {})
    setItems((list) => list.map((i) => ({ ...i, readAt: i.readAt ?? new Date().toISOString() })))
    setUnread(0)
    refreshUnreadNotifications(0)
  }

  const openItem = (item: InboxItem) => {
    if (item.readAt) return
    const next = Math.max(0, unread - 1)
    setItems((list) => list.map((i) => (i._id === item._id ? { ...i, readAt: new Date().toISOString() } : i)))
    setUnread(next)
    refreshUnreadNotifications(next)
    void markInboxRead([item._id]).catch(() => {})
  }

  // Same sign-in wall as every other members-only page.
  if (!isAuthenticated && !authLoading) {
    return <AuthRequiredCard description="Your notifications live in your account." showSignUp />
  }

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-2xl pb-6 pt-4 sm:px-2 sm:pt-6">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <SectionEyebrow>{unread > 0 ? `${unread > 99 ? "99+" : unread} new` : "All caught up"}</SectionEyebrow>
            <h1 className="mt-0.5 font-display text-[28px] font-bold leading-tight text-foreground">Notifications</h1>
          </div>
          {unread > 0 ? (
            <Button type="button" variant="outline" onClick={markAll} className="h-10 shrink-0 rounded-full px-3.5">
              <RiCheckDoubleLine className="mr-1.5 h-4 w-4" aria-hidden />
              <span className="sm:hidden">Read all</span>
              <span className="hidden sm:inline">Mark all read</span>
            </Button>
          ) : null}
        </div>

        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[72px] w-full rounded-up-xl" />)}
          </div>
        ) : error ? (
          <div className="rounded-up-xl border border-border bg-card p-6 text-center">
            <p className="text-sm text-foreground">{error}</p>
            <Button type="button" variant="outline" onClick={() => void load()} className="mt-3 h-10 rounded-full">Try again</Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-up-2xl border border-dashed border-border px-6 py-14 text-center">
            <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-up-md bg-up-fill text-foreground">
              <RiNotification3Line className="h-6 w-6" aria-hidden />
            </span>
            <p className="font-display text-lg font-bold text-foreground">You&apos;re all caught up</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
              Replies from UP, new subscribers and updates from playlists you follow land here.
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border overflow-hidden rounded-up-xl border border-border bg-card">
              {items.map((item) => {
                const Icon = KIND_ICON[item.kind] ?? RiNotification3Line
                const unreadRow = !item.readAt
                return (
                  <li key={item._id}>
                    <Link
                      href={item.url || "/"}
                      onClick={() => openItem(item)}
                      className={cn("group flex min-h-[72px] items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-up-fill sm:px-[18px]", unreadRow && "bg-up-orange-tint")}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "grid h-11 w-11 shrink-0 place-items-center rounded-up-md",
                          unreadRow ? "bg-up-orange text-[#0B1233]" : "bg-up-fill text-foreground",
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start gap-2">
                          <span className={cn("min-w-0 flex-1 text-[15px] leading-snug text-foreground group-hover:text-up-orange-ink", unreadRow ? "font-bold" : "font-semibold")}>
                            {item.title}
                          </span>
                          <span className="shrink-0 pt-0.5 text-[12px] tabular-nums text-muted-foreground">{timeAgo(item.createdAt)}</span>
                        </span>
                        {item.body ? <span className="mt-0.5 line-clamp-2 block text-[13px] text-muted-foreground">{item.body}</span> : null}
                      </span>
                      {unreadRow ? <span className="sr-only">Unread</span> : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
            {hasMore ? (
              <div className="mt-4 flex justify-center">
                <Button type="button" variant="outline" onClick={() => void loadMore()} disabled={loadingMore} className="h-10 rounded-full">
                  {loadingMore ? <RiLoader4Line className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : null}
                  Show older
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </PageShell>
  )
}
