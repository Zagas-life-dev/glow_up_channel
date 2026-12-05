"use client"

import { UpMascot } from "@/components/seasonal/up-mascot"
import { useSeason } from "@/components/seasonal/season-context"
import { cn } from "@/lib/utils"

/**
 * Uppie, the UP mascot, with a speech bubble. Used where we want someone to feel
 * welcomed and excited rather than processed: onboarding, the sign-up pages, and
 * the "sign up to save this" pop-up. Dressed for the season like everywhere else.
 */
export function UppieSays({
  children,
  size = "md",
  className,
  bubbleClassName,
}: {
  children: React.ReactNode
  size?: "sm" | "md" | "lg"
  className?: string
  bubbleClassName?: string
}) {
  const { season } = useSeason()
  const h = size === "sm" ? "h-[64px]" : size === "lg" ? "h-[120px]" : "h-[88px]"
  return (
    <div className={cn("flex items-end gap-3", className)}>
      <UpMascot season={season} className={cn(h, "w-auto shrink-0")} />
      <div
        className={cn(
          "relative mb-3 rounded-2xl rounded-bl-md bg-up-navy px-4 py-3 text-[14px] font-semibold leading-snug text-up-on-navy shadow-up-pop duration-300 animate-in fade-in-0 slide-in-from-left-2 dark:bg-up-lead",
          bubbleClassName,
        )}
        aria-live="polite"
      >
        {children}
      </div>
    </div>
  )
}
