"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { RiShareForwardLine, RiTrophyLine } from "react-icons/ri"
import { useAuth } from "@/lib/auth-context"
import { fetchProgress, type Progress } from "@/lib/progress"
import { getSiteUrl } from "@/lib/site-url"
import { cn } from "@/lib/utils"

/**
 * "Your month on UP" (applied / submitted / won) and the win cards: every
 * accepted outcome in the tracker, with a share button. A shared win is the
 * best advert UP has: a real person saying it worked.
 */
export function WinsPanel({ className }: { className?: string }) {
  const { user } = useAuth()
  const [p, setP] = useState<Progress | null>(null)
  useEffect(() => {
    if (!user) return
    fetchProgress().then(setP).catch(() => {})
  }, [user])
  if (!user || !p) return null

  const month = new Date().toLocaleDateString(undefined, { month: "long" })
  const share = async (title: string) => {
    const text = `I got it! ${title}, found on UP 🎉 Find yours:`
    const url = `${getSiteUrl()}/?src=win-share`
    try {
      if (navigator.share) await navigator.share({ title: "I got it!", text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        toast.success("Copied. Paste it anywhere to share your win.")
      }
    } catch {
      /* share sheet closed */
    }
  }

  return (
    <section aria-label="Your progress" className={cn("space-y-3", className)}>
      <div className="rounded-[1.25rem] bg-card p-4 shadow-sm ring-1 ring-border/60">
        <p className="text-[13px] font-bold text-foreground">Your {month} on UP</p>
        <p className="mt-1 text-[22px] font-extrabold text-foreground">
          {p.month.applied} applied · {p.month.submitted} submitted · {p.month.won} won
        </p>
        <p className="mt-1 text-[12px] text-muted-foreground">
          Level {p.level.level} · {p.level.name}
          {p.level.next ? ` · ${p.level.next.toGo} more applications to Level ${p.level.next.level}` : ""}
        </p>
      </div>
      {p.wins.map((w) => (
        <div key={w.id} className="rounded-[1.25rem] bg-up-navy p-5 text-center text-up-on-navy dark:bg-up-lead">
          <p className="flex items-center justify-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-up-lime">
            <RiTrophyLine className="h-4 w-4" aria-hidden /> You got it
          </p>
          <p className="mt-1.5 text-[19px] font-extrabold leading-snug">{w.title}</p>
          {w.provider && <p className="text-[12.5px] opacity-80">{w.provider}</p>}
          <button
            type="button"
            onClick={() => void share(w.title)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-up-orange px-4 py-2 text-[13px] font-extrabold text-white"
          >
            <RiShareForwardLine className="h-4 w-4" aria-hidden /> Share my win
          </button>
        </div>
      ))}
    </section>
  )
}
