"use client"

/**
 * Admin Users: everyone on UP, with what matters at a glance (when they joined
 * and were last here, where they came from, how active they are, whether they
 * have gone quiet). Search by name or email; a row opens the person's full page,
 * where the account actions live.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, Download, Search, ShieldCheck, UserCheck } from "lucide-react"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminSection, AdminSkeletonRows } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import ApiClient from "@/lib/api-client"
import { useAuth } from "@/lib/auth-context"
import { SEGMENT_LABELS, ago, fetchPeople, methodLabel, roleLabel, type PeoplePage, type Segment, type SortKey } from "@/lib/admin/people"

const SEGMENTS: Segment[] = ["all", "new", "at_risk", "unverified", "staff"]
const SORTS: { id: SortKey; label: string }[] = [
  { id: "newest", label: "Newest" },
  { id: "last_login", label: "Last signed in" },
  { id: "oldest", label: "Oldest" },
]

async function downloadExcel() {
  try {
    const response = await ApiClient.makeAuthenticatedRequest(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/users/export/excel`)
    if (!response.ok) throw new Error("Could not download the file")
    const url = URL.createObjectURL(await response.blob())
    const a = document.createElement("a")
    a.href = url
    a.download = `users-${new Date().toISOString().slice(0, 10)}.xlsx`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Could not download the file")
  }
}

export default function AdminUsers() {
  const { user, isLoading: authLoading } = useAuth()
  const router = useRouter()
  const [segment, setSegment] = useState<Segment>("all")
  const [sort, setSort] = useState<SortKey>("newest")
  const [query, setQuery] = useState("")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(1)
  const [data, setData] = useState<PeoplePage | null>(null)
  const [loading, setLoading] = useState(true)
  const allowed = user?.role === "super_admin"

  // Search after typing stops for a moment.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(query)
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [query])

  const load = useCallback(async () => {
    if (!allowed) return
    setLoading(true)
    try {
      setData(await fetchPeople({ q, segment, sort, page }))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load members")
    } finally {
      setLoading(false)
    }
  }, [allowed, q, segment, sort, page])

  useEffect(() => {
    if (!authLoading) void load()
  }, [authLoading, load])

  const counts = data?.counts
  const from = data ? (data.page - 1) * data.pageSize + 1 : 0
  const to = data ? Math.min(data.total, data.page * data.pageSize) : 0

  return (
    <AdminShell
      title="Users"
      description="Everyone on UP. Open a person to see everything we know about them."
      requireSuperAdmin
      width="wide"
      onRefresh={load}
      refreshing={loading}
      actions={
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/admin/users/pending">
              <UserCheck className="mr-1.5 h-4 w-4" aria-hidden />
              Pending approvals
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => void downloadExcel()}>
            <Download className="mr-1.5 h-4 w-4" aria-hidden />
            Excel
          </Button>
        </div>
      }
    >
      <AnalyticsTabs className="mb-6" />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or email" className="pl-9" aria-label="Search members" data-people-search />
          </div>
          <SegmentedTabs items={SORTS.map((s) => ({ id: s.id, label: s.label }))} value={sort} onChange={(id) => { setSort(id as SortKey); setPage(1) }} />
        </div>

        <div className="-mx-1 overflow-x-auto px-1">
          <div className="flex gap-2" role="tablist" aria-label="Groups of members">
            {SEGMENTS.map((s) => (
              <button
                key={s}
                role="tab"
                aria-selected={segment === s}
                data-segment={s}
                onClick={() => { setSegment(s); setPage(1) }}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${segment === s ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground hover:bg-muted"}`}
              >
                {SEGMENT_LABELS[s]}
                <span className={`ml-1.5 tabular-nums ${segment === s ? "text-background/70" : "text-muted-foreground"}`}>{counts ? counts[s].toLocaleString() : "…"}</span>
              </button>
            ))}
          </div>
        </div>

        <AdminSection
          title={data ? `${data.total.toLocaleString()} ${data.total === 1 ? "person" : "people"}` : "Members"}
          description={data && data.total ? `Showing ${from}–${to}. Last seen counts visits and sign-ins; active days are the last 30.` : undefined}
        >
          {loading && !data ? (
            <AdminSkeletonRows rows={8} />
          ) : !data?.users.length ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{q ? `Nobody matches "${q}".` : "Nobody in this group."}</p>
          ) : (
            <div className="-mx-4 overflow-x-auto sm:mx-0">
              <table className="w-full min-w-[760px] text-sm" data-people-table>
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2 font-medium sm:px-2">Person</th>
                    <th className="px-2 py-2 font-medium">Joined</th>
                    <th className="px-2 py-2 font-medium">Last seen</th>
                    <th className="px-2 py-2 font-medium">Came from</th>
                    <th className="px-2 py-2 text-right font-medium">Active days</th>
                    <th className="px-2 py-2 text-right font-medium">Apply clicks</th>
                    <th className="px-2 py-2 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((u) => {
                    const href = `/dashboard/admin/users/${u.id}`
                    return (
                      <tr key={u.id} className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-muted/50" onClick={() => router.push(href)} data-person={u.id}>
                        <td className="px-4 py-2.5 sm:px-2">
                          <Link href={href} className="font-medium text-foreground hover:underline" onClick={(e) => e.stopPropagation()}>
                            {u.name || u.email.split("@")[0]}
                          </Link>
                          <p className="text-xs text-muted-foreground">{u.email}</p>
                        </td>
                        <td className="px-2 py-2.5 text-muted-foreground" title={u.joinedAt ?? undefined}>{ago(u.joinedAt)}</td>
                        <td className="px-2 py-2.5 text-muted-foreground" title={u.lastSeenAt ?? undefined}>{ago(u.lastSeenAt)}</td>
                        <td className="px-2 py-2.5">
                          <span className="text-foreground">{u.source}</span>
                          {u.method && <p className="text-xs text-muted-foreground">{methodLabel(u.method)}</p>}
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-foreground">{u.activeDays30}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-foreground">{u.applyClicks}</td>
                        <td className="px-2 py-2.5">
                          <div className="flex flex-wrap gap-1.5 text-xs">
                            {u.atRisk && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-800 dark:text-amber-300" data-flag="at-risk">
                                <AlertTriangle className="h-3 w-3" aria-hidden />
                                Quiet {u.atRisk.daysAway ?? "14+"} days
                              </span>
                            )}
                            {!u.emailVerified && <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Email not confirmed</span>}
                            {!u.isActive && <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-red-700 dark:text-red-300">Switched off</span>}
                            {u.role !== "opportunity_seeker" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-foreground">
                                <ShieldCheck className="h-3 w-3" aria-hidden />
                                {roleLabel(u.role)}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {data && data.pages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3 text-sm">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-muted-foreground">
                Page {data.page} of {data.pages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= data.pages || loading} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
