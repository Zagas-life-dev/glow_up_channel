"use client"

import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/lib/auth-context"
import ApiClient from "@/lib/api-client"
import { AdminShell } from "@/components/admin/admin-shell"
import {
  AdminStat,
  AdminStatGrid,
  AdminSkeletonStats,
} from "@/components/admin/ui"
import {
  RiUserLine,
  RiUserFollowLine,
  RiTimeLine,
  RiErrorWarningLine,
  RiFocus3Line,
  RiCalendarLine,
  RiBriefcaseLine,
  RiBookOpenLine,
  RiUserAddLine,
} from "react-icons/ri"
import { toast } from "sonner"

interface PlatformStats {
  totalUsers?: number
  activeUsers?: number
  pendingUsers?: number
  recentRegistrations?: number
  totalOpportunitySeekers?: number
  totalPosters?: number
  totalOpportunities?: number
  totalEvents?: number
  totalJobs?: number
  totalResources?: number
  userStats?: Record<string, number>
  [key: string]: any
}

export default function AdminDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState<PlatformStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const statsData = await ApiClient.getPlatformStats()
      setStats(statsData)
    } catch (err: any) {
      console.error("Error fetching admin stats:", err)
      setError(err.message || "Failed to load admin dashboard")
      toast.error("Failed to load admin dashboard")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  const isSuperAdmin = user?.role === "super_admin"
  const pendingUsers = stats?.pendingUsers || 0
  const pendingPosterApprovals = stats?.userStats?.["opportunity_poster_pending"] || 0
  const needsAttention = pendingUsers > 0 || pendingPosterApprovals > 0

  const num = (value?: number) => (value || 0).toLocaleString()

  return (
    <AdminShell
      description={`Signed in as ${user?.firstName || user?.email?.split("@")[0] || "admin"}. Platform activity at a glance.`}
      onRefresh={fetchStats}
      refreshing={loading}
      width="wide"
    >
      {error ? (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
          <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <p className="min-w-0 break-words text-sm text-red-700 dark:text-red-400">{error}</p>
        </div>
      ) : null}

      {loading && !stats ? (
        <div className="space-y-8">
          <AdminSkeletonStats count={4} />
          <AdminSkeletonStats count={4} />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Only surfaced when there is genuinely something waiting. */}
          {needsAttention ? (
            <section>
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Needs attention
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {pendingUsers > 0 ? (
                  <AdminStat
                    label="Pending users"
                    value={num(pendingUsers)}
                    hint="Awaiting account approval"
                    icon={RiTimeLine}
                    emphasis="attention"
                    href={isSuperAdmin ? "/dashboard/admin/users/pending" : undefined}
                  />
                ) : null}
                {pendingPosterApprovals > 0 ? (
                  <AdminStat
                    label="Pending poster approvals"
                    value={num(pendingPosterApprovals)}
                    hint="Onboarding documents to review"
                    icon={RiUserFollowLine}
                    emphasis="attention"
                    href={isSuperAdmin ? "/dashboard/admin/business-upload" : undefined}
                  />
                ) : null}
              </div>
            </section>
          ) : null}

          <section>
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              People
            </h2>
            <AdminStatGrid>
              <AdminStat label="Total users" value={num(stats?.totalUsers)} icon={RiUserLine} />
              <AdminStat
                label="New signups"
                value={num(stats?.recentRegistrations)}
                hint="Last 30 days"
                icon={RiUserAddLine}
                emphasis="positive"
                href="/dashboard/admin/analytics"
              />
              <AdminStat label="Opportunity seekers" value={num(stats?.totalOpportunitySeekers)} icon={RiUserLine} />
              <AdminStat label="Posters" value={num(stats?.totalPosters)} icon={RiUserFollowLine} />
            </AdminStatGrid>
          </section>

          <section>
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Content
            </h2>
            <AdminStatGrid>
              <AdminStat label="Opportunities" value={num(stats?.totalOpportunities)} icon={RiFocus3Line} />
              <AdminStat label="Events" value={num(stats?.totalEvents)} icon={RiCalendarLine} />
              <AdminStat label="Jobs" value={num(stats?.totalJobs)} icon={RiBriefcaseLine} />
              <AdminStat label="Resources" value={num(stats?.totalResources)} icon={RiBookOpenLine} />
            </AdminStatGrid>
          </section>

        </div>
      )}
    </AdminShell>
  )
}
