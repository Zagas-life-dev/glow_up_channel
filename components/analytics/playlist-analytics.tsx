"use client"

/**
 * Pieces shared by the admin Playlists tab and a playlist's own analytics page:
 * headline numbers, the daily chart, view sources and sharing by app.
 */

import { RiBookmarkLine, RiCursorLine, RiEyeLine, RiHeartLine, RiShareForwardLine, RiUserLine } from "react-icons/ri"

import { AdminEmpty, AdminSection, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { channelLabel } from "@/lib/analytics/shares"
import {
  VIEW_SOURCE_NAMES,
  changeHint,
  count,
  num,
  pct,
  type PlaylistChange,
  type PlaylistDay,
  type PlaylistSharing,
  type PlaylistTotals,
} from "@/lib/analytics/playlists"

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" })

export function PlaylistStats({ totals: t, change }: { totals: PlaylistTotals; change: PlaylistChange }) {
  return (
    <AdminStatGrid>
      <AdminStat
        label="Opened"
        value={num(t.views)}
        icon={RiCursorLine}
        hint={`${t.impressions ? `${pct(t.openRate)} of ${num(t.impressions)} seen in Discover · ` : ""}${changeHint(change.views)}`}
      />
      <AdminStat
        label="People"
        value={num(t.uniqueViewers)}
        icon={RiUserLine}
        hint={`${num(t.signedInViewers)} signed in · ${num(t.guestViewers)} guests`}
      />
      <AdminStat
        label="Opened an item"
        value={pct(t.clickThroughRate)}
        icon={RiEyeLine}
        hint={`${count(t.visitsWithItemOpen, "visit", "visits")} · ${count(t.itemOpens, "item", "items")} opened by ${count(t.itemOpeners, "person", "people")}`}
        emphasis={t.views >= 20 && t.clickThroughRate < 0.2 ? "attention" : "none"}
      />
      <AdminStat
        label="Saves"
        value={num(t.saves)}
        icon={RiBookmarkLine}
        hint={`${pct(t.saveRate)} of people${t.unsaves ? ` · ${num(t.unsaves)} unsaved` : ""} · ${changeHint(change.saves)}`}
      />
      <AdminStat label="Likes" value={num(t.likes)} icon={RiHeartLine} hint="Still liked, made in this period" />
      <AdminStat label="Shares" value={num(t.shares)} icon={RiShareForwardLine} hint="Completed shares (share menu or copied link)" />
    </AdminStatGrid>
  )
}

export function PlaylistDailyChart({ daily }: { daily: PlaylistDay[] }) {
  const max = Math.max(1, ...daily.map((d) => Math.max(d.views, d.impressions)))
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm" style={{ background: "rgba(217,95,0,0.25)" }} />Seen</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm" style={{ background: "#d95f00" }} />Opened</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-up-navy dark:bg-up-lime" />Opened an item</span>
      </div>
      <div className="flex h-40 items-end gap-[3px]" role="img" aria-label="Seen, opened and item opens per day">
        {daily.map((d) => (
          <div
            key={d.date}
            className="relative flex h-full min-w-[3px] flex-1 items-end"
            title={`${shortDate(d.date)}: ${num(d.impressions)} seen · ${num(d.views)} opened · ${num(d.clicks)} opened an item · ${num(d.saves)} saves · ${num(d.likes)} likes · ${num(d.shares)} shares`}
          >
            {d.impressions ? (
              <div className="absolute bottom-0 w-full rounded-t-sm" style={{ height: `${(d.impressions / max) * 100}%`, background: "rgba(217,95,0,0.25)" }} />
            ) : null}
            <div className="relative w-full rounded-t-sm" style={{ height: `${Math.max(d.views ? 3 : 1, (d.views / max) * 100)}%`, background: d.views ? "#d95f00" : "var(--muted)" }} />
            <div className="absolute bottom-0 left-1/2 w-1/2 -translate-x-1/2 rounded-t-sm bg-up-navy dark:bg-up-lime" style={{ height: `${(d.clicks / max) * 100}%` }} />
          </div>
        ))}
      </div>
      {daily.length > 1 ? (
        <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
          <span>{shortDate(daily[0].date)}</span>
          <span>{shortDate(daily[daily.length - 1].date)}</span>
        </div>
      ) : null}
    </div>
  )
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, background: "#d95f00" }} />
    </div>
  )
}

export function PlaylistSources({ bySource }: { bySource: { source: string; views: number }[] }) {
  const max = Math.max(0, ...bySource.map((s) => s.views))
  return (
    <AdminSection title="How people got here" description="Where each opening came from.">
      {bySource.length === 0 ? (
        <AdminEmpty title="No openings yet" />
      ) : (
        <div className="space-y-3">
          {bySource.map((s) => (
            <div key={s.source}>
              <div className="mb-1 flex justify-between text-sm">
                <span>{VIEW_SOURCE_NAMES[s.source] ?? s.source}</span>
                <span className="tabular-nums text-muted-foreground">{num(s.views)}</span>
              </div>
              <Bar value={s.views} max={max} />
            </div>
          ))}
        </div>
      )}
    </AdminSection>
  )
}

export function PlaylistSharingTable({ sharing }: { sharing: PlaylistSharing }) {
  return (
    <AdminSection
      title="Shared links"
      description={`${count(sharing.links, "link", "links")} shared · ${num(sharing.opens)} opened · ${count(sharing.signups, "person", "people")} signed up through them.`}
    >
      {sharing.byChannel.length === 0 ? (
        <AdminEmpty title="Not shared yet" description="Links shared with the share buttons show up here." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">App</th>
                <th className="pb-2 text-right font-medium">Links</th>
                <th className="pb-2 text-right font-medium">Opened</th>
                <th className="pb-2 text-right font-medium">Signed up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sharing.byChannel.map((r) => (
                <tr key={r.channel}>
                  <td className="py-2.5">{channelLabel(r.channel)}</td>
                  <td className="py-2.5 text-right tabular-nums">{num(r.links)}</td>
                  <td className="py-2.5 text-right tabular-nums">{num(r.opens)}</td>
                  <td className="py-2.5 text-right tabular-nums">{num(r.signups)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminSection>
  )
}
