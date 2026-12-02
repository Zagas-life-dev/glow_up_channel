"use client"

import type { Season } from "@/lib/seasons"
import { cn } from "@/lib/utils"
import { useSeason } from "./season-context"
import { UpMascot } from "./up-mascot"

/**
 * The holiday fly-by: the UP mascot, dressed for the day, crosses the top of a
 * popup on something festive, then again every ~14 seconds. Each pass is
 * staged: it glides in and brakes to a stop at the centre (the rider pitches
 * forward), holds, crouches (anticipation), then launches off to the right
 * with a stretch while the rider lags behind, tilting back as it leaves
 * (follow-through). See globals.css.
 *
 *   christmas   Santa's sleigh pulled by two reindeer
 *   easter      hopping along with its egg basket, eggs bouncing behind
 *   halloween   riding a broomstick, a bat alongside
 *   eid         a flying carpet with a lantern, stars trailing
 *   valentines  cupid wings, hearts trailing
 *   workers     marching with a parade flag, confetti behind
 *   newyear     riding a firework rocket, sparks and glitter behind
 *
 * It plays for everyone. On devices set to reduce motion it crosses once and
 * then stays away (globals.css), instead of disappearing. Drop it into a
 * `relative overflow-hidden` container; it never takes a tap. `season` forces
 * one (the advent calendar is always Christmas).
 */
export function HolidayFlyby({ season: forced, className }: { season?: Season; className?: string }) {
  const { season: current } = useSeason()
  const season = forced ?? current
  if (!season) return null

  return (
    <div aria-hidden className={cn("up-cam-sway pointer-events-none absolute inset-x-0 top-4 z-[6] h-28 overflow-hidden", className)}>
      <div className="up-flyby absolute top-0 h-28 w-[190px]">
        <Trail season={season} />
        <Rider season={season} />
      </div>
    </div>
  )
}

function Rider({ season }: { season: Season }) {
  switch (season) {
    case "christmas":
      return (
        <div className="relative h-full w-full">
          <svg viewBox="0 0 190 112" className="absolute inset-0 h-full w-full">
            <g fill="#FFC93C">
              <circle cx="6" cy="76" r="2" opacity="0.5" />
              <circle cx="16" cy="70" r="2.4" opacity="0.7" />
              <path d="M26 80 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4z" />
            </g>
            {/* Reins move with the deer: sleigh to the lead's partner pulls taut as it
                lifts and goes slack as it lands; the rein between the two rides with
                the first deer and tilts as the second jumps a beat later. */}
            <g className="up-rein-a" style={{ transformOrigin: "88px 70px" }}>
              <path d="M88 70 Q112 74 136 60" stroke="#FFC93C" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            </g>
            <g className="up-gallop">
              <g className="up-rein-b" style={{ transformOrigin: "136px 60px" }}>
                <path d="M136 60 Q156 66 176 60" stroke="#FFC93C" strokeWidth="1.5" fill="none" strokeLinecap="round" />
              </g>
            </g>
            {[124, 164].map((x, i) => (
              <g key={x} className="up-gallop" style={{ animationDelay: `${i * 0.12}s` }}>
                <ellipse cx={x} cy="66" rx="15" ry="6.5" fill="#8B5A2B" />
                <path d={`M${x + 11} 64 l6 -11 l5 2 l-4 10 z`} fill="#8B5A2B" />
                <circle cx={x + 20} cy="52" r="4.5" fill="#8B5A2B" />
                <path d={`M${x + 19} 48 l-2 -8 M${x + 19} 45 l-4 -3 M${x + 22} 48 l3 -8 M${x + 23} 45 l4 -2`} stroke="#5B3A1A" strokeWidth="1.5" strokeLinecap="round" />
                <path d={`M${x - 10} 71 l-5 7 M${x - 4} 72 l-2 8 M${x + 6} 72 l4 7 M${x + 11} 71 l6 6`} stroke="#8B5A2B" strokeWidth="2.4" strokeLinecap="round" />
                {i === 1 && <circle cx={x + 24} cy="53" r="2.2" fill="#E2312D" />}
              </g>
            ))}
          </svg>
          {/* Mascot in its Santa hat, sitting in the sleigh */}
          <div className="up-rider absolute left-[34px] top-[18px]">
            <UpMascot season="christmas" animated={false} className="h-[58px]" />
          </div>
          <svg viewBox="0 0 190 112" className="absolute inset-0 h-full w-full">
            <path d="M30 66 h52 c8 0 10 8 8 16 l-2 4 h-52 c-8 0 -10 -14 -6 -20 z" fill="#E2312D" />
            <path d="M32 72 h50" stroke="#FFC93C" strokeWidth="2" />
            <path d="M26 90 h66 c5 0 7 -4 7 -8" stroke="#FFC93C" strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
        </div>
      )
    case "easter":
      return (
        <div className="relative h-full w-full">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="up-hop absolute top-[70px] block h-4 w-3 rounded-[50%_50%_50%_50%/60%_60%_40%_40%]"
              style={{ left: 8 + i * 22, background: ["#FFB4C8", "#B8E1FF", "#FFE08A"][i], animationDelay: `${0.15 * (i + 1)}s` }}
            />
          ))}
          <div className="up-hop absolute left-[78px] top-[10px]">
            <UpMascot season="easter" animated={false} className="h-[84px]" />
          </div>
        </div>
      )
    case "halloween":
      return (
        <div className="relative h-full w-full -rotate-6">
          <svg viewBox="0 0 190 112" className="absolute inset-0 h-full w-full">
            {/* Broomstick */}
            <path d="M40 86 L176 72" stroke="#8B5A2B" strokeWidth="5" strokeLinecap="round" />
            <path d="M40 86 L8 74 L4 96 L10 104 Z" fill="#C8A26A" />
            <path d="M10 80 l28 6 M8 90 l30 -2 M12 100 l26 -12" stroke="#A07A3E" strokeWidth="1.5" />
            {/* A bat flying alongside */}
            <path className="up-flap" d="M160 26 C154 16 144 20 134 18 C140 24 138 30 144 32 C150 28 154 30 160 36 C166 30 170 28 176 32 C182 30 180 24 186 18 C176 20 166 16 160 26 Z" fill="#1C1033" />
          </svg>
          <div className="up-rider absolute left-[66px] top-[6px]">
            <UpMascot season="halloween" animated={false} className="h-[78px]" />
          </div>
        </div>
      )
    case "eid":
      return (
        <div className="relative h-full w-full">
          <svg viewBox="0 0 190 112" className="absolute inset-0 h-full w-full">
            {[10, 26, 40].map((x, i) => (
              <path key={x} d={`M${x} ${70 - i * 6} l1.6 3.4 3.6 .5 -2.6 2.5 .6 3.6 -3.2 -1.7 -3.2 1.7 .6 -3.6 -2.6 -2.5 3.6 -.5z`} fill="#E8B931" opacity={0.5 + i * 0.2} />
            ))}
          </svg>
          <div className="up-rider absolute left-[78px] top-[4px]">
            <UpMascot season="eid" animated={false} className="h-[76px]" />
          </div>
          {/* Flying carpet, rippling */}
          <svg viewBox="0 0 190 112" className="up-ripple absolute inset-0 h-full w-full">
            <path d="M54 82 Q86 74 118 82 T182 82 L176 96 Q146 88 114 96 T50 96 Z" fill="#0F7B5F" stroke="#E8B931" strokeWidth="2.5" />
            <path d="M62 88 Q90 82 118 88 T172 88" stroke="#E8B931" strokeWidth="1.5" fill="none" strokeDasharray="4 3" />
            <path d="M50 96 l-2 6 M56 96 l-1 6 M176 96 l2 6 M170 95 l1 6" stroke="#E8B931" strokeWidth="1.5" />
          </svg>
        </div>
      )
    case "valentines":
      return (
        <div className="relative h-full w-full">
          <svg viewBox="0 0 190 112" className="absolute inset-0 h-full w-full">
            {[12, 32, 50].map((x, i) => (
              <path key={x} transform={`translate(${x} ${66 - i * 8}) scale(${0.5 + i * 0.15})`} d="M0 14 C-12 6 -12 -2 -7 -5 C-3 -7 -1 -5 0 -2 C1 -5 3 -7 7 -5 C12 -2 12 6 0 14 Z" fill={["#FDA4AF", "#FB7185", "#E11D48"][i]} />
            ))}
            {/* Cupid wings: each beats from its own shoulder, down-stroke fast, up-stroke slower */}
            <g className="up-wing-l" style={{ transformOrigin: "112px 50px" }}>
              <path d="M112 48 C92 26 76 30 74 40 C86 40 92 46 96 54 C102 50 108 50 112 52 Z" fill="#FFFFFF" stroke="#FDA4AF" strokeWidth="2" />
              <path d="M104 46 C96 40 88 40 82 42" stroke="#FDA4AF" strokeWidth="1.4" fill="none" />
            </g>
            <g className="up-wing-r" style={{ transformOrigin: "128px 48px" }}>
              <path d="M128 46 C150 22 168 28 168 38 C156 38 148 44 144 52 C138 48 132 48 128 50 Z" fill="#FFFFFF" stroke="#FDA4AF" strokeWidth="2" />
              <path d="M136 44 C146 38 154 38 160 40" stroke="#FDA4AF" strokeWidth="1.4" fill="none" />
            </g>
          </svg>
          <div className="up-rider absolute left-[84px] top-[8px]">
            <UpMascot season="valentines" animated={false} className="h-[82px]" />
          </div>
        </div>
      )
    case "newyear":
      return (
        <div className="relative h-full w-full">
          <svg viewBox="0 0 190 112" className="absolute inset-0 h-full w-full">
            {/* Firework rocket: striped body, nose cone, fins, flame */}
            <path className="up-flame" d="M40 84 L14 76 L22 84 L10 92 L40 88 Z" fill="#FFB020" style={{ transformOrigin: "40px 86px" }} />
            <path d="M28 80 L14 84 L28 90 Z" fill="#FFF3C4" />
            <rect x="40" y="76" width="96" height="20" rx="6" fill="#0A0F2C" stroke="#F5C04A" strokeWidth="2" />
            <path d="M58 76 v20 M78 76 v20 M98 76 v20 M118 76 v20" stroke="#F5C04A" strokeWidth="3" />
            <path d="M136 76 L166 86 L136 96 Z" fill="#E2312D" stroke="#F5C04A" strokeWidth="2" strokeLinejoin="round" />
            <path d="M44 76 L34 64 L56 76 Z M44 96 L34 108 L56 96 Z" fill="#E2312D" />
          </svg>
          <div className="up-rider absolute left-[70px] top-[2px]">
            <UpMascot season="newyear" animated={false} className="h-[80px]" />
          </div>
        </div>
      )
    case "workers":
      return (
        <div className="relative h-full w-full">
          <svg viewBox="0 0 190 112" className="absolute inset-0 h-full w-full">
            {Array.from({ length: 8 }, (_, i) => (
              <rect key={i} x={6 + i * 9} y={56 + ((i * 13) % 34)} width="6" height="3" rx="1" transform={`rotate(${i * 40} ${9 + i * 9} ${58 + ((i * 13) % 34)})`} fill={["#FF6A00", "#FACC15", "#22C55E", "#2F7DF6"][i % 4]} />
            ))}
            {/* Parade flag on a pole */}
            <line x1="164" y1="14" x2="164" y2="100" stroke="#4B5563" strokeWidth="3" strokeLinecap="round" />
            <path className="up-flag" d="M164 16 Q176 12 186 18 L186 40 Q176 34 164 38 Z" fill="#FF6A00" style={{ transformOrigin: "164px 27px" }} />
            <path d="M168 24 h12 M168 30 h9" stroke="#FFFFFF" strokeWidth="2" />
          </svg>
          <div className="up-march absolute left-[88px] top-[10px]">
            <UpMascot season="workers" animated={false} className="h-[82px]" />
          </div>
        </div>
      )
  }
}

/**
 * What the rider kicks up behind it: wind streaks, snow dust, smoke, sparkle
 * dust, glitter, ground puffs. Drawn behind the rider on its trailing (left)
 * side, each particle on its own short loop with a staggered delay, so the
 * trail reads as continuous while the rider is on screen.
 */
type Puff = { x: number; y: number; size: number; delay: number; dx: number; dy: number; color: string; blur?: boolean }

const seq = (n: number, f: (i: number) => Puff) => Array.from({ length: n }, (_, i) => f(i))

function Trail({ season }: { season: Season }) {
  switch (season) {
    case "christmas":
      return (
        <>
          <Wind color="rgba(255,255,255,0.75)" ys={[46, 58, 70, 84]} />
          <Dust
            puffs={seq(12, (i) => ({
              x: 16 + (i % 4) * 10,
              y: 74 + ((i * 7) % 18),
              size: 3 + (i % 3) * 2,
              delay: i * 0.09,
              dx: -(26 + (i % 5) * 8),
              dy: ((i % 3) - 1) * 8 - 4,
              color: i % 4 === 0 ? "#DCE8FF" : "#FFFFFF",
            }))}
          />
          <Sparkles color="#FFC93C" ys={[60, 78, 92]} />
        </>
      )
    case "easter":
      return (
        <>
          <Dust
            puffs={seq(7, (i) => ({
              x: 60 + (i % 3) * 8,
              y: 96,
              size: 6 + (i % 3) * 3,
              delay: i * 0.13,
              dx: -(14 + i * 4),
              dy: -(4 + (i % 3) * 4),
              color: i % 2 ? "rgba(214,201,160,0.8)" : "rgba(190,220,170,0.8)",
              blur: true,
            }))}
          />
          <Sparkles color="#FFB4C8" ys={[40, 58]} shape="petal" />
        </>
      )
    case "halloween":
      return (
        <>
          <Wind color="rgba(196,161,255,0.55)" ys={[56, 72, 90]} />
          <Dust
            puffs={seq(9, (i) => ({
              x: 6 + (i % 3) * 8,
              y: 84 + ((i * 5) % 14),
              size: 8 + (i % 3) * 4,
              delay: i * 0.14,
              dx: -(20 + i * 5),
              dy: -(6 + (i % 4) * 5),
              color: i % 3 === 0 ? "rgba(155,92,255,0.55)" : "rgba(120,110,140,0.5)",
              blur: true,
            }))}
          />
          <Sparkles color="#7BE03A" ys={[70, 96]} />
        </>
      )
    case "eid":
      return (
        <>
          <Wind color="rgba(232,185,49,0.45)" ys={[62, 80]} />
          <Dust
            puffs={seq(12, (i) => ({
              x: 40 + (i % 4) * 8,
              y: 84 + ((i * 7) % 14),
              size: 2 + (i % 3),
              delay: i * 0.08,
              dx: -(30 + (i % 5) * 9),
              dy: ((i % 3) - 1) * 6,
              color: i % 3 === 0 ? "#FFF6D6" : "#E8B931",
            }))}
          />
          <Sparkles color="#FFE08A" ys={[48, 70, 94]} />
        </>
      )
    case "valentines":
      return (
        <>
          <Wind color="rgba(253,164,175,0.5)" ys={[50, 66]} />
          <Dust
            puffs={seq(12, (i) => ({
              x: 50 + (i % 4) * 8,
              y: 52 + ((i * 9) % 30),
              size: 2 + (i % 3),
              delay: i * 0.08,
              dx: -(28 + (i % 5) * 8),
              dy: ((i % 3) - 1) * 8,
              color: ["#FFFFFF", "#FDA4AF", "#FB7185"][i % 3],
            }))}
          />
          <Sparkles color="#FDA4AF" ys={[44, 62, 80]} shape="heart" />
        </>
      )
    case "newyear":
      return (
        <>
          <Wind color="rgba(245,192,74,0.6)" ys={[72, 86, 100]} />
          <Dust
            puffs={seq(14, (i) => ({
              x: 6 + (i % 4) * 6,
              y: 80 + ((i * 7) % 16),
              size: 2 + (i % 3),
              delay: i * 0.07,
              dx: -(30 + (i % 5) * 10),
              dy: ((i % 3) - 1) * 10,
              color: ["#F5C04A", "#FFF3C4", "#D7DCE6", "#FFFFFF"][i % 4],
            }))}
          />
          <Sparkles color="#F5C04A" ys={[56, 74, 98]} />
        </>
      )
    case "workers":
      return (
        <Dust
          puffs={seq(8, (i) => ({
            x: 82 + (i % 3) * 8,
            y: 98,
            size: 6 + (i % 3) * 3,
            delay: i * 0.12,
            dx: -(16 + i * 4),
            dy: -(3 + (i % 3) * 4),
            color: "rgba(180,170,150,0.7)",
            blur: true,
          }))}
        />
      )
  }
}

/** Thin streaks that stretch out behind the rider and fade: the air rushing past. */
function Wind({ color, ys }: { color: string; ys: number[] }) {
  return (
    <>
      {ys.map((y, i) => (
        <span
          key={y}
          className="up-wind absolute left-0 block h-[2px] w-9 rounded-full"
          style={{ top: y, background: `linear-gradient(90deg, transparent, ${color})`, animationDelay: `${i * 0.21}s` }}
        />
      ))}
    </>
  )
}

/** Particles thrown back from the rider that drift, grow and fade (snow, smoke, dust, glitter). */
function Dust({ puffs }: { puffs: Puff[] }) {
  return (
    <>
      {puffs.map((p, i) => (
        <span
          key={i}
          className={cn("up-dust absolute block rounded-full", p.blur && "blur-[2px]")}
          style={
            {
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              background: p.color,
              animationDelay: `${p.delay}s`,
              "--dx": `${p.dx}px`,
              "--dy": `${p.dy}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </>
  )
}

/** A few twinkling sparkles (or petals, or hearts) left hanging in the air behind. */
function Sparkles({ color, ys, shape = "star" }: { color: string; ys: number[]; shape?: "star" | "petal" | "heart" }) {
  const d =
    shape === "heart"
      ? "M5 9 C1 6 0 3.6 1.3 1.9 C2.6 .3 4.5 1 5 2.6 C5.5 1 7.4 .3 8.7 1.9 C10 3.6 9 6 5 9 Z"
      : shape === "petal"
        ? "M5 0 C8 2 8 7 5 10 C2 7 2 2 5 0 Z"
        : "M5 0 l1.2 3.8 3.8 1.2 -3.8 1.2 -1.2 3.8 -1.2 -3.8 -3.8 -1.2 3.8 -1.2z"
  return (
    <>
      {ys.map((y, i) => (
        <svg
          key={y}
          viewBox="0 0 10 10"
          className="up-sparkle absolute h-3 w-3"
          style={{ left: 4 + i * 12, top: y, animationDelay: `${i * 0.3}s` } as React.CSSProperties}
        >
          <path d={d} fill={color} />
        </svg>
      ))}
    </>
  )
}

