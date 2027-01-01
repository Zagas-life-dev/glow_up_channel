"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ComponentType, SVGProps } from "react"
import {
  RiHomeLine,
  RiHomeFill,
  RiPlayList2Line,
  RiPlayList2Fill,
  RiSearchLine,
  RiSearchFill,
  RiUserLine,
  RiUserFill,
  RiCheckboxCircleLine,
  RiCheckboxCircleFill,
  RiArrowLeftLine,
  RiLoginBoxLine,
  RiUserAddLine,
} from "react-icons/ri"
import { cn } from "@/lib/utils"
import { useUnreadNotifications } from "@/lib/use-unread-notifications"
import { UnreadBadge } from "@/components/notifications/notification-bell"
import { useGoBack } from "@/hooks/use-go-back"
import { useNavAudience } from "@/hooks/use-nav-audience"
import { useIsKnownVisitor } from "@/lib/visitor-state"
import { useReelsMode } from "@/lib/reels-mode"
import { SeasonalLogoTopper, SeasonalNavTrim } from "@/components/seasonal/seasonal-decor"

type NavIcon = ComponentType<SVGProps<SVGSVGElement>>

/**
 * A tab that navigates, or one that runs an action (only Back, so far).
 * `activeIcon` is the filled variant — state is carried by weight and colour, never by size,
 * so the bar's geometry is identical on every route.
 */
type NavItem =
  | { kind: "link"; name: string; icon: NavIcon; activeIcon?: NavIcon; path: string }
  | { kind: "action"; name: string; icon: NavIcon; action: "back" }

/** Signed-in tabs — the app's primary navigation. */
const MEMBER_ITEMS: NavItem[] = [
  { kind: "link", name: "Home", icon: RiHomeLine, activeIcon: RiHomeFill, path: "/" },
  { kind: "link", name: "Playlists", icon: RiPlayList2Line, activeIcon: RiPlayList2Fill, path: "/playlists" },
  { kind: "link", name: "Search", icon: RiSearchLine, activeIcon: RiSearchFill, path: "/search" },
  { kind: "link", name: "Tracker", icon: RiCheckboxCircleLine, activeIcon: RiCheckboxCircleFill, path: "/tracker" },
  { kind: "link", name: "Profile", icon: RiUserLine, activeIcon: RiUserFill, path: "/profile" },
]

/**
 * Signed-out tabs.
 *
 * Home, Playlists, Search and Tracker are all gated or empty without an account, so handing
 * a visitor those as the primary navigation is four dead ends. These three are a way out of
 * the page and two ways into the product.
 *
 * There used to be a fourth, "Profile", which pointed at /login — the same destination as
 * "Sign in" sitting right beside it. Two tabs, one place. It is gone.
 */
const GUEST_ITEMS: NavItem[] = [
  { kind: "action", name: "Back", icon: RiArrowLeftLine, action: "back" },
  { kind: "link", name: "Sign in", icon: RiLoginBoxLine, path: "/login" },
  { kind: "link", name: "Sign up", icon: RiUserAddLine, path: "/signup" },
]

/** Signed out, but this browser has an account: one way in, no "Sign up". */
const KNOWN_GUEST_ITEMS: NavItem[] = [
  { kind: "action", name: "Back", icon: RiArrowLeftLine, action: "back" },
  { kind: "link", name: "Welcome back, log in", icon: RiLoginBoxLine, path: "/login" },
]

export default function AppBottomNav() {
  const pathname = usePathname()
  const { isMember, userId } = useNavAudience()
  const goBack = useGoBack()
  // Notifications live on the profile page, so their unread count sits on the Profile tab.
  const unreadNotifications = useUnreadNotifications()

  const known = useIsKnownVisitor()
  const items: NavItem[] = isMember
    ? MEMBER_ITEMS.map((item) =>
        item.kind === "link" && item.name === "Profile" && userId
          ? { ...item, path: `/profile/${userId}` }
          : item,
      )
    : known
      ? KNOWN_GUEST_ITEMS
      : GUEST_ITEMS

  const isActive = (item: NavItem) => {
    // Back is a control, not a destination, so it never lights up.
    if (item.kind === "action") return false
    const path = item.path
    if (path === "/") return pathname === "/"
    if (path === "/tracker") return pathname?.startsWith("/tracker")
    // Settings lives under /profile/settings but is not a tab, so "Profile" must
    // not light up while the user is in there.
    if (path.startsWith("/profile")) {
      return pathname?.startsWith("/profile") && !pathname.startsWith("/profile/settings")
    }
    return pathname?.startsWith(path)
  }

  const reels = useReelsMode()
  const activeIndex = items.findIndex((item) => isActive(item))
  const topperIndex = activeIndex >= 0 ? activeIndex : items.length - 1

  if (
    pathname?.startsWith("/login") ||
    pathname?.startsWith("/signup") ||
    pathname?.startsWith("/dashboard/provider/posting") ||
    pathname?.startsWith("/onboarding")
  ) {
    return null
  }

  return (
    <nav
      className={cn("stays-put fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card font-sans text-foreground lg:hidden", reels && "dark")}
      aria-label="Main navigation"
    >
      {/* Christmas lights / Easter eggs along the top edge (components/seasonal/). */}
      <SeasonalNavTrim />
      <div className="mx-auto flex max-w-lg items-stretch px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        {items.map((item, index) => {
          const active = isActive(item)
          // The seasonal hat/ears sit on the active tab; with none active (a guest
          // on most pages) they go on the last tab so mobile still gets one.
          const wearsTopper = topperIndex === index
          const Icon = active && item.kind === "link" && item.activeIcon ? item.activeIcon : item.icon

          const inner = (
            <>
              {/* UP active state: a navy pill behind the icon (cream on dark). The pill is
                  always there at the same size, so nothing reflows when it lights up. */}
              <span
                aria-hidden
                className={cn(
                  "relative flex h-[30px] w-[52px] items-center justify-center rounded-full transition-colors",
                  active ? "bg-up-solid" : "bg-transparent",
                )}
              >
                <Icon
                  className={cn(
                    "h-[1.3rem] w-[1.3rem] shrink-0 transition-colors",
                    active ? "text-up-orange dark:text-up-navy" : "text-muted-foreground",
                  )}
                  aria-hidden
                />
                {/* Santa hat / bunny ears on the active tab, in season. */}
                {wearsTopper && <SeasonalLogoTopper size="sm" />}
                {item.kind === "link" && item.name === "Profile" && isMember ? (
                  <UnreadBadge count={unreadNotifications} className="absolute -right-0.5 -top-1" />
                ) : null}
              </span>
              <span
                className={cn(
                  "max-w-full truncate text-[11px] leading-none tracking-tight transition-colors",
                  active ? "font-bold text-foreground" : "font-semibold text-muted-foreground",
                )}
              >
                {item.name}
              </span>
            </>
          )

          // One class for every tab, active or not — identical height, padding and icon size.
          const tabClass =
            "relative flex min-h-[3.5rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-up-sm px-0.5 pt-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-up-orange"

          if (item.kind === "action") {
            return (
              <button key={item.name} type="button" onClick={goBack} className={tabClass}>
                {inner}
              </button>
            )
          }

          return (
            <Link
              key={item.path + item.name}
              href={item.path}
              {...(active ? { "aria-current": "page" as const } : {})}
              className={tabClass}
            >
              {inner}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
