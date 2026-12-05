"use client"

/**
 * Analytics navigation: five sections, each answering one question, and the
 * pages inside the current section. The sections and pages are defined in
 * components/admin/analytics-sections.ts.
 */

import Link from "next/link"
import { usePathname } from "next/navigation"

import { ANALYTICS_SECTIONS, analyticsLocation } from "@/components/admin/analytics-sections"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"

export function AnalyticsTabs({ className }: { className?: string }) {
  const pathname = usePathname() ?? ""
  const { user } = useAuth()
  const isSuperAdmin = user?.role === "super_admin"
  const here = analyticsLocation(pathname)
  const sections = ANALYTICS_SECTIONS.filter((s) => !s.superAdminOnly || isSuperAdmin)
  const current = here?.section
  const pages = current && current.pages.length > 1 ? current.pages : []

  return (
    <div className={cn("space-y-2", className)}>
      <nav className="scrollbar-hide -mx-1 flex gap-1 overflow-x-auto px-1" aria-label="Analytics sections">
        {sections.map((s) => {
          const active = current?.key === s.key
          return (
            <Link
              key={s.key}
              href={s.pages[0]?.href ?? s.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center rounded-lg px-3.5 text-sm font-semibold transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {s.label}
            </Link>
          )
        })}
      </nav>
      {current ? <p className="px-1 text-sm text-muted-foreground">{current.question}</p> : null}
      {pages.length ? (
        <nav
          className="scrollbar-hide -mx-1 flex gap-1 overflow-x-auto border-b border-border px-1"
          aria-label={`${current?.label} pages`}
        >
          {pages.map((p) => {
            const active = here?.page?.href === p.href
            return (
              <Link
                key={p.href}
                href={p.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-9 shrink-0 items-center border-b-2 px-3 text-sm font-medium transition-colors",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
              </Link>
            )
          })}
        </nav>
      ) : null}
    </div>
  )
}
