"use client"

/**
 * Admin: interactions (tracking list #32-36).
 *
 *   Taps on buttons and links · dead clicks (tapped, nothing happened) · rage
 *   clicks (tapped again and again) · shares, saves and subscribes per listing,
 *   playlist and creator · plays: stories and playlists, completion, drop-off
 *
 * UP has no video player, so "plays" are story decks and walking a playlist.
 */

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { RiCursorLine, RiEmotionUnhappyLine, RiFocus3Line, RiPlayCircleLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AnalyticsTabs } from "@/components/admin/analytics-tabs"
import { ReelTapsPanel } from "@/components/admin/reel-taps-panel"
import { AdminEmpty, AdminSection, AdminSkeletonRows, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { TYPE_PATH } from "@/lib/analytics/discovery"
import { AREA_LABELS, STORY_KIND_LABELS, VIA_LABELS, fetchInteractionsReport, type InteractionsReport } from "@/lib/analytics/interactions"
import { CLARITY_ID, POSTHOG_HOST, POSTHOG_KEY, REPLAY_SAMPLE, keyPageLabels } from "@/lib/analytics/replay"
import { num, pct } from "@/lib/analytics/traffic"
import { cn } from "@/lib/utils"

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "365", label: "1 year" },
] as const
type Range = (typeof RANGES)[number]["id"]

const ORANGE = "#d95f00"

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            {head.map((h, i) => (
              <th key={h} className={cn("whitespace-nowrap pb-2 pl-3 font-medium first:pl-0", i > 0 && "text-right")}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={cn("py-2.5", j === 0 ? "max-w-[20rem] truncate" : "whitespace-nowrap pl-3 text-right tabular-nums")}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ListingLink({ contentType, contentId, title }: { contentType: string; contentId: string; title?: string }) {
  const path = TYPE_PATH[contentType]
  return path ? (
    <Link href={`/${path}/${contentId}`} className="hover:underline">{title || "Untitled"}</Link>
  ) : (
    <span>{title || "Untitled"}</span>
  )
}

type TapRow = InteractionsReport["taps"]["top"][number]
const tapRows = (rows: TapRow[]) =>
  rows.map((r) => [
    <span key="l" title={r.label}>{r.label}</span>,
    AREA_LABELS[r.area] ?? r.area,
    <span key="p" className="font-mono text-[12px]">{r.page}</span>,
    num(r.n),
  ])

/** Share still watching / still going at each step: one bar each, single hue. */
function ReachRow({ label, share, hint }: { label: string; share: number | null; hint: string }) {
  return (
    <div className="grid grid-cols-[6rem_1fr_3.5rem] items-center gap-3" title={hint}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full" style={{ width: `${(share ?? 0) * 100}%`, background: ORANGE }} />
      </div>
      <p className="text-right text-xs tabular-nums text-foreground">{pct(share)}</p>
    </div>
  )
}

/** Shares + saves + subscribes per day, one series, hover for the split. */
function DailyBars({ series }: { series: InteractionsReport["engagement"]["series"] }) {
  const max = Math.max(1, ...series.map((d) => d.shares + d.saves + d.subscribes))
  return (
    <div className="flex h-28 items-end gap-[2px]">
      {series.map((d) => {
        const total = d.shares + d.saves + d.subscribes
        return (
          <div
            key={d.day}
            className="flex-1 rounded-t-[4px]"
            style={{ height: `${Math.max(2, (total / max) * 100)}%`, background: ORANGE }}
            title={`${d.day}: ${num(d.shares)} shares, ${num(d.saves)} saves, ${num(d.subscribes)} subscribes`}
          />
        )
      })}
    </div>
  )
}

export default function AdminInteractions() {
  const [range, setRange] = useState<Range>("30")
  const [data, setData] = useState<InteractionsReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchInteractionsReport(Number(range)))
    } catch (error: any) {
      toast.error(error?.message || "Failed to load interactions")
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const t = data?.taps
  const e = data?.engagement
  const st = data?.plays.stories
  const pl = data?.plays.playlists

  return (
    <AdminShell
      title="Interactions"
      description="Taps, dead and rage clicks, shares, saves and subscribes, and how far people get through stories and playlists."
      onRefresh={load}
      refreshing={loading}
      width="wide"
    >
      <div className="space-y-5">
        <AnalyticsTabs />
        <SegmentedTabs items={RANGES.map((r) => ({ id: r.id, label: r.label }))} value={range} onChange={setRange} />

        <AdminStatGrid>
          <AdminStat label="Taps on buttons and links" value={t ? num(t.totals.taps) : "—"} icon={RiCursorLine} />
          <AdminStat
            label="Dead clicks"
            value={t ? num(t.totals.dead) : "—"}
            hint={t?.totals.deadRate != null ? `${pct(t.totals.deadRate)} of taps did nothing` : "Tapped, nothing happened"}
            icon={RiFocus3Line}
            emphasis={t && (t.totals.deadRate ?? 0) > 0.05 ? "attention" : "none"}
          />
          <AdminStat
            label="Rage clicks"
            value={t ? num(t.totals.rage) : "—"}
            hint="Three or more quick taps on one spot"
            icon={RiEmotionUnhappyLine}
            emphasis={t && (t.totals.rageRate ?? 0) > 0.02 ? "attention" : "none"}
          />
          <AdminStat
            label="Stories watched to the end"
            value={st ? pct(st.completionRate) : "—"}
            hint={st ? `${num(st.plays)} plays · typically ${st.medianFrames ?? "—"} frames` : undefined}
            icon={RiPlayCircleLine}
          />
        </AdminStatGrid>

        <ReelTapsPanel reels={data?.reels} />

        <AdminSection title="Most tapped" description="Buttons and links, by what they say, where they are and on which page. Numbers and email addresses are never kept.">
          {loading && !data ? (
            <AdminSkeletonRows rows={5} />
          ) : !t?.top.length ? (
            <AdminEmpty title="No taps yet" />
          ) : (
            <Table head={["Button or link", "Place", "Page", "Taps"]} rows={tapRows(t.top)} />
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Dead clicks" description="Tapped and nothing happened within 1.5 s: a button with no effect, or a picture or pointer that looks tappable but is not.">
            {!t?.dead.length ? <AdminEmpty title="No dead clicks" /> : <Table head={["Tapped", "Place", "Page", "Times"]} rows={tapRows(t.dead)} />}
          </AdminSection>
          <AdminSection title="Rage clicks" description="Three or more taps on the same spot within a second: usually something slow or broken.">
            {!t?.rage.length ? <AdminEmpty title="No rage clicks" /> : <Table head={["Tapped", "Place", "Page", "Times"]} rows={tapRows(t.rage)} />}
          </AdminSection>
        </div>

        <AdminSection title="Frustration by page" description="Dead and rage clicks as a share of taps on each page.">
          {!t?.pages.length ? (
            <AdminEmpty title="No taps yet" />
          ) : (
            <Table
              head={["Page", "Taps", "Dead", "Rage", "Frustration"]}
              rows={t.pages.map((p) => [<span key="p" className="font-mono text-[12px]">{p.page}</span>, num(p.taps), num(p.dead), num(p.rage), pct(p.frustration)])}
            />
          )}
        </AdminSection>

        <AdminSection
          title="Shares, saves and subscribes"
          description={
            e
              ? `Listings: ${num(e.totals.listingShares)} shares, ${num(e.totals.listingSaves)} saves. Playlists: ${num(e.totals.playlistShares)} shares, ${num(e.totals.playlistSaves)} saves, ${num(e.totals.playlistSubscribes)} subscribes. Creators: ${num(e.totals.creatorSubscribes)} subscribes.`
              : "Per day."
          }
        >
          {!e?.series.length ? (
            <AdminEmpty title="Nothing shared, saved or subscribed yet" />
          ) : (
            <div className="space-y-3">
              <DailyBars series={e.series} />
              <p className="text-xs text-muted-foreground">
                Per day, all three together; hover a day for the split.
                {Object.keys(e.totals.subscribeVia).length
                  ? ` Subscribes came from: ${Object.entries(e.totals.subscribeVia).map(([k, v]) => `${VIA_LABELS[k] ?? k} ${num(v)}`).join(", ")}.`
                  : ""}
              </p>
            </div>
          )}
        </AdminSection>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection title="Listings shared and saved">
            {!e?.listings.length ? (
              <AdminEmpty title="None yet" />
            ) : (
              <Table
                head={["Listing", "Shares", "Saves"]}
                rows={e.listings.map((r) => [
                  TYPE_PATH[r.contentType] ? <Link key="l" href={`/${TYPE_PATH[r.contentType]}/${r.contentId}`} className="hover:underline">{r.title}</Link> : r.title,
                  num(r.shares),
                  num(r.saves),
                ])}
              />
            )}
          </AdminSection>
          <AdminSection title="Playlists shared, saved and subscribed" description="Net of people who later unsaved or unsubscribed shown on hover.">
            {!e?.playlists.length ? (
              <AdminEmpty title="None yet" />
            ) : (
              <Table
                head={["Playlist", "Shares", "Saves", "Subscribes"]}
                rows={e.playlists.map((r) => [
                  <Link key="l" href={`/playlists/${r.playlistId}`} className="hover:underline">{r.name}</Link>,
                  num(r.shares),
                  <span key="s" title={`${num(r.unsaves)} unsaved`}>{num(r.saves)}</span>,
                  <span key="u" title={`${num(r.unsubscribes)} unsubscribed`}>{num(r.subscribes)}</span>,
                ])}
              />
            )}
          </AdminSection>
        </div>

        {e?.creators.length ? (
          <AdminSection title="Creators subscribed to">
            <Table head={["Creator", "Subscribes", "Unsubscribes"]} rows={e.creators.map((c) => [c.name, num(c.subscribes), num(c.unsubscribes)])} />
          </AdminSection>
        ) : null}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AdminSection
            title="Stories: how far people watch"
            description={st?.dropAt ? `Most people stop after frame ${st.dropAt}.` : "Share of plays still watching at each frame."}
          >
            {!st?.plays ? (
              <AdminEmpty title="No story plays yet" />
            ) : (
              <div className="space-y-5">
                <div className="space-y-2">
                  {st.reached.map((r) => (
                    <ReachRow key={r.frame} label={`Frame ${r.frame}`} share={r.share} hint={`${pct(r.share)} of plays reached frame ${r.frame}`} />
                  ))}
                </div>
                <Table
                  head={["Story", "Plays", "To the end", "Typical frames"]}
                  rows={st.byKind.map((k) => [STORY_KIND_LABELS[k.kind] ?? k.kind, num(k.plays), pct(k.completionRate), k.medianFrames ?? "—"])}
                />
              </div>
            )}
          </AdminSection>
          <AdminSection
            title="Playlists: how far people go"
            description={pl ? `${num(pl.visits)} visits, ${pct(pl.openRate)} opened an item. Of those, ${pct(pl.completionRate)} opened every item.` : "Visits and items opened."}
          >
            {!pl?.plays ? (
              <AdminEmpty title="No items opened from playlists yet" />
            ) : (
              <div className="space-y-2">
                {pl.depth.map((d) => (
                  <ReachRow key={d.position} label={`Item ${d.position}`} share={d.share} hint={`${pct(d.share)} of visits that opened something went as deep as item ${d.position}`} />
                ))}
                <p className="pt-1 text-xs text-muted-foreground">Typically {pl.medianOpened ?? "—"} items opened per visit.</p>
              </div>
            )}
          </AdminSection>
        </div>

        <AdminSection title="Most played playlists" description="Visits that opened at least one item, and the share of the playlist opened.">
          {!pl?.top.length ? (
            <AdminEmpty title="None yet" />
          ) : (
            <Table
              head={["Playlist", "Items", "Plays", "Typical opened", "Share opened"]}
              rows={pl.top.map((r) => [
                <Link key="l" href={`/playlists/${r.playlistId}`} className="hover:underline">{r.name}</Link>,
                num(r.length),
                num(r.plays),
                r.medianOpened ?? "—",
                pct(r.avgShareOpened),
              ])}
            />
          )}
        </AdminSection>

        <AdminSection
          title="Session replays and heatmaps"
          description="Recorded on key pages only, and only for visitors who agreed to non-essential tracking. Typing, names and emails are masked."
        >
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolStatus
                name="PostHog: replays and click heatmaps"
                on={!!POSTHOG_KEY}
                href={POSTHOG_KEY ? `${POSTHOG_HOST.replace(".i.posthog.com", ".posthog.com")}/replay/home` : undefined}
                detail={POSTHOG_KEY ? `${pct(REPLAY_SAMPLE)} of sessions recorded` : "Set NEXT_PUBLIC_POSTHOG_KEY to turn on"}
              />
              <ToolStatus
                name="Microsoft Clarity: heatmaps (optional)"
                on={!!CLARITY_ID}
                href={CLARITY_ID ? `https://clarity.microsoft.com/projects/view/${CLARITY_ID}/heatmaps` : undefined}
                detail={CLARITY_ID ? "Heatmaps and recordings in Clarity" : "Set NEXT_PUBLIC_CLARITY_ID to turn on"}
              />
            </div>
            <p className="text-xs text-muted-foreground">Key pages: {keyPageLabels().join(" · ")}</p>
          </div>
        </AdminSection>
      </div>
    </AdminShell>
  )
}

function ToolStatus({ name, on, href, detail }: { name: string; on: boolean; href?: string; detail: string }) {
  return (
    <div className="rounded-up-lg border border-border p-3" data-tool-status={on ? "on" : "off"}>
      <p className="font-semibold text-foreground">{name}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        <span className={on ? "font-semibold text-foreground" : ""}>{on ? "On" : "Off"}</span> · {detail}
      </p>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-primary hover:underline">
          Open dashboard
        </a>
      ) : null}
    </div>
  )
}
