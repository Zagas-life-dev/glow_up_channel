"use client"

/**
 * Admin: did flyers, stock photos and videos on story slides lift activity and
 * retention? Two windows of equal length either side of the launch, then the
 * slides since launch split by what they showed. Backend: storyMediaTestService.
 */

import { useCallback, useEffect, useState } from "react"
import { AdminSection, AdminSkeletonStats, AdminStat, AdminStatGrid } from "@/components/admin/ui"
import { fetchStoryMediaTest, type MediaTestSlides, type StoryMediaTest } from "@/lib/stories/api"
import { cn } from "@/lib/utils"

const WINDOWS = [7, 14, 28]
const MEDIA_NAMES: Record<string, string> = {
  flyer: "Real flyer",
  photo: "Stock photo",
  video: "Stock video",
  text: "Text only",
}
const LOOK_NAMES: Record<string, string> = {
  framed: "Framed",
  bleed: "Full bleed",
  stage: "Blur stage",
  poster: "Poster card",
  split: "Split magazine",
  reveal: "Reveal",
}

const num = (n: number | null | undefined, suffix = "") => (n === null || n === undefined ? "—" : `${n.toLocaleString()}${suffix}`)
const secs = (ms: number | null | undefined) => (ms === null || ms === undefined ? "—" : `${(ms / 1000).toFixed(1)}s`)
/** A change: points for rates, % for counts. */
const delta = (n: number | null | undefined, points: boolean) =>
  n === null || n === undefined ? "" : `${n > 0 ? "+" : ""}${n}${points ? " pts" : "%"}`

export function StoryMediaTestSection() {
  const [days, setDays] = useState(14)
  const [data, setData] = useState<StoryMediaTest | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      setData(await fetchStoryMediaTest(days))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the media test")
    }
  }, [days])

  useEffect(() => {
    load()
  }, [load])

  const launch = data ? new Date(data.launch).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""

  const stat = (label: string, key: string, pre: number | null | undefined, post: number | null | undefined, opts: { suffix?: string; points?: boolean; ms?: boolean } = {}) => {
    const change = data?.change?.[key]
    const value = opts.ms ? secs(post) : num(post, opts.suffix)
    const before = opts.ms ? secs(pre) : num(pre, opts.suffix)
    return (
      <AdminStat
        key={key}
        label={label}
        value={value}
        hint={`before ${before}${change !== undefined && change !== null ? ` · ${delta(change, !!opts.points)}` : ""}`}
        emphasis={change && change > 0 ? "positive" : "none"}
      />
    )
  }

  return (
    <AdminSection
      title="4. Media test: flyers, photos and videos"
      description={`Slides got flyers, free stock photos and videos on ${launch}. Before vs after compares two windows of the same length either side of that moment; by media compares slides shown over the same days.`}
    >
      <div className="mb-4 flex gap-1" role="group" aria-label="Window">
        {WINDOWS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDays(d)}
            className={cn("h-9 rounded-lg px-3 text-sm font-medium", d === days ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted")}
          >
            Up to {d} days each side
          </button>
        ))}
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {!data && !error ? <AdminSkeletonStats /> : null}

      {data && !data.started ? <p className="text-sm text-muted-foreground">Starts at {launch}.</p> : null}

      {data?.started && data.pre && data.post ? (
        <div className="space-y-6">
          {!data.enoughData ? (
            <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              Early read: {data.windowDays} day{data.windowDays === 1 ? "" : "s"} each side. Wait for at least 3 days and a few hundred slides on each side before acting on it.
            </p>
          ) : null}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-foreground">Activity</h3>
            <AdminStatGrid>
              {stat("Members opening stories / day", "avgOpenersPerDay", data.pre.avgOpenersPerDay, data.post.avgOpenersPerDay)}
              {stat("Of active members, opened a story", "pctOfActiveWhoOpened", data.pre.pctOfActiveWhoOpened, data.post.pctOfActiveWhoOpened, { suffix: "%", points: true })}
              {stat("Slides per open", "slidesPerOpen", data.pre.slidesPerOpen, data.post.slidesPerOpen)}
              {stat("Stories finished per open", "finishedPerOpen", data.pre.finishedPerOpen, data.post.finishedPerOpen)}
              {stat("Time on a slide (median)", "medianDwellMs", data.pre.medianDwellMs, data.post.medianDwellMs, { ms: true })}
              {stat("Skipped in under 1.5s", "quickSkipPct", data.pre.quickSkipPct, data.post.quickSkipPct, { suffix: "%", points: true })}
              {stat("Applies, saves, opens / 100 slides", "actionsPer100Slides", data.pre.actionsPer100Slides, data.post.actionsPer100Slides, { points: true })}
              {stat("Applies / 100 slides", "appliesPer100Slides", data.pre.appliesPer100Slides, data.post.appliesPer100Slides, { points: true })}
            </AdminStatGrid>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-foreground">Retention</h3>
            <AdminStatGrid>
              {stat("Back the next day", "backNextDayPct", data.pre.backNextDayPct, data.post.backNextDayPct, { suffix: "%", points: true })}
              {stat("Back within 7 days", "backWithin7DaysPct", data.pre.backWithin7DaysPct, data.post.backWithin7DaysPct, { suffix: "%", points: true })}
              {stat("Opened stories again later", "openedAgainLaterPct", data.pre.openedAgainLaterPct, data.post.openedAgainLaterPct, { suffix: "%", points: true })}
              <AdminStat
                label="Members in the test"
                value={num(data.post.members)}
                hint={`before ${num(data.pre.members)} · return measured on ${data.post.retentionBase.nextDay} next-day, ${data.post.retentionBase.within7Days} 7-day`}
              />
            </AdminStatGrid>
            <p className="mt-2 text-xs text-muted-foreground">
              Retention counts members who opened a story in the window and came back to UP on any surface. 7-day numbers only include members whose 7 days have passed.
            </p>
          </div>

          <MediaTable title="By what the slide showed (since launch)" rows={data.byMedia || {}} names={MEDIA_NAMES} />
          <MediaTable title="By look (slides with a flyer, photo or video)" rows={data.byLook || {}} names={LOOK_NAMES} />
        </div>
      ) : null}
    </AdminSection>
  )
}

function MediaTable({ title, rows, names }: { title: string; rows: Record<string, MediaTestSlides>; names: Record<string, string> }) {
  const entries = Object.entries(rows).filter(([, r]) => r.slides > 0).sort((a, b) => b[1].slides - a[1].slides)
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-foreground">{title}</h3>
      {entries.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Slide</th>
                <th className="py-2 pr-3 text-right font-medium">Slides seen</th>
                <th className="py-2 pr-3 text-right font-medium">Median time</th>
                <th className="py-2 pr-3 text-right font-medium">Quick skips</th>
                <th className="py-2 pr-3 text-right font-medium">Applies / 100</th>
                <th className="py-2 text-right font-medium">All actions / 100</th>
              </tr>
            </thead>
            <tbody>
              {entries.map(([key, r]) => (
                <tr key={key} className="border-b border-border/60 last:border-0">
                  <td className="py-2.5 pr-3 font-medium text-foreground">{names[key] || key}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{r.slides.toLocaleString()}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{secs(r.medianDwellMs)}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{num(r.quickSkipPct, "%")}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{num(r.appliesPer100Slides)}</td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">{num(r.actionsPer100Slides)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No slides tagged yet: this fills in as members view stories on the new version.</p>
      )}
    </div>
  )
}
