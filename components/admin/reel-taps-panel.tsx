"use client"

/**
 * For You reels: do people double tap like on TikTok, where do they tap to open a
 * listing, and do they swipe? Fingers and computers are kept apart, because a mouse
 * double-clicks out of habit.
 */

import { useState } from "react"
import { AdminEmpty, AdminSection } from "@/components/admin/ui"
import { SegmentedTabs } from "@/components/provider/provider-ui"
import { REEL_ZONE_LABELS, type InteractionsReport, type ReelReport } from "@/lib/analytics/interactions"
import { num, pct } from "@/lib/analytics/traffic"
import { cn } from "@/lib/utils"

/** Under this many people the shares still jump about. */
const ENOUGH_PEOPLE = 100

const TABS = [
  { id: "touch", label: "Phones and tablets" },
  { id: "computer", label: "Computers" },
] as const
type Tab = (typeof TABS)[number]["id"]

function Answer({ question, share, detail }: { question: string; share: number | null; detail: string }) {
  return (
    <div className="rounded-up-lg border border-border p-4">
      <p className="text-sm font-semibold text-foreground">{question}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">{share === null ? "0%" : pct(share)}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
    </div>
  )
}

/** Where on the screen people tap, on a drawing of a reel. Darker is more. */
function TapMap({ grid }: { grid: number[][] }) {
  const total = grid.flat().reduce((a, b) => a + b, 0)
  const most = Math.max(1, ...grid.flat())
  return (
    <div>
      <div role="img" aria-label="Where on a reel people tap to open the listing" className="relative mx-auto grid aspect-[9/16] w-full max-w-[230px] grid-cols-5 grid-rows-[repeat(8,1fr)] gap-0.5 overflow-hidden rounded-[22px] border border-border bg-muted p-1">
        {grid.flatMap((row, y) =>
          row.map((n, x) => {
            const share = total ? n / total : 0
            return (
              <span
                key={`${y}-${x}`}
                title={`${num(n)} taps, ${pct(share)}`}
                className={cn("grid place-items-center rounded-[5px] text-[10px] font-semibold tabular-nums", n / most > 0.45 ? "text-[#0B1233]" : "text-foreground")}
                style={{ background: n ? `rgba(255,106,0,${0.12 + 0.88 * (n / most)})` : undefined }}
              >
                {share >= 0.03 ? pct(share) : ""}
              </span>
            )
          }),
        )}
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Picture at the top, write-up and button at the bottom left, like and save buttons on the right.
      </p>
    </div>
  )
}

function Report({ r }: { r: ReelReport }) {
  if (!r.people) return <AdminEmpty title="Nobody has used the reels here yet" />
  const d = r.doubleTaps
  return (
    <div className="space-y-5">
      {r.people < ENOUGH_PEOPLE ? (
        <p className="rounded-up-lg bg-muted px-3 py-2 text-xs text-foreground">
          Only {num(r.people)} {r.people === 1 ? "person" : "people"} so far. Wait for {ENOUGH_PEOPLE} before deciding anything.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Answer
          question="Do people double tap?"
          share={d.share}
          detail={`${num(d.people)} of ${num(r.people)} people did, ${num(d.moreThanOnce)} of them more than once. ${num(d.total)} double taps, ${num(d.onPicture)} on the picture.`}
        />
        <Answer
          question="Do people swipe to open?"
          share={r.swipes.share}
          detail={`${num(r.swipes.people)} of ${num(r.people)} people did, for ${num(r.swipes.opens)} opens. ${num(r.swipes.cancelled)} swipes were let go halfway.`}
        />
        <Answer
          question="Do people tap the write-up?"
          share={r.words.share}
          detail={`${num(r.words.people)} of ${num(r.people)} people opened a listing by tapping its title or details.`}
        />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_260px]">
        <div>
          <p className="text-sm font-semibold text-foreground">How listings are opened</p>
          <p className="text-xs text-muted-foreground">{num(r.opens)} opens by {num(r.peopleOpened)} people. Double taps are not in here.</p>
          <div className="mt-3 space-y-2.5">
            {[...r.zones].sort((a, b) => b.opens - a.opens).map((z) => (
              <div key={z.zone} className="grid grid-cols-[8.5rem_1fr_6.5rem] items-center gap-3">
                <p className="text-xs text-foreground">{REEL_ZONE_LABELS[z.zone] ?? z.zone}</p>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-[#d95f00]" style={{ width: `${(z.share ?? 0) * 100}%` }} />
                </div>
                <p className="text-right text-xs tabular-nums text-foreground">
                  {num(z.opens)} · {pct(z.share ?? 0)}
                </p>
              </div>
            ))}
          </div>
        </div>
        <TapMap grid={r.grid} />
      </div>
    </div>
  )
}

export function ReelTapsPanel({ reels }: { reels: InteractionsReport["reels"] | undefined }) {
  const [tab, setTab] = useState<Tab>("touch")
  return (
    <AdminSection title="For You reels: taps and swipes" description="Double taps, where people tap to open a listing, and whether they swipe. A person is one browser.">
      {/* A backend from before this was added sends no reels. */}
      {!reels ? (
        <AdminEmpty title="No reel taps yet" />
      ) : (
        <div className="space-y-4">
          <SegmentedTabs items={TABS.map((t) => ({ id: t.id, label: t.label }))} value={tab} onChange={setTab} />
          <Report r={reels[tab]} />
        </div>
      )}
    </AdminSection>
  )
}
