"use client"

/**
 * One playlist's analytics: for its owner, an accepted collaborator, or an
 * admin. The playlist counterpart of a listing's analytics: how many people saw
 * and opened it, which items they opened, saves, likes, shares, and the shared
 * links that brought people in. The owner's own visits never count.
 */

import Link from "next/link"
import { useParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { RiArrowLeftLine } from "react-icons/ri"

import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminSkeletonStats } from "@/components/admin/ui"
import { PlaylistDailyChart, PlaylistSharingTable, PlaylistSources, PlaylistStats } from "@/components/analytics/playlist-analytics"
import { PageShell } from "@/components/layout/page-shell"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { count, fetchPlaylistReport, num, type PlaylistReport } from "@/lib/analytics/playlists"
import { useGoBack } from "@/lib/navigation/in-app-history"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "1 year" },
] as const
type Range = (typeof RANGES)[number]["id"]

const DETAIL_PATH: Record<string, string> = { job: "jobs", opportunity: "opportunities", event: "events", resource: "resources" }

export default function PlaylistAnalyticsPage() {
  const params = useParams<{ id: string }>()
  const id = params?.id
  const goBack = useGoBack(id ? `/playlists/${id}` : "/playlists")
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<PlaylistReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{ status?: number; message: string } | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      setData(await fetchPlaylistReport(id, Number(range)))
      setError(null)
    } catch (err: any) {
      setError({ status: err?.status, message: err?.message || "Could not load analytics" })
    } finally {
      setLoading(false)
    }
  }, [id, range])

  useEffect(() => {
    load()
  }, [load])

  const a = data?.allTime

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-5xl space-y-5 py-6">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <RiArrowLeftLine className="h-4 w-4" aria-hidden />
          Back
        </button>

        <header>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Playlist analytics</p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">
            {data ? (
              <Link href={`/playlists/${data.playlist._id}`} className="hover:underline">
                {data.playlist.name}
              </Link>
            ) : (
              "…"
            )}
          </h1>
          {data ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {num(data.playlist.itemCount)} items · {data.playlist.isPublic ? "Public" : "Private"} · Your own visits are not counted.
            </p>
          ) : null}
        </header>

        {error ? (
          <AdminEmpty
            title={error.status === 403 ? "Only the playlist's owner can see this" : error.status === 404 ? "Playlist not found" : "Could not load analytics"}
            description={error.status === 403 || error.status === 404 ? undefined : error.message}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />
              {a ? (
                <p className="text-xs text-muted-foreground">
                  All time: {num(a.uniqueViewers)} unique viewers · {num(a.views)} openings · {num(a.saves)} saves · {num(a.likes)} likes · {num(a.shares)} shares
                </p>
              ) : null}
            </div>

            {loading && !data ? <AdminSkeletonStats count={6} /> : data ? <PlaylistStats totals={data.totals} change={data.change} /> : null}

            <AdminSection title="Per day" description="Seen in Discover, opened, and visits that opened an item.">
              {loading && !data ? <AdminSkeletonRows rows={3} /> : <PlaylistDailyChart daily={data?.daily ?? []} />}
            </AdminSection>

            <AdminSection title="Most opened items" description="Which items people open from this playlist. One per person per item per day.">
              {loading && !data ? (
                <AdminSkeletonRows rows={4} />
              ) : !data || data.topItems.length === 0 ? (
                <AdminEmpty title="No items opened yet" description="When people open items from this playlist, they show up here." />
              ) : (
                <ul className="divide-y divide-border">
                  {data.topItems.map((item) => {
                    const path = DETAIL_PATH[item.contentType]
                    return (
                      <li key={`${item.contentType}:${item.contentId}`} className="flex items-center gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          {path ? (
                            <Link href={`/${path}/${item.contentId}`} className="block truncate text-sm text-foreground hover:underline">
                              {item.title}
                            </Link>
                          ) : (
                            <span className="block truncate text-sm text-foreground">{item.title}</span>
                          )}
                          {!item.stillInPlaylist ? <span className="text-xs text-muted-foreground">No longer in this playlist</span> : null}
                        </div>
                        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                          {count(item.opens, "open", "opens")} · {count(item.uniqueOpeners, "person", "people")}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </AdminSection>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <PlaylistSources bySource={data?.bySource ?? []} />
              {data ? <PlaylistSharingTable sharing={data.sharing} /> : <AdminSection title="Shared links"><AdminSkeletonRows rows={3} /></AdminSection>}
            </div>
          </>
        )}
      </div>
    </PageShell>
  )
}
