"use client"

import { useSeason } from "./season-context"
import { SeasonalEggRow, SeasonalLights } from "./seasonal-decor"
import type { Season } from "@/lib/seasons"

/**
 * Seasonal dressing for the story viewer, kept to the margins so slide text is
 * never covered or recoloured (the viewer keeps the brand palette via
 * data-season-reset):
 *   - a soft glow round the screen edge in the season's colour,
 *   - holiday objects sitting in the two bottom corners, under the action
 *     buttons and either side of the small link below them: presents,
 *     pumpkins, an egg basket, lanterns, hearts and roses, a toolbox.
 * Pair with <StorySeasonString /> in the gap above the slide.
 */

const GLOW: Record<Season, string> = {
  christmas: "255,201,60",
  halloween: "255,106,0",
  easter: "255,180,200",
  eid: "232,185,49",
  valentines: "251,113,133",
  workers: "250,204,21",
  newyear: "245,192,74",
}

export function StorySeasonFrame() {
  const { season } = useSeason()
  if (!season) return null
  const c = GLOW[season]
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-30 sm:rounded-[28px]"
        style={{ boxShadow: `inset 0 0 0 1.5px rgba(${c},0.45), inset 0 0 36px rgba(${c},0.28)` }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[25] flex items-end justify-between pb-[env(safe-area-inset-bottom)]">
        <Corner season={season} side="left" />
        <Corner season={season} side="right" />
      </div>
    </>
  )
}

/** The season's string of lights (eggs at Easter), for the empty strip above the slide content. */
export function StorySeasonString() {
  const { season } = useSeason()
  if (!season) return null
  if (season === "easter") return <SeasonalEggRow className="top-1.5 bottom-auto" count={12} />
  return <SeasonalLights count={12} className="top-0 bottom-auto" />
}

/** One bottom-corner cluster, 44px tall, mirrored for the right side. */
function Corner({ season, side }: { season: Season; side: "left" | "right" }) {
  return (
    <svg viewBox="0 0 110 44" className="h-11 w-[100px]" style={side === "right" ? { transform: "scaleX(-1)" } : undefined}>
      {season === "christmas" && (
        <>
          {/* Three wrapped presents */}
          <rect x="4" y="16" width="34" height="28" rx="3" fill="#E2312D" />
          <rect x="18" y="16" width="6" height="28" fill="#FFC93C" />
          <rect x="4" y="27" width="34" height="5" fill="#FFC93C" />
          <path d="M21 16 C12 6 4 12 11 15 Z M21 16 C30 6 38 12 31 15 Z" fill="#FFC93C" />
          <rect x="40" y="24" width="28" height="20" rx="3" fill="#1F7A4D" />
          <rect x="51" y="24" width="5" height="20" fill="#FBFAF7" />
          <path d="M53.5 24 C47 17 41 21 46 23 Z M53.5 24 C60 17 66 21 61 23 Z" fill="#FBFAF7" />
          <rect x="70" y="30" width="22" height="14" rx="2" fill="#2F7DF6" />
          <rect x="79" y="30" width="4" height="14" fill="#FFC93C" />
        </>
      )}
      {season === "halloween" && (
        <>
          {[{ x: 22, r: 18 }, { x: 56, r: 13 }, { x: 84, r: 9 }].map((p, i) => (
            <g key={i}>
              <ellipse cx={p.x} cy={44 - p.r} rx={p.r * 1.2} ry={p.r} fill="#FF6A00" />
              <ellipse cx={p.x} cy={44 - p.r} rx={p.r * 0.5} ry={p.r} fill="#FF8A3D" />
              <rect x={p.x - 2} y={44 - p.r * 2 - 5} width="4" height="7" rx="1.5" fill="#3F8F2A" />
              {i === 0 && <path d={`M${p.x - 9} ${44 - p.r - 3} l4 -5 4 5 z M${p.x + 1} ${44 - p.r - 3} l4 -5 4 5 z M${p.x - 9} ${44 - p.r + 5} q9 7 18 0 l-4 2 -3 -2 -3 2 -3 -2 z`} fill="#FFD27A" />}
            </g>
          ))}
        </>
      )}
      {season === "easter" && (
        <>
          {/* Basket of eggs and a loose egg */}
          <path d="M8 24 Q30 0 52 24" stroke="#B7791F" strokeWidth="3" fill="none" />
          <ellipse cx="20" cy="22" rx="7" ry="9" fill="#FFB4C8" />
          <ellipse cx="32" cy="19" rx="7" ry="9" fill="#B8E1FF" />
          <ellipse cx="43" cy="23" rx="6.5" ry="8.5" fill="#FFE08A" />
          <path d="M6 26 h50 l-6 18 h-38 z" fill="#D69E2E" />
          <path d="M8 32 h46 M10 38 h42" stroke="#B7791F" strokeWidth="2" />
          <ellipse cx="72" cy="35" rx="7" ry="9" fill="#8EE3C8" />
          <path d="M65 35 l3.5 -3 3.5 3 3.5 -3 3.5 3" stroke="#FFFFFF" strokeWidth="1.5" fill="none" />
          <path d="M88 44 q2 -10 0 -16 M94 44 q-1 -8 2 -12 M100 44 q1 -6 -1 -9" stroke="#3F8F2A" strokeWidth="2" fill="none" />
        </>
      )}
      {season === "eid" && (
        <>
          {/* Two lanterns standing, one glowing, and a crescent */}
          {[{ x: 18, h: 36 }, { x: 50, h: 26 }].map((l, i) => (
            <g key={i}>
              <path d={`M${l.x - 6} ${44 - l.h} h12 l-2 -4 h-8 z`} fill="#B8860B" />
              <path d={`M${l.x - 10} ${44 - l.h + 1} h20 l3 ${l.h * 0.35} -3 ${l.h * 0.6} h-20 l-3 ${-l.h * 0.6} z`} fill="#0F7B5F" stroke="#E8B931" strokeWidth="1.6" />
              <path d={`M${l.x - 5} ${44 - l.h + 5} h10 l2 ${l.h * 0.3} -2 ${l.h * 0.45} h-10 l-2 ${-l.h * 0.45} z`} fill="#FFE08A" className="animate-[up-twinkle_2.6s_ease-in-out_infinite]" style={{ animationDelay: `${i * 0.8}s` }} />
            </g>
          ))}
          <path d="M84 14 A13 13 0 1 0 96 36 A10 10 0 1 1 84 14 Z" fill="#E8B931" />
        </>
      )}
      {season === "valentines" && (
        <>
          {/* Hearts and a rose */}
          <path d="M22 44 C2 32 2 20 9 15 C15 11 20 14 22 19 C24 14 29 11 35 15 C42 20 42 32 22 44 Z" fill="#E11D48" />
          <path d="M52 44 C40 37 40 30 44 27 C47 25 50 26 52 29 C54 26 57 25 60 27 C64 30 64 37 52 44 Z" fill="#FB7185" />
          <path d="M80 44 V24" stroke="#3F8F2A" strokeWidth="2.5" />
          <path d="M80 34 q-8 -2 -10 -8 q8 0 10 6" fill="#3F8F2A" />
          <circle cx="80" cy="20" r="7" fill="#BE123C" />
          <path d="M76 19 q4 -5 8 0 q-4 4 -8 0" fill="#F43F5E" />
        </>
      )}
      {season === "newyear" && (
        <>
          {/* Gold and silver balloons, a party popper with confetti */}
          <path d="M18 44 q-2 -6 2 -12" stroke="#D7DCE6" strokeWidth="1.2" fill="none" />
          <ellipse cx="20" cy="18" rx="10" ry="13" fill="#F5C04A" />
          <path d="M18 31 l2 3 2 -3 z" fill="#F5C04A" />
          <path d="M36 44 q2 -8 -1 -14" stroke="#D7DCE6" strokeWidth="1.2" fill="none" />
          <ellipse cx="36" cy="22" rx="9" ry="11.5" fill="#D7DCE6" />
          <circle cx="16" cy="13" r="2.5" fill="#FFFFFF" opacity="0.6" />
          <path d="M60 44 L76 26 L82 32 Z" fill="#E2312D" stroke="#F5C04A" strokeWidth="1.5" />
          <rect x="84" y="16" width="4" height="2" fill="#F5C04A" transform="rotate(30 86 17)" />
          <rect x="92" y="24" width="4" height="2" fill="#D7DCE6" transform="rotate(-20 94 25)" />
          <rect x="86" y="8" width="3" height="2" fill="#FFFFFF" />
          <circle cx="96" cy="14" r="1.5" fill="#F5C04A" />
        </>
      )}
      {season === "workers" && (
        <>
          {/* Toolbox, a hard hat on top, and a spanner */}
          <rect x="6" y="22" width="44" height="22" rx="3" fill="#E2312D" />
          <rect x="6" y="28" width="44" height="3" fill="#B81F1C" />
          <path d="M20 22 v-5 h16 v5" stroke="#4B5563" strokeWidth="3" fill="none" />
          <path d="M58 44 C58 30 64 24 74 24 C84 24 90 30 90 44 Z" fill="#FACC15" stroke="#0B1233" strokeWidth="1.5" />
          <rect x="54" y="40" width="40" height="5" rx="2.5" fill="#FACC15" stroke="#0B1233" strokeWidth="1.5" />
          <g transform="translate(100 34) rotate(-40)">
            <rect x="-2" y="-2" width="4" height="16" rx="2" fill="#9CA3AF" />
            <path d="M-6 -6 a6 6 0 1 1 12 0 l-3 3 h-6 z" fill="#9CA3AF" />
          </g>
        </>
      )}
    </svg>
  )
}
