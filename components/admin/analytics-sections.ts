/**
 * The admin analytics area, by the question each part answers.
 *
 * Five sections replace the old row of 16 tabs. Each section has its pages; the
 * section link goes to its first page. Every old URL still works: the pages kept
 * their addresses and now sit under a section.
 */

export interface AnalyticsPage {
  href: string
  label: string
}

export interface AnalyticsSection {
  key: "overview" | "growth" | "flow" | "engagement" | "users"
  label: string
  /** The question the section answers, shown under the tabs. */
  question: string
  href: string
  pages: AnalyticsPage[]
  superAdminOnly?: boolean
}

const A = "/dashboard/admin/analytics"

export const ANALYTICS_SECTIONS: AnalyticsSection[] = [
  {
    key: "overview",
    label: "Overview",
    question: "Is UP healthy right now?",
    href: A,
    pages: [{ href: A, label: "Overview" }],
  },
  {
    key: "growth",
    label: "Growth",
    question: "Where do people come from?",
    href: `${A}/growth`,
    pages: [
      { href: `${A}/growth`, label: "Summary" },
      { href: `${A}/traffic`, label: "Traffic" },
      { href: `${A}/sources`, label: "How they heard" },
      { href: `${A}/shares`, label: "Shares" },
      { href: `${A}/locations`, label: "Locations" },
      { href: `${A}/demographics`, label: "Who they are" },
    ],
  },
  {
    key: "flow",
    label: "User flow",
    question: "Where do people drop off?",
    href: `${A}/flow`,
    pages: [
      { href: `${A}/flow`, label: "Summary" },
      { href: `${A}/signup`, label: "Sign-up" },
      { href: `${A}/discovery`, label: "Finding listings" },
      { href: `${A}/journey`, label: "Applying" },
    ],
  },
  {
    key: "engagement",
    label: "Engagement",
    question: "Do people come back, and what do they use?",
    href: `${A}/engagement`,
    pages: [
      { href: `${A}/engagement`, label: "Summary" },
      { href: `${A}/retention`, label: "Coming back" },
      { href: `${A}/email`, label: "Email" },
      { href: `${A}/interactions`, label: "Taps and clicks" },
      { href: `${A}/listings`, label: "Listings" },
      { href: `${A}/playlists`, label: "Playlists" },
      { href: `${A}/stories`, label: "Stories" },
    ],
  },
  {
    key: "users",
    label: "Users",
    question: "Who is each person, and what do we know about them?",
    href: "/dashboard/admin/users",
    pages: [{ href: "/dashboard/admin/users", label: "All users" }],
    superAdminOnly: true,
  },
]

/** Pages that are tools, not reports: reachable from the System group. */
export const ANALYTICS_TOOLS: AnalyticsPage[] = [{ href: `${A}/digest-test`, label: "Digest test" }]

/** The section and page a path belongs to (longest match wins). */
export function analyticsLocation(pathname: string): { section: AnalyticsSection; page: AnalyticsPage | null } | null {
  let best: { section: AnalyticsSection; page: AnalyticsPage | null; len: number } | null = null
  for (const section of ANALYTICS_SECTIONS) {
    const candidates: AnalyticsPage[] = [...section.pages, { href: section.href, label: section.label }]
    for (const page of candidates) {
      const hit = pathname === page.href || (page.href !== A && pathname.startsWith(page.href + "/"))
      if (hit && (!best || page.href.length > best.len)) {
        best = { section, page: section.pages.includes(page) ? page : null, len: page.href.length }
      }
    }
  }
  return best ? { section: best.section, page: best.page } : null
}
