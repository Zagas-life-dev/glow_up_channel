import type { IconType } from "react-icons"
import {
  RiChat3Line,
  RiDashboardLine,
  RiFileTextLine,
  RiAddCircleLine,
  RiInboxUnarchiveLine,
  RiGroupLine,
  RiEyeLine,
  RiBuilding2Line,
  RiMegaphoneLine,
  RiLineChartLine,
  RiMailSendLine,
  RiSettings3Line,
  RiGiftLine,
  RiFlashlightLine,
  RiPriceTag3Line,
  RiLinkM,
  RiTrophyLine,
  RiWallet3Line,
  RiRouteLine,
  RiHeartPulseLine,
  RiSeedlingLine,
  RiBarChartBoxLine,
} from "react-icons/ri"

import { ANALYTICS_SECTIONS } from "@/components/admin/analytics-sections"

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

/**
 * Screens that do one job together share one sidebar entry and a row of tabs
 * (drawn by AdminShell). Every page kept its own URL, so old links still work.
 */
export interface AdminPageGroup {
  key: "moderation" | "providers" | "tagging" | "campaigns"
  pages: { href: string; label: string; superAdminOnly?: boolean }[]
}

export const ADMIN_PAGE_GROUPS: AdminPageGroup[] = [
  {
    key: "moderation",
    pages: [
      { href: "/dashboard/admin/content", label: "Listings" },
      { href: "/dashboard/admin/duplicates", label: "Duplicates" },
      { href: "/dashboard/admin/past-posts", label: "Past posts" },
    ],
  },
  {
    key: "providers",
    pages: [
      { href: "/dashboard/admin/users/pending", label: "Awaiting approval", superAdminOnly: true },
      { href: "/dashboard/admin/business-upload", label: "Documents and details", superAdminOnly: true },
    ],
  },
  {
    key: "tagging",
    pages: [
      { href: "/dashboard/admin/tagging", label: "AI tagging" },
      { href: "/dashboard/admin/tagging/local", label: "Local tagger" },
    ],
  },
  {
    key: "campaigns",
    pages: [
      { href: "/dashboard/admin/gifts", label: "Gifts" },
      { href: "/dashboard/admin/seasons", label: "Seasonal designs" },
    ],
  },
]

function groupPages(key: AdminPageGroup["key"]): string[] {
  return ADMIN_PAGE_GROUPS.find((g) => g.key === key)?.pages.map((p) => p.href) ?? []
}

/** The tab group a path belongs to, with the pages this user may see. */
export function adminPageGroupFor(pathname: string, isSuperAdmin: boolean) {
  const group = ADMIN_PAGE_GROUPS.find((g) => g.pages.some((p) => pathname === p.href))
  if (!group) return null
  const pages = group.pages.filter((p) => !p.superAdminOnly || isSuperAdmin)
  return pages.length > 1 ? { key: group.key, pages } : null
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [{ label: "Overview", href: "/dashboard/admin", icon: RiDashboardLine }],
  },
  {
    label: "Content",
    items: [
      { label: "Moderation", href: "/dashboard/admin/content", icon: RiFileTextLine, matches: groupPages("moderation") },
      { label: "Create content", href: "/dashboard/admin/create-content", icon: RiAddCircleLine },
      { label: "Tagging", href: "/dashboard/admin/tagging", icon: RiPriceTag3Line, matches: groupPages("tagging") },
      { label: "Campaigns", href: "/dashboard/admin/gifts", icon: RiGiftLine, matches: groupPages("campaigns") },
      { label: "Talk to UP", href: "/dashboard/admin/feedback", icon: RiChat3Line },
      { label: "Work with us", href: "/dashboard/admin/work-with-us", icon: RiInboxUnarchiveLine },
      { label: "Founders Batch", href: "/dashboard/admin/founders-batch", icon: RiBuilding2Line },
      { label: "Listing requests", href: "/dashboard/admin/listing-requests", icon: RiLinkM },
      { label: "Creators Program", href: "/dashboard/admin/creators-program", icon: RiTrophyLine },
    ],
  },
  {
    label: "People",
    items: [
      { label: "Users", href: "/dashboard/admin/users", icon: RiGroupLine, superAdminOnly: true, matchNested: true },
      { label: "Providers", href: "/dashboard/admin/users/pending", icon: RiBuilding2Line, superAdminOnly: true, matches: groupPages("providers") },
      // Not super-admin-only: the screen manages assignments itself, so a plain
      // admin can do the whole job without the super-admin-gated user pages.
      { label: "Monitors", href: "/dashboard/admin/monitors", icon: RiEyeLine },
    ],
  },
  {
    // Nothing here is billed: promotions are granted, payouts go to creators.
    label: "Promotions & payouts",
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
      { label: "Engagement", href: pagesOf("engagement")[0], icon: RiLineChartLine, matches: pagesOf("engagement").filter((h) => !h.endsWith("/listings")) },
      // Its own entry, above the Engagement section it also sits in: per-listing numbers are
      // the question admins ask most, and two clicks deep was too far. Longest match keeps
      // /analytics/listings/... highlighting this item, not Engagement.
      { label: "Listing analytics", href: "/dashboard/admin/analytics/listings", icon: RiBarChartBoxLine },
      { label: "Marketing email", href: "/dashboard/admin/marketing/email", icon: RiMailSendLine, superAdminOnly: true },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Settings", href: "/dashboard/admin/settings", icon: RiSettings3Line, superAdminOnly: true },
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
