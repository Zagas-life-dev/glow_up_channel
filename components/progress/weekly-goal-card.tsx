"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { RiFireFill, RiSnowflakeLine, RiMedalLine } from "react-icons/ri"
import { useAuth } from "@/lib/auth-context"
import { fetchProgress, newLevelSince, setWeeklyGoal, type Progress } from "@/lib/progress"
import { cn } from "@/lib/utils"

async function celebrate() {
  try {
    const { default: confetti } = await import("canvas-confetti")
    confetti({ particleCount: 90, spread: 70, origin: { y: 0.3 }, colors: ["#FF6A00", "#D6FF3F", "#FBFAF7"], disableForReducedMotion: true })
  } catch {
    /* decoration only */
  }
}

/**
 * "This week: apply to 2" with a ring, the streak (weeks at the goal, freezes
 * forgive a missed week), and the level. Weekly, not daily: no 11pm panic.
 * A new level since the last look gets confetti and a toast.
 */
export function WeeklyGoalCard({ className }: { className?: string }) {
  const { user } = useAuth()
  const [p, setP] = useState<Progress | null>(null)
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    if (!user) return
    let live = true
    fetchProgress()
      .then((data) => {
        if (!live) return
        setP(data)
        const up = newLevelSince(data.level.level)
        if (up) {
          void celebrate()
          toast.success(`Level ${up}: ${data.level.name}!`, { description: "Every application counts. Keep going." })
        }
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [user])

  if (!user || !p) return null

  const done = Math.min(p.thisWeek, p.goal)
  const pct = Math.round((done / p.goal) * 100)
  const hit = p.thisWeek >= p.goal
  const choose = async (g: number) => {
    setPicking(false)
    try {
      setP(await setWeeklyGoal(g))
    } catch {
      toast.error("Could not change the goal right now.")
    }
  }

  return (
    <section aria-label="Your weekly goal" className={cn("rounded-[1.25rem] bg-card p-3.5 shadow-sm ring-1 ring-border/60", className)}>
      <div className="flex items-center gap-3">
        <span
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full"
          style={{ background: `conic-gradient(#FF6A00 ${pct}%, rgba(127,127,127,.2) 0)` }}
          aria-hidden
        >
          <span className="grid h-[38px] w-[38px] place-items-center rounded-full bg-card text-[12px] font-extrabold">
            {done}/{p.goal}
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-foreground">
            {hit ? "Goal hit this week 🎉" : `This week: apply to ${p.goal}`}
          </p>
          <p className="text-[12px] text-muted-foreground">
            {hit
              ? "Anything more is a bonus."
              : `${p.goal - p.thisWeek} to go · ${p.daysLeftInWeek} day${p.daysLeftInWeek === 1 ? "" : "s"} left`}{" "}
            ·{" "}
            <button type="button" className="font-semibold underline" onClick={() => setPicking((v) => !v)}>
              change goal
            </button>
          </p>
        </div>
        {p.streak > 0 && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-up-orange-tint px-2.5 py-1 text-[12px] font-extrabold text-up-orange-ink">
            <RiFireFill className="h-4 w-4 text-up-orange" aria-hidden />
            {p.streak} wk
          </span>
        )}
      </div>

      {picking && (
        <div className="mt-3 flex items-center gap-2 text-[12.5px]">
          <span className="text-muted-foreground">Applies a week:</span>
          {p.goals.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => void choose(g)}
              className={cn("rounded-full px-3 py-1 font-bold", g === p.goal ? "bg-up-navy text-up-on-navy" : "bg-up-fill")}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex gap-1" aria-label="Last 8 weeks">
          {p.weeks.map((w) => (
            <span
              key={w.start}
              title={`${w.start}: ${w.count} applied${w.frozen ? " (freeze used)" : ""}`}
              className={cn("h-4 w-4 rounded-[5px]", w.hit ? "bg-up-orange" : w.frozen ? "bg-sky-300" : "bg-up-fill")}
            />
          ))}
        </div>
        <span className="flex items-center gap-1 text-[11.5px] font-semibold text-muted-foreground">
          <RiSnowflakeLine className="h-3.5 w-3.5" aria-hidden /> {p.freezesLeft} freeze{p.freezesLeft === 1 ? "" : "s"} left
        </span>
      </div>

      <p className="mt-2.5 flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
        <RiMedalLine className="h-4 w-4 text-up-orange" aria-hidden />
        Level {p.level.level} · {p.level.name}
        {p.level.next ? <span className="font-medium text-muted-foreground">· {p.level.next.toGo} more to Level {p.level.next.level}</span> : null}
      </p>
    </section>
  )
}
