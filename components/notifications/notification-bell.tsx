"use client"

/**
 * Bell button with the unread badge. Used in the home bar on phones; the desktop
 * sidebar has its own "Notifications" row (app-sidebar.tsx) that reads the same count.
 */

import Link from "next/link"
import { RiNotification3Line } from "react-icons/ri"
import { cn } from "@/lib/utils"
import { badgeLabel, useUnreadNotifications } from "@/lib/use-unread-notifications"

export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null
  return (
    <span
      className={cn(
        "flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-up-orange px-1 text-[11px] font-bold leading-none tabular-nums text-white",
        className,
      )}
    >
      {badgeLabel(count)}
    </span>
  )
}

export function NotificationBell({ className }: { className?: string }) {
  const unread = useUnreadNotifications()
  return (
    <Link
      href="/notifications"
      aria-label={unread > 0 ? `Notifications, ${badgeLabel(unread)} unread` : "Notifications"}
      className={cn(
        "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-up-fill focus-visible:ring-2 focus-visible:ring-up-orange",
        className,
      )}
    >
      <RiNotification3Line className="h-[1.3rem] w-[1.3rem]" aria-hidden />
      <UnreadBadge count={unread} className="absolute -right-0.5 -top-0.5 ring-2 ring-up-bar" />
    </Link>
  )
}
