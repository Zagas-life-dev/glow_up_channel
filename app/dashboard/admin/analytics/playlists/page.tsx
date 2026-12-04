"use client"

/**
 * Admin: playlist analytics across the platform. The playlist counterpart of the
 * Listings tab: headline numbers with change vs the previous period, a daily
 * chart, where openings came from, shared links, and the most-opened playlists.
 * Each row opens that playlist's own analytics page.
 */

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminSkeletonStats } from "@/components/admin/ui"
import { PlaylistDailyChart, PlaylistSharingTable, PlaylistSources, PlaylistStats } from "@/components/analytics/playlist-analytics"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { fetchPlaylistOverview, num, pct, type PlaylistOverview } from "@/lib/analytics/playlists"

const RANGES = [
  { id: "1", label: "Today" },
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
] as const
type Range = (typeof RANGES)[number]["id"]

export default function AdminPlaylistAnalytics() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<PlaylistOverview | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchPlaylistOverview(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load playlist analytics")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const t = data?.totals

  return (
    <AdminShell
      title="Playlist analytics"
      description="How people find, open and use playlists. Owners' own visits never count."
      onRefresh={load}
      refreshing={loading}
      width="wide"
    >
      <div className="space-y-5">
        <AnalyticsTabs />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />
          {t ? (
            <p className="text-xs text-muted-foreground">
              {num(t.allPlaylists)} playlists · {num(t.publicPlaylists)} public · {num(t.playlistsCreated)} new in this period ·{" "}
              {num(t.playlistsViewed)} opened
            </p>
          ) : null}
        </div>

        {loading && !data ? <AdminSkeletonStats count={6} /> : data ? <PlaylistStats totals={data.totals} change={data.change} /> : null}

        <AdminSection title="Per day" description="Seen in Discover, opened, and visits that opened an item.">
          {loading && !data ? <AdminSkeletonRows rows={3} /> : <PlaylistDailyChart daily={data?.daily ?? []} />}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <PlaylistSources bySource={data?.bySource ?? []} />
          {data ? <PlaylistSharingTable sharing={data.sharing} /> : <AdminSection title="Shared links"><AdminSkeletonRows rows={3} /></AdminSection>}
        </div>

        <AdminSection title="Most opened playlists" description="Top 25 by openings in this period. Open one for its full analytics.">
          {loading && !data ? (
            <AdminSkeletonRows rows={6} />
          ) : !data || data.topPlaylists.length === 0 ? (
            <AdminEmpty title="No playlist openings in this period" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-medium">Playlist</th>
                    <th className="pb-2 text-right font-medium">Seen</th>
                    <th className="pb-2 text-right font-medium">Opened</th>
                    <th className="pb-2 text-right font-medium">People</th>
                    <th className="pb-2 text-right font-medium">Opened an item</th>
                    <th className="pb-2 text-right font-medium">Items opened</th>
                    <th className="pb-2 text-right font-medium">Saves</th>
                    <th className="pb-2 text-right font-medium">Likes</th>
                    <th className="pb-2 text-right font-medium">Shares</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.topPlaylists.map((p) => (
                    <tr key={p.playlistId}>
                      <td className="max-w-[260px] py-2.5 pr-3">
                        <Link href={`/playlists/${p.playlistId}/analytics`} className="block truncate font-medium text-primary hover:underline">
                          {p.name}
                        </Link>
                        <span className="block truncate text-xs text-muted-foreground">
                          {p.owner ?? "Unknown owner"} · {num(p.itemCount)} items{p.isPublic ? "" : " · private"}
                        </span>
                      </td>
                      <td className="py-2.5 text-right tabular-nums">{num(p.impressions)}</td>
                      <td className="py-2.5 text-right tabular-nums">{num(p.views)}</td>
                      <td className="py-2.5 text-right tabular-nums">{num(p.uniqueViewers)}</td>
                      <td className="py-2.5 text-right tabular-nums">{pct(p.clickThroughRate)}</td>
                      <td className="py-2.5 text-right tabular-nums">{num(p.itemOpens)}</td>
                      <td className="py-2.5 text-right tabular-nums">{num(p.saves)}</td>
                      <td className="py-2.5 text-right tabular-nums">{num(p.likes)}</td>
                      <td className="py-2.5 text-right tabular-nums">{num(p.shares)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>
      </div>
    </AdminShell>
  )
}
