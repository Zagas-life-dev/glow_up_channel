"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { RiGiftLine, RiSparkling2Fill } from "react-icons/ri"
import { cn } from "@/lib/utils"

type DropItem = { _id: string; title: string; type: "opportunity" | "job" | "event" | "resource"; company?: string; organization?: string }

const PATH: Record<DropItem["type"], string> = { opportunity: "opportunities", job: "jobs", event: "events", resource: "resources" }
const KEY = "up-daily-drop-revealed"
const today = () => new Date().toISOString().slice(0, 10)

/**
 * Today's drop: the reader's top 3 picks behind a tap-to-reveal cover, new every
 * day (the 9:00 daily-picks push points here). The reveal is the small moment of
 * suspense; the prize is always a real listing that fits them. Once revealed it
 * stays open for the day.
 */
export function DailyDrop({ items, className }: { items: DropItem[]; className?: string }) {
  const [open, setOpen] = useState<boolean | null>(null)
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(KEY) === today())
    } catch {
      setOpen(false)
    }
  }, [])

  const picks = items.filter((i) => i.type !== "resource").slice(0, 3)
  if (open === null || picks.length === 0) return null

  const reveal = () => {
    setOpen(true)
    try {
      localStorage.setItem(KEY, today())
    } catch {
      /* ignore */
    }
    void import("canvas-confetti")
      .then(({ default: c }) => c({ particleCount: 60, spread: 60, origin: { y: 0.35 }, colors: ["#FF6A00", "#D6FF3F"], disableForReducedMotion: true }))
      .catch(() => {})
  }

  return (
    <section aria-label="Today's drop" className={cn("relative overflow-hidden rounded-[1.25rem] bg-card shadow-sm ring-1 ring-border/60", className)}>
      <div className="p-3.5">
        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-up-orange">
          <RiSparkling2Fill className="h-3.5 w-3.5" aria-hidden /> Today&apos;s drop · {picks.length} picks for you
        </p>
        <ol className="space-y-2">
          {picks.map((p, i) => (
            <li key={p._id}>
              <Link href={`/${PATH[p.type]}/${p._id}?src=daily-drop`} className="flex items-baseline gap-2 hover:underline">
                <span className="text-[12px] font-extrabold text-up-orange">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-bold text-foreground">{p.title}</span>
                  {(p.company || p.organization) && <span className="block truncate text-[12px] text-muted-foreground">{p.company || p.organization}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-[11.5px] text-muted-foreground">A new drop every morning at 9.</p>
      </div>
      {!open && (
        <button
          type="button"
          onClick={reveal}
          className="absolute inset-0 grid place-items-center text-white transition-opacity"
          style={{ background: "repeating-linear-gradient(45deg,#FF6A00,#FF6A00 14px,#FF8A33 14px,#FF8A33 28px)" }}
        >
          <span className="flex flex-col items-center gap-1">
            <RiGiftLine className="h-7 w-7" aria-hidden />
            <span className="text-[16px] font-extrabold">Tap to reveal today&apos;s drop</span>
            <span className="text-[12px] font-semibold opacity-90">3 picks, chosen for you</span>
          </span>
        </button>
      )}
    </section>
  )
}
