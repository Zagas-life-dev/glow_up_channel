"use client"

import { cn } from "@/lib/utils"
import { useSeason } from "./season-context"

/**
 * Falling particles inside a popup (the gift popup, the advent calendar):
 * snow at Christmas, orange and purple confetti at Halloween, pastel petals at
 * Easter, gold sparkles at Eid, pink petals at Valentine's, confetti on
 * Workers' Day. Pure CSS, a fixed deterministic scatter (same on server and client),
 * never takes a tap. Drop it into any `relative overflow-hidden` container.
 * `always` forces snow outside the season (the advent calendar is Christmas
 * by definition).
 */

const FLAKES = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37 + 5) % 100,
  top: (i * 53 + 11) % 100,
  size: 3 + ((i * 7) % 5),
  duration: 5 + ((i * 13) % 6),
  delay: -((i * 17) % 10),
  drift: ((i % 5) - 2) * 12,
}))

const COLORS = {
  christmas: ["rgba(255,255,255,0.9)"],
  halloween: ["#FF8A3D", "#9B5CFF", "#FF6A00"],
  easter: ["#FFB4C8", "#B8E1FF", "#FFE08A", "#8EE3C8"],
  eid: ["#E8B931", "#FFE08A", "#FFF6D6"],
  valentines: ["#E11D48", "#FB7185", "#F9A8D4"],
  workers: ["#FF6A00", "#FACC15", "#22C55E", "#2F7DF6"],
  newyear: ["#F5C04A", "#FFE08A", "#D7DCE6", "#FFFFFF"],
} as const

export function PopupSnow({ className, always = false }: { className?: string; always?: boolean }) {
  const { season } = useSeason()
  const kind = always ? "christmas" : season
  if (!kind) return null
  const palette = COLORS[kind]

  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 z-0 overflow-hidden", className)}>
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={cn("absolute block animate-[up-popup-fall_linear_infinite]", kind === "christmas" ? "rounded-full" : "rounded-[2px]")}
          style={
            {
              left: `${f.left}%`,
              // Where it rests under reduced motion; the animation overrides it.
              top: `${f.top}%`,
              width: kind === "christmas" ? f.size : f.size + 2,
              height: f.size,
              background: palette[i % palette.length],
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
