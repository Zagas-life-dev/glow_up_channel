"use client"

/**
 * Admin: share links. Who shares, through which apps, how many people open the
 * links, and how many of them sign up, including through shared playlists.
 *
 * K-factor = sign-ups that came through a member's share ÷ members who shared.
 * Above 1, every sharer brings in more than one new member.
 */

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { RiPlayList2Line, RiShareForwardLine, RiUserAddLine, RiUserHeartLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { channelLabel, channelRows, fetchSharesReport, type SharesReport } from "@/lib/analytics/shares"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "1 year" },
] as const

type Range = (typeof RANGES)[number]["id"]

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)

export default function AdminShares() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<SharesReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchSharesReport(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load shares")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const days = `last ${range === "365" ? "year" : `${range} days`}`
  const channels = data ? channelRows(data) : []
  const totalShares = channels.reduce((n, r) => n + r.shares, 0)

  return (
    <AdminShell
      title="Shares"
      description="Share links: who shares, which apps, who opens, who signs up."
      onRefresh={load}
      refreshing={loading}
      width="wide"
    >
      <div className="space-y-5">
        <AnalyticsTabs />

        <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />

        <AdminStatGrid>
          <AdminStat
            label="K-factor"
            value={data ? data.kFactor.toFixed(2) : "—"}
            hint={data ? `${data.memberReferredSignups} sign-ups from ${data.sharers} sharers` : undefined}
            icon={RiUserHeartLine}
            emphasis={data && data.kFactor >= 1 ? "positive" : "none"}
          />
          <AdminStat
            label="Sign-ups via shares"
            value={data ? `${data.referredShare}%` : "—"}
            hint={data ? `of ${data.signupsTotal.toLocaleString()} sign-ups in the ${days}` : undefined}
            icon={RiUserAddLine}
          />
          <AdminStat
            label="Via shared playlists"
            value={(data?.playlists.signups ?? 0).toLocaleString()}
            hint="Sign-ups who opened a shared playlist first"
            icon={RiPlayList2Line}
          />
          <AdminStat
            label="Shares"
            value={totalShares.toLocaleString()}
            hint={`Links shared in the ${days}`}
            icon={RiShareForwardLine}
          />
        </AdminStatGrid>

        <AdminSection title="By app" description="Links shared, unique opens (bots excluded) and sign-ups per app.">
          {loading && !data ? (
            <AdminSkeletonRows rows={5} />
          ) : channels.length === 0 ? (
            <AdminEmpty title="No shares yet" description="Shares show up here once members use the share buttons." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-medium">App</th>
                    <th className="pb-2 text-right font-medium">Shares</th>
                    <th className="pb-2 text-right font-medium">Opens</th>
                    <th className="pb-2 text-right font-medium">Sign-ups</th>
                    <th className="pb-2 text-right font-medium">Open → sign-up</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {channels.map((r) => (
                    <tr key={r.channel}>
                      <td className="py-2.5 text-foreground">{channelLabel(r.channel)}</td>
                      <td className="py-2.5 text-right tabular-nums">{r.shares.toLocaleString()}</td>
                      <td className="py-2.5 text-right tabular-nums">{r.opens.toLocaleString()}</td>
                      <td className="py-2.5 text-right tabular-nums">{r.signups.toLocaleString()}</td>
                      <td className="py-2.5 text-right tabular-nums text-muted-foreground">
                        {r.opens ? `${pct(r.signups, r.opens)}%` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Playlists that brought people in" description="Sign-ups who opened this shared playlist before joining.">
            {loading && !data ? (
              <AdminSkeletonRows rows={4} />
            ) : !data || data.playlists.top.length === 0 ? (
              <AdminEmpty title="None yet" description="Appears when someone joins after opening a shared playlist." />
            ) : (
              <ul className="divide-y divide-border">
                {data.playlists.top.map((p) => (
                  <li key={p.playlistId} className="flex items-center gap-3 py-2.5">
                    <Link href={`/playlists/${p.playlistId}`} className="min-w-0 flex-1 truncate text-sm text-primary hover:underline">
                      {p.name || "Untitled playlist"}
                    </Link>
                    <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{p.signups.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>

          <AdminSection title="Top sharers" description="Members whose links brought the most sign-ups.">
            {loading && !data ? (
              <AdminSkeletonRows rows={4} />
            ) : !data || data.topSharers.length === 0 ? (
              <AdminEmpty title="None yet" />
            ) : (
              <ul className="divide-y divide-border">
                {data.topSharers.map((s) => (
                  <li key={s.userId} className="flex items-center gap-3 py-2.5">
                    <Link href={`/dashboard/admin/users/${s.userId}`} className="min-w-0 flex-1 truncate text-sm text-primary hover:underline">
                      {s.name}
                    </Link>
                    <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{s.signups.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
        </div>
      </div>
    </AdminShell>
  )
}
