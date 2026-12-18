"use client"

/**
 * Notifications: everything UP tells you in one list (playlist and creator updates,
 * group activity, listing requests, and soon replies to your feedback). Each row is
 * also sent as a push; tapping either opens the same link.
 *
 * Reached from the bell (home bar on phones, sidebar on desktop). /inbox redirects here.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { RiNotification3Line, RiLoader4Line, RiCheckDoubleLine } from "react-icons/ri"
import { PageShell } from "@/components/layout/page-shell"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import { getInbox, markInboxRead, type InboxItem } from "@/lib/subscriptions"
import { refreshUnreadNotifications } from "@/lib/use-unread-notifications"

const PAGE_SIZE = 30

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

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-2xl px-0 py-6 sm:px-2">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h1 className="font-display text-[26px] font-bold text-foreground">
            Notifications{unread > 0 ? <span className="ml-2 text-base font-semibold text-up-orange">{unread > 99 ? "99+" : unread} new</span> : null}
          </h1>
          {unread > 0 ? (
            <Button type="button" variant="outline" onClick={markAll} className="h-10">
              <RiCheckDoubleLine className="mr-1.5 h-4 w-4" aria-hidden />
              Mark all read
            </Button>
          ) : null}
        </div>

        {!isAuthenticated && !authLoading ? (
          <p className="text-sm text-muted-foreground">
            <Link href="/login" className="font-semibold text-foreground underline">Sign in</Link> to see your notifications.
          </p>
        ) : loading ? (
          <div className="flex justify-center py-16">
            <RiLoader4Line className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
          </div>
        ) : error ? (
          <div className="py-10 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" onClick={() => void load()} className="mt-3 h-10">Try again</Button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <RiNotification3Line className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
            <p className="font-semibold text-foreground">You&apos;re all caught up</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
              Updates from playlists you save and creators you subscribe to show up here.
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border overflow-hidden rounded-up-lg border border-border bg-card">
              {items.map((item) => (
                <li key={item._id}>
                  <Link
                    href={item.url || "/"}
                    onClick={() => openItem(item)}
                    className={cn("flex min-h-14 gap-3 px-4 py-3 transition-colors hover:bg-up-fill", !item.readAt && "bg-up-orange-tint/40")}
                  >
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", item.readAt ? "bg-transparent" : "bg-up-orange")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground">{item.title}</span>
                      {item.body ? <span className="block text-[13px] text-muted-foreground">{item.body}</span> : null}
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">{timeAgo(item.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {hasMore ? (
              <div className="mt-4 flex justify-center">
                <Button type="button" variant="outline" onClick={() => void loadMore()} disabled={loadingMore} className="h-10">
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
