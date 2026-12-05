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
  RiLineChartLine,
  RiMailSendLine,
  RiSettings3Line,
  RiGiftLine,
  RiFlashlightLine,
  RiPriceTag3Line,
  RiComputerLine,
  RiFileCopy2Line,
  RiLinkM,
  RiTrophyLine,
  RiWallet3Line,
  RiRouteLine,
  RiHeartPulseLine,
  RiSeedlingLine,
  RiToolsLine,
} from "react-icons/ri"

import { ANALYTICS_SECTIONS, ANALYTICS_TOOLS } from "@/components/admin/analytics-sections"

export interface AdminNavItem {
  label: string
  href: string
  icon: IconType
  /** Hidden from plain admins. */
  superAdminOnly?: boolean
  /** Match nested routes (e.g. /users/[id]) as this item. */
  matchNested?: boolean
  /** Other routes that count as this item (an analytics section's pages). */
  matches?: string[]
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
function pagesOf(key: string): string[] {
  return ANALYTICS_SECTIONS.find((s) => s.key === key)?.pages.map((p) => p.href) ?? []
}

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
    label: "Analytics",
    items: [
      { label: "Overview", href: "/dashboard/admin/analytics", icon: RiHeartPulseLine },
      { label: "Growth", href: pagesOf("growth")[0], icon: RiSeedlingLine, matches: pagesOf("growth") },
      { label: "User flow", href: pagesOf("flow")[0], icon: RiRouteLine, matches: pagesOf("flow") },
      { label: "Engagement", href: pagesOf("engagement")[0], icon: RiLineChartLine, matches: pagesOf("engagement") },
      { label: "Marketing email", href: "/dashboard/admin/marketing/email", icon: RiMailSendLine, superAdminOnly: true },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Settings", href: "/dashboard/admin/settings", icon: RiSettings3Line, superAdminOnly: true },
      ...ANALYTICS_TOOLS.map((t) => ({ label: t.label, href: t.href, icon: RiToolsLine })),
    ],
  },
]

/**
 * Longest-prefix match, so /users/pending highlights "Pending approvals" rather than "Users"
 * even though both are prefixes of the path.
 */
export function activeAdminHref(pathname: string): string | null {
  let best: string | null = null
  let bestLen = -1
  const consider = (route: string, href: string) => {
    const hit = pathname === route || (route !== "/dashboard/admin" && pathname.startsWith(route + "/"))
    if (hit && route.length > bestLen) {
      best = href
      bestLen = route.length
    }
  }
  for (const group of ADMIN_NAV) {
    for (const item of group.items) {
      consider(item.href, item.href)
      // A section's pages count as the section, and beat the shorter "Overview" prefix.
      for (const m of item.matches ?? []) consider(m, item.href)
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
