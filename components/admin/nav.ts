import type { IconType } from "react-icons"
import {
  RiSnowyLine,
  RiDashboardLine,
  RiFileTextLine,
  RiAddCircleLine,
  RiArchiveLine,
  RiInboxUnarchiveLine,
  RiGroupLine,
  RiUserFollowLine,
  RiEyeLine,
  RiBuilding2Line,
  RiMegaphoneLine,
  RiBarChartBoxLine,
  RiLineChartLine,
  RiMailSendLine,
  RiSettings3Line,
  RiGiftLine,
  RiFlashlightLine,
  RiPriceTag3Line,
  RiComputerLine,
  RiMapPin2Line,
  RiPieChartLine,
  RiFileCopy2Line,
  RiLinkM,
  RiTrophyLine,
  RiWallet3Line,
} from "react-icons/ri"

export interface AdminNavItem {
  label: string
  href: string
  icon: IconType
  /** Hidden from plain admins. */
  superAdminOnly?: boolean
  /** Match nested routes (e.g. /users/[id]) as this item. */
  matchNested?: boolean
}

export interface AdminNavGroup {
  label: string
  items: AdminNavItem[]
}

/**
 * Every admin route, grouped. This is the single source of truth for admin navigation —
 * the desktop sidebar, the mobile drawer, and page breadcrumbs all read from it, so a new
 * screen becomes reachable by adding one entry here rather than in three places.
 */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [{ label: "Overview", href: "/dashboard/admin", icon: RiDashboardLine }],
  },
  {
    label: "Content",
    items: [
      { label: "Moderation", href: "/dashboard/admin/content", icon: RiFileTextLine },
      { label: "Duplicates", href: "/dashboard/admin/duplicates", icon: RiFileCopy2Line },
      { label: "Create content", href: "/dashboard/admin/create-content", icon: RiAddCircleLine },
      { label: "Gifts", href: "/dashboard/admin/gifts", icon: RiGiftLine },
      { label: "Seasonal designs", href: "/dashboard/admin/seasons", icon: RiSnowyLine },
      { label: "Past posts", href: "/dashboard/admin/past-posts", icon: RiArchiveLine },
      { label: "Tagging", href: "/dashboard/admin/tagging", icon: RiPriceTag3Line },
      { label: "Local tagger", href: "/dashboard/admin/tagging/local", icon: RiComputerLine },
      { label: "Work with us", href: "/dashboard/admin/work-with-us", icon: RiInboxUnarchiveLine },
      { label: "Listing requests", href: "/dashboard/admin/listing-requests", icon: RiLinkM },
      { label: "Creators Program", href: "/dashboard/admin/creators-program", icon: RiTrophyLine },
    ],
  },
  {
    label: "People",
    items: [
      { label: "Users", href: "/dashboard/admin/users", icon: RiGroupLine, superAdminOnly: true, matchNested: true },
      { label: "Pending approvals", href: "/dashboard/admin/users/pending", icon: RiUserFollowLine, superAdminOnly: true },
      { label: "Poster details", href: "/dashboard/admin/business-upload", icon: RiBuilding2Line, superAdminOnly: true },
      // Not super-admin-only: the screen manages assignments itself, so a plain
      // admin can do the whole job without the super-admin-gated user pages.
      { label: "Monitors", href: "/dashboard/admin/monitors", icon: RiEyeLine },
    ],
  },
  {
    label: "Revenue",
    items: [
      { label: "Promotions", href: "/dashboard/admin/promotions", icon: RiMegaphoneLine, superAdminOnly: true },
      { label: "Extreme", href: "/dashboard/admin/promotions/extreme", icon: RiFlashlightLine, superAdminOnly: true },
      // Full account numbers on screen: super admins only (the API enforces it too).
      { label: "Creator payouts", href: "/dashboard/admin/payouts", icon: RiWallet3Line, superAdminOnly: true },
    ],
  },
  {
    label: "Insights",
    items: [
      { label: "Analytics", href: "/dashboard/admin/analytics", icon: RiBarChartBoxLine },
      { label: "Listing analytics", href: "/dashboard/admin/analytics/listings", icon: RiLineChartLine },
      { label: "Locations", href: "/dashboard/admin/analytics/locations", icon: RiMapPin2Line },
      { label: "Demographics", href: "/dashboard/admin/analytics/demographics", icon: RiPieChartLine },
      { label: "Marketing email", href: "/dashboard/admin/marketing/email", icon: RiMailSendLine, superAdminOnly: true },
    ],
  },
  {
    label: "System",
    items: [{ label: "Settings", href: "/dashboard/admin/settings", icon: RiSettings3Line, superAdminOnly: true }],
  },
]

/**
 * Longest-prefix match, so /users/pending highlights "Pending approvals" rather than "Users"
 * even though both are prefixes of the path.
 */
export function activeAdminHref(pathname: string): string | null {
  let best: string | null = null
  for (const group of ADMIN_NAV) {
    for (const item of group.items) {
      const hit =
        pathname === item.href || (item.href !== "/dashboard/admin" && pathname.startsWith(item.href + "/"))
      if (hit && (best === null || item.href.length > best.length)) best = item.href
    }
  }
  return best
}

export function adminNavFor(isSuperAdmin: boolean): AdminNavGroup[] {
  return ADMIN_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.superAdminOnly || isSuperAdmin),
  })).filter((group) => group.items.length > 0)
}

/** Page title for a route, used by the mobile top bar. */
export function adminTitleFor(pathname: string): string | undefined {
  const href = activeAdminHref(pathname)
  if (!href) return undefined
  for (const group of ADMIN_NAV) {
    for (const item of group.items) if (item.href === href) return item.label
  }
  return undefined
}
