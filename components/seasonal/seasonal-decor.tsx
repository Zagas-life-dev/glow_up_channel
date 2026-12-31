"use client"

import { cn } from "@/lib/utils"
import { useSeason } from "./season-context"

/**
 * Static seasonal decorations: a topper on the UP logo tile (Santa hat, witch
 * hat, bunny ears, crescent, heart, hard hat), strings (lights, lanterns,
 * hearts, bunting), and the mobile corner ornament.
 * There is no greeting card and no off switch: in season, everyone gets the
 * theme. Toppers, corners and cards stay in the brand colours plus lime;
 * the light strings use classic seasonal colours so each season reads at a glance.
 */

/** Sits on the logo tile. The tile must be `relative`. */
export function SeasonalLogoTopper({ className, size = "md" }: { className?: string; size?: "md" | "sm" }) {
  const { season } = useSeason()
  const sm = size === "sm"
  if (season === "christmas") {
    return (
      <svg
        viewBox="0 0 64 48"
        aria-hidden="true"
        className={cn("pointer-events-none absolute -right-3 -top-4 h-7 w-9 rotate-[18deg] drop-shadow-sm", sm && "-right-2.5 -top-2 h-5 w-[26px]", className)}
      >
        {/* Hat body */}
        <path d="M6 38 C14 18 30 4 46 8 C54 10 58 18 56 24 C50 18 44 20 42 26 L44 38 Z" fill="#E2312D" />
        <path d="M30 10 C38 6 48 6 54 14" stroke="#B81F1C" strokeWidth="2" fill="none" opacity="0.5" />
        {/* Fur brim */}
        <rect x="2" y="34" width="46" height="11" rx="5.5" fill="#FBFAF7" stroke="rgba(11,18,51,0.22)" strokeWidth="1.5" />
        {/* Pom-pom */}
        <circle cx="56" cy="26" r="6.5" fill="#FBFAF7" stroke="rgba(11,18,51,0.22)" strokeWidth="1.5" />
      </svg>
    )
  }
  if (season === "easter") {
    return (
      <svg
        viewBox="0 0 48 40"
        aria-hidden="true"
        className={cn("pointer-events-none absolute -top-6 left-1/2 h-8 w-10 -translate-x-1/2", sm && "-top-[18px] h-6 w-8", className)}
      >
        <g className="origin-bottom animate-[up-ear-wiggle_4s_ease-in-out_infinite]">
          <ellipse cx="15" cy="20" rx="7" ry="18" fill="#FBFAF7" stroke="rgba(11,18,51,0.18)" strokeWidth="1.2" transform="rotate(-12 15 38)" />
          <ellipse cx="15" cy="21" rx="3.4" ry="13" fill="#FFB4C8" transform="rotate(-12 15 38)" />
        </g>
        <ellipse cx="33" cy="20" rx="7" ry="18" fill="#FBFAF7" stroke="rgba(11,18,51,0.18)" strokeWidth="1.2" transform="rotate(12 33 38)" />
        <ellipse cx="33" cy="21" rx="3.4" ry="13" fill="#FFB4C8" transform="rotate(12 33 38)" />
      </svg>
    )
  }
  if (season === "halloween") {
    return (
      <svg
        viewBox="0 0 64 52"
        aria-hidden="true"
        className={cn("pointer-events-none absolute -right-3 -top-5 h-8 w-10 rotate-[14deg] drop-shadow-sm", sm && "-right-2 -top-4 h-6 w-[30px]", className)}
      >
        {/* Brim */}
        <ellipse cx="30" cy="44" rx="28" ry="6.5" fill="#0B1233" stroke="rgba(251,250,247,0.6)" strokeWidth="1.4" />
        {/* Cone with a bent tip */}
        <path d="M14 44 C20 30 24 16 34 6 C40 2 48 4 52 10 C46 9 42 12 42 18 L46 44 Z" fill="#0B1233" stroke="rgba(251,250,247,0.6)" strokeWidth="1.4" />
        {/* Orange band + lime buckle */}
        <path d="M15.5 38 L45.4 38 L46 44 L14 44 Z" fill="#FF6A00" />
        <rect x="26" y="37" width="7" height="7" rx="1" fill="none" stroke="#D6FF3F" strokeWidth="1.6" />
      </svg>
    )
  }
  if (season === "eid") {
    return (
      <svg
        viewBox="0 0 48 48"
        aria-hidden="true"
        className={cn("pointer-events-none absolute -right-3 -top-4 h-8 w-8 rotate-[-12deg] drop-shadow-[0_0_6px_rgba(232,185,49,0.8)]", sm && "-right-2 -top-3 h-6 w-6", className)}
      >
        {/* Crescent moon and star */}
        <path d="M30 6 A18 18 0 1 0 42 34 A14 14 0 1 1 30 6 Z" fill="#E8B931" stroke="rgba(11,18,51,0.25)" strokeWidth="1" />
        <path d="M38 12 l1.8 3.8 4.2 0.6 -3 2.9 0.7 4.2 -3.7 -2 -3.7 2 0.7 -4.2 -3 -2.9 4.2 -0.6z" fill="#FFF6D6" />
      </svg>
    )
  }
  if (season === "valentines") {
    return (
      <svg
        viewBox="0 0 48 44"
        aria-hidden="true"
        className={cn("pointer-events-none absolute -right-3 -top-4 h-7 w-8 rotate-[14deg] animate-[up-heartbeat_1.6s_ease-in-out_infinite] drop-shadow-sm", sm && "-right-2.5 -top-2.5 h-5 w-6", className)}
      >
        <path d="M24 42 C4 28 0 18 6 9 C12 1 22 4 24 12 C26 4 36 1 42 9 C48 18 44 28 24 42 Z" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="14" cy="14" r="3" fill="#FFFFFF" opacity="0.6" />
      </svg>
    )
  }
  if (season === "newyear") {
    return (
      <svg
        viewBox="0 0 48 56"
        aria-hidden="true"
        className={cn("pointer-events-none absolute -right-3 -top-6 h-9 w-8 rotate-[16deg] drop-shadow-sm", sm && "-right-2 -top-4 h-7 w-6", className)}
      >
        {/* Party hat with a pompom and stars */}
        <path d="M24 2 L44 50 L4 50 Z" fill="#0A0F2C" stroke="#F5C04A" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M14 26 l2 4 4 .6 -3 2.8 .8 4 -3.8 -2 -3.8 2 .8 -4 -3 -2.8 4 -.6z M30 34 l1.6 3.2 3.4 .5 -2.5 2.4 .6 3.4 -3.1 -1.6 -3.1 1.6 .6 -3.4 -2.5 -2.4 3.4 -.5z" fill="#F5C04A" />
        <rect x="2" y="47" width="44" height="7" rx="3.5" fill="#D7DCE6" />
        <circle cx="24" cy="4" r="4.5" fill="#F5C04A" />
      </svg>
    )
  }
  if (season === "workers") {
    return (
      <svg
        viewBox="0 0 64 44"
        aria-hidden="true"
        className={cn("pointer-events-none absolute -right-3 -top-4 h-7 w-10 rotate-[12deg] drop-shadow-sm", sm && "-right-2.5 -top-2.5 h-5 w-7", className)}
      >
        {/* Hard hat */}
        <path d="M10 34 C10 16 20 6 32 6 C44 6 54 16 54 34 Z" fill="#FACC15" stroke="#0B1233" strokeWidth="2" />
        <path d="M28 7 h8 v27 h-8 z" fill="#F0B800" />
        <rect x="2" y="32" width="60" height="8" rx="4" fill="#FACC15" stroke="#0B1233" strokeWidth="2" />
      </svg>
    )
  }
  return null
}

/**
 * A string of twinkling bulbs hanging from an edge — each season has its own set.
 *   - Christmas: classic multicolour bulbs (red, green, gold, blue, orange).
 *   - Halloween: little glowing pumpkins between purple and slime-green bulbs.
 * `tone` only changes the wire: cream on the navy sidebar/landing header,
 * the page separator colour on light chrome such as the mobile bottom nav.
 */
const CHRISTMAS_BULBS = ["#E2312D", "#1FA35B", "#FFC93C", "#2F7DF6", "#FF6A00"]
const HALLOWEEN_BULBS = ["pumpkin", "#8B3DFF", "pumpkin", "#7BE03A"] as const

export function SeasonalLights({
  className,
  tone = "navy",
  count = 8,
}: {
  className?: string
  tone?: "navy" | "page"
  count?: number
}) {
  const { season } = useSeason()
  if (season !== "christmas" && season !== "halloween" && season !== "eid" && season !== "valentines" && season !== "workers" && season !== "newyear") return null
  const wire = tone === "navy" ? "rgba(251,250,247,0.4)" : "var(--up-sep)"
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 -bottom-[13px] h-5 overflow-hidden", className)}>
      <svg className="absolute inset-x-0 top-0 h-2 w-full" preserveAspectRatio="none" viewBox="0 0 100 8">
        <path d="M0 1 Q 6.25 7 12.5 1 T 25 1 T 37.5 1 T 50 1 T 62.5 1 T 75 1 T 87.5 1 T 100 1" stroke={wire} strokeWidth="0.8" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute inset-x-0 top-0 flex justify-around px-1">
        {Array.from({ length: count }, (_, i) => {
          const delay = `${(i % 4) * 0.45}s`
          if (season === "eid") return <Lantern key={i} delay={delay} color={i % 2 ? "#E8B931" : "#2BB68A"} />
          if (season === "newyear") return <Bulb key={i} color={["#F5C04A", "#D7DCE6", "#FFFFFF"][i % 3]} delay={delay} />
          if (season === "valentines")
            return (
              <span key={i} className="mt-[3px] flex flex-col items-center animate-[up-twinkle_2.4s_ease-in-out_infinite]" style={{ animationDelay: delay }}>
                <svg viewBox="0 0 12 11" className="h-[10px] w-[11px]" style={{ filter: `drop-shadow(0 0 4px ${i % 2 ? "#FB7185" : "#E11D48"})` }}>
                  <path d="M6 10.5 C1 7 0 4.5 1.5 2.2 C3 0.2 5.5 1 6 3 C6.5 1 9 0.2 10.5 2.2 C12 4.5 11 7 6 10.5 Z" fill={i % 2 ? "#FB7185" : "#E11D48"} />
                </svg>
              </span>
            )
          if (season === "workers")
            return (
              <span
                key={i}
                className="mt-[2px] block h-[10px] w-[10px] [clip-path:polygon(0_0,100%_0,50%_100%)]"
                style={{ background: ["#FF6A00", "#FACC15", "#22C55E", "#2F7DF6"][i % 4] }}
              />
            )
          if (season === "halloween") {
            const kind = HALLOWEEN_BULBS[i % HALLOWEEN_BULBS.length]
            if (kind === "pumpkin") {
              return (
                <span key={i} className="mt-[3px] flex flex-col items-center animate-[up-twinkle_2.8s_ease-in-out_infinite]" style={{ animationDelay: delay }}>
                  <span className="block h-[3px] w-[2px] rounded-sm bg-[#3F8F2A]" />
                  <span
                    className="block h-[8px] w-[10px] rounded-[45%]"
                    style={{
                      background: "radial-gradient(circle at 50% 60%, #FFD27A 0 22%, #FF6A00 60%)",
                      boxShadow: "0 0 7px #FF6A00, inset -2px 0 0 rgba(0,0,0,0.12), inset 2px 0 0 rgba(0,0,0,0.12)",
                    }}
                  />
                </span>
              )
            }
            return <Bulb key={i} color={kind} delay={delay} />
          }
          return <Bulb key={i} color={CHRISTMAS_BULBS[i % CHRISTMAS_BULBS.length]} delay={delay} />
        })}
      </div>
    </div>
  )
}

/** A small glowing lantern (fanous) for Eid strings. */
function Lantern({ color, delay }: { color: string; delay: string }) {
  return (
    <span className="mt-[2px] flex flex-col items-center animate-[up-twinkle_2.8s_ease-in-out_infinite]" style={{ animationDelay: delay }}>
      <span className="block h-[2px] w-[4px] rounded-t-full bg-[#B8860B]" />
      <span
        className="block h-[10px] w-[7px] rounded-[3px_3px_4px_4px]"
        style={{
          background: `linear-gradient(180deg, #FFF3C4 0 40%, ${color})`,
          boxShadow: `0 0 8px 1px ${color}, inset 0 0 0 1px rgba(184,134,11,0.6)`,
        }}
      />
      <span className="block h-[2px] w-[3px] rounded-b-full bg-[#B8860B]" />
    </span>
  )
}

/** One glass bulb with a socket cap, a highlight and a soft glow in its own colour. */
function Bulb({ color, delay }: { color: string; delay: string }) {
  return (
    <span className="mt-[3px] flex flex-col items-center animate-[up-twinkle_2.4s_ease-in-out_infinite]" style={{ animationDelay: delay }}>
      <span className="block h-[3px] w-[4px] rounded-t-[1px] bg-[#3A3F55]" />
      <span
        className="block h-[9px] w-[6px] rounded-b-full rounded-t-[3px]"
        style={{
          background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.75) 0 18%, ${color} 45%)`,
          boxShadow: `0 0 8px 1px ${color}`,
        }}
      />
    </span>
  )
}

/** A row of tiny painted eggs resting on an edge. Easter only. */
export function SeasonalEggRow({ className, count = 9 }: { className?: string; count?: number }) {
  const { season } = useSeason()
  if (season !== "easter") return null
  const colors = ["#FFB4C8", "#B8E1FF", "#D6FF3F", "#FFD98A", "#C9B8FF", "#FF9F5A"]
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 -top-[9px] flex h-[10px] items-end justify-around px-3", className)}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="block h-[10px] w-[8px] rounded-[50%_50%_50%_50%/60%_60%_40%_40%] shadow-[0_1px_1px_rgba(11,18,51,0.15)]"
          style={{ background: colors[i % colors.length], transform: `rotate(${(i % 3) * 8 - 8}deg)` }}
        />
      ))}
    </div>
  )
}

/** The season's string (lights, lanterns, hearts, bunting) or eggs along the top edge of the mobile bottom nav. */
export function SeasonalNavTrim() {
  const { season } = useSeason()
  if (season === "christmas" || season === "halloween" || season === "eid" || season === "valentines" || season === "workers" || season === "newyear")
    return <SeasonalLights tone="page" count={11} className="-top-[3px] bottom-auto" />
  if (season === "easter") return <SeasonalEggRow />
  return null
}

/**
 * Mobile only: one decoration hanging into the top-right corner, so the phone
 * view (which has no sidebar logo) looks dressed at a glance. Never takes a
 * tap, sits below the safe area, and swings gently unless reduced motion.
 * z-48: in front of page top bars (the feed tab bar is z-40, sticky headers z-30/40),
 * behind the bottom nav and dialogs (z-50) and the offline banner (z-60).
 */
export function SeasonalCorner() {
  const { season } = useSeason()
  if (!season) return null
  return (
    <div
      aria-hidden="true"
      data-testid="seasonal-corner"
      className="pointer-events-none fixed right-0 top-0 z-[48] pt-[env(safe-area-inset-top,0px)] transition-opacity duration-300 lg:hidden [html[data-feed-bar=small]_&]:opacity-0"
    >
      {season === "christmas" && <ChristmasCorner />}
      {season === "halloween" && <HalloweenCorner />}
      {season === "easter" && <EasterCorner />}
      {season === "eid" && <EidCorner />}
      {season === "valentines" && <ValentinesCorner />}
      {season === "workers" && <WorkersCorner />}
      {season === "newyear" && <NewYearCorner />}
    </div>
  )
}

const SWING = "animate-[up-swing_3.6s_ease-in-out_infinite]"

function ChristmasCorner() {
  return (
    <svg viewBox="0 0 96 80" className="h-[58px] w-[70px] overflow-visible">
      {/* Holly sprig tucked into the corner */}
      <path d="M96 0 L60 0 C66 8 74 12 82 10 C80 18 86 24 96 26 Z" fill="#1F7A4D" />
      <path d="M96 0 C88 6 86 14 90 22" stroke="#145C39" strokeWidth="1.2" fill="none" />
      <circle cx="80" cy="6" r="4" fill="#E2312D" />
      <circle cx="86" cy="12" r="3.4" fill="#E2312D" />
      {/* Bauble hanging on a thread */}
      <g className={SWING} style={{ transformOrigin: "62px 0px", transformBox: "view-box" }}>
        <line x1="62" y1="0" x2="62" y2="40" stroke="var(--up-sep)" strokeWidth="1" />
        <rect x="58.5" y="38" width="7" height="5" rx="1" fill="#D6FF3F" />
        <circle cx="62" cy="54" r="12" fill="#FF6A00" />
        <path d="M51 52 Q62 58 73 52" stroke="#FBFAF7" strokeWidth="1.6" fill="none" opacity="0.85" />
        <circle cx="57" cy="49" r="2.6" fill="#FBFAF7" opacity="0.7" />
      </g>
    </svg>
  )
}

function HalloweenCorner() {
  return (
    <svg viewBox="0 0 96 96" className="h-[64px] w-[64px] overflow-visible">
      {/* Cobweb fanning out of the corner */}
      <g stroke="var(--up-sep)" strokeWidth="1.4" fill="none">
        <path d="M96 0 L40 0 M96 0 L52 30 M96 0 L74 50 M96 0 L96 56" />
        <path d="M82 0 Q84 8 86 10 Q91 11 96 14" />
        <path d="M66 0 Q70 14 76 20 Q86 24 96 28" />
        <path d="M52 0 Q56 20 64 32 Q80 38 96 42" />
      </g>
      {/* Spider bobbing on its thread */}
      <g className="animate-[up-spider-drop_5s_ease-in-out_infinite]">
        <line x1="54" y1="-20" x2="54" y2="44" stroke="var(--up-sep)" strokeWidth="1" />
        <g transform="translate(54 50)">
          <path
            d="M-4 -2 L-11 -8 M-4 1 L-12 0 M-4 3 L-11 9 M4 -2 L11 -8 M4 1 L12 0 M4 3 L11 9"
            stroke="var(--up-solid)"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
          <ellipse cx="0" cy="0" rx="5.5" ry="7" fill="var(--up-solid)" stroke="rgba(251,250,247,0.55)" strokeWidth="1" />
          <circle cx="-2" cy="-3" r="1.3" fill="#FF6A00" />
          <circle cx="2" cy="-3" r="1.3" fill="#FF6A00" />
        </g>
      </g>
    </svg>
  )
}

function EasterCorner() {
  return (
    <svg viewBox="0 0 96 80" className="h-[58px] w-[70px] overflow-visible">
      {/* Bunny peeking down from the top edge */}
      <g transform="translate(72 0)">
        <path d="M-18 0 Q0 30 18 0 Z" fill="#FBFAF7" stroke="rgba(11,18,51,0.18)" strokeWidth="1.2" />
        <circle cx="-5" cy="9" r="1.8" fill="#0B1233" />
        <circle cx="5" cy="9" r="1.8" fill="#0B1233" />
        <ellipse cx="0" cy="14" rx="2" ry="1.4" fill="#FFB4C8" />
        <path d="M-8 13 L-15 12 M-8 15 L-15 16 M8 13 L15 12 M8 15 L15 16" stroke="rgba(11,18,51,0.3)" strokeWidth="0.8" />
      </g>
      {/* Painted egg swinging on a ribbon */}
      <g className={SWING} style={{ transformOrigin: "36px 0px", transformBox: "view-box" }}>
        <line x1="36" y1="0" x2="36" y2="36" stroke="#FFB4C8" strokeWidth="1.4" />
        <ellipse cx="36" cy="50" rx="10" ry="13" fill="#B8E1FF" />
        <path d="M26 50 l4 -4 4 4 4 -4 4 4 4 -4" stroke="#FBFAF7" strokeWidth="1.6" fill="none" />
        <circle cx="36" cy="57" r="2" fill="#D6FF3F" />
      </g>
    </svg>
  )
}

function EidCorner() {
  return (
    <svg viewBox="0 0 96 96" className="h-[64px] w-[64px] overflow-visible">
      {/* Crescent tucked into the corner */}
      <path d="M96 4 A22 22 0 1 0 96 44 A17 17 0 1 1 96 4 Z" fill="#E8B931" opacity="0.95" />
      {/* Lantern swinging on a chain */}
      <g className={SWING} style={{ transformOrigin: "50px 0px", transformBox: "view-box" }}>
        <line x1="50" y1="0" x2="50" y2="34" stroke="#B8860B" strokeWidth="1.2" />
        <path d="M44 36 h12 l-2 -4 h-8 z" fill="#B8860B" />
        <path d="M42 38 h16 l3 10 -3 16 h-16 l-3 -16 z" fill="#0F7B5F" stroke="#B8860B" strokeWidth="1.5" />
        <path d="M45 42 h10 l2 6 -2 12 h-10 l-2 -12 z" fill="#FFE08A" className="animate-[up-twinkle_2.4s_ease-in-out_infinite]" />
        <path d="M46 64 h8 l-1 4 h-6 z" fill="#B8860B" />
      </g>
      <path d="M22 22 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4z" fill="#E8B931" className="animate-[up-twinkle_2s_ease-in-out_infinite]" />
    </svg>
  )
}

function ValentinesCorner() {
  return (
    <svg viewBox="0 0 96 80" className="h-[58px] w-[70px] overflow-visible">
      {[
        { x: 78, len: 22, c: "#E11D48", s: 1 },
        { x: 56, len: 36, c: "#FB7185", s: 0.8 },
        { x: 34, len: 18, c: "#F9A8D4", s: 0.65 },
      ].map((h, i) => (
        <g key={i} className={SWING} style={{ transformOrigin: `${h.x}px 0px`, transformBox: "view-box", animationDelay: `${i * 0.5}s` }}>
          <line x1={h.x} y1="0" x2={h.x} y2={h.len} stroke="var(--up-sep)" strokeWidth="1" />
          <path
            transform={`translate(${h.x} ${h.len + 2}) scale(${h.s})`}
            d="M0 22 C-14 12 -16 4 -11 -1 C-6 -5 -1 -3 0 2 C1 -3 6 -5 11 -1 C16 4 14 12 0 22 Z"
            fill={h.c}
          />
        </g>
      ))}
    </svg>
  )
}

function WorkersCorner() {
  const flags = ["#FF6A00", "#FACC15", "#22C55E", "#2F7DF6", "#FF6A00"]
  return (
    <svg viewBox="0 0 96 64" className="h-[52px] w-[78px] overflow-visible">
      {/* Bunting strung across the corner */}
      <path d="M0 6 Q48 30 96 4" stroke="var(--up-sep)" strokeWidth="1.2" fill="none" />
      {flags.map((c, i) => {
        const x = 8 + i * 19
        const y = 6 + Math.sin((i / (flags.length - 1)) * Math.PI) * 11
        return <path key={i} d={`M${x - 7} ${y} L${x + 7} ${y + 1} L${x} ${y + 15} Z`} fill={c} className={SWING} style={{ transformOrigin: `${x}px ${y}px`, transformBox: "view-box", animationDelay: `${i * 0.3}s` }} />
      })}
    </svg>
  )
}

function NewYearCorner() {
  return (
    <svg viewBox="0 0 96 80" className="h-[58px] w-[70px] overflow-visible">
      {/* Streamers curling from the corner */}
      <path d="M96 2 C80 10 86 22 72 26 C62 29 66 40 58 44" stroke="#F5C04A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M96 12 C88 20 92 30 84 36" stroke="#D7DCE6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* Disco ball swinging on a chain */}
      <g className={SWING} style={{ transformOrigin: "40px 0px", transformBox: "view-box" }}>
        <line x1="40" y1="0" x2="40" y2="34" stroke="var(--up-sep)" strokeWidth="1.2" />
        <circle cx="40" cy="48" r="14" fill="#B8C0CF" stroke="#8A93A5" strokeWidth="1" />
        <path d="M27 44 h26 M26 50 h28 M28 56 h24 M34 35 v26 M40 34 v28 M46 35 v26" stroke="#8A93A5" strokeWidth="0.8" />
        <rect x="35" y="40" width="5" height="5" fill="#FFFFFF" className="animate-[up-twinkle_1.8s_ease-in-out_infinite]" />
        <rect x="44" y="50" width="4" height="4" fill="#F5C04A" className="animate-[up-twinkle_2.3s_ease-in-out_infinite]" />
      </g>
      <path d="M14 24 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4z" fill="#F5C04A" className="animate-[up-twinkle_2s_ease-in-out_infinite]" />
    </svg>
  )
}
