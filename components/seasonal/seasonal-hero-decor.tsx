"use client"

import { useSeason } from "./season-context"
import { SeasonalEggRow, SeasonalLights } from "./seasonal-decor"

/**
 * Seasonal dressing for the navy "place" heroes on listing detail pages, so
 * opening a listing in season feels like an event: Christmas gets snow and a
 * hanging bauble, Halloween a cobweb and bats, Easter confetti and eggs, Eid a
 * lantern and stars, Valentine's floating hearts, Workers' Day bunting and
 * confetti, and each a string along the bottom edge. Sits behind the hero's content
 * (z-[1]) and never takes a tap. The hero itself shifts colour through the
 * --up-lead token (globals.css, html[data-season]).
 */
export function SeasonalHeroDecor() {
  const { season } = useSeason()
  if (!season) return null

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
      {season === "christmas" && <ChristmasHero />}
      {season === "halloween" && <HalloweenHero />}
      {season === "easter" && <EasterHero />}
      {season === "eid" && <EidHero />}
      {season === "valentines" && <ValentinesHero />}
      {season === "workers" && <WorkersHero />}
      {season === "newyear" && <NewYearHero />}
      {season === "easter" ? <SeasonalEggRow className="bottom-1.5 top-auto" count={14} /> : <SeasonalLights count={14} className="bottom-0" />}
    </div>
  )
}

/** Deterministic scatter so server and client render the same dots. */
const DOTS = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 37) % 100,
  top: (i * 53) % 100,
  size: 2 + ((i * 7) % 4),
  delay: (i % 7) * 0.6,
}))

function ChristmasHero() {
  return (
    <>
      {DOTS.map((d, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white/70 animate-[up-twinkle_3.2s_ease-in-out_infinite]"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size, animationDelay: `${d.delay}s` }}
        />
      ))}
      {/* Bauble hanging from the top edge, left of the card-stack tiles */}
      <svg viewBox="0 0 40 90" className="absolute right-[44%] top-0 h-20 w-9 animate-[up-swing_3.6s_ease-in-out_infinite] lg:right-[38%] lg:h-24" style={{ transformOrigin: "50% 0" }}>
        <line x1="20" y1="0" x2="20" y2="52" stroke="#FFC93C" strokeWidth="1.2" />
        <rect x="15" y="50" width="10" height="7" rx="1.5" fill="#FFC93C" />
        <circle cx="20" cy="72" r="15" fill="#E2312D" />
        <path d="M6 70 Q20 78 34 70" stroke="#FFFFFF" strokeWidth="2" fill="none" opacity="0.8" />
        <circle cx="14" cy="66" r="3.5" fill="#FFFFFF" opacity="0.6" />
      </svg>
    </>
  )
}

function HalloweenHero() {
  return (
    <>
      <svg viewBox="0 0 120 120" className="absolute left-0 top-0 h-28 w-28 opacity-60" fill="none" stroke="rgba(251,250,247,0.55)" strokeWidth="1.2">
        <path d="M0 0 L120 0 M0 0 L100 60 M0 0 L60 100 M0 0 L0 120" />
        <path d="M30 0 Q28 14 22 20 Q12 26 0 28" />
        <path d="M60 0 Q56 26 44 40 Q24 54 0 58" />
        <path d="M90 0 Q84 40 64 62 Q34 82 0 88" />
      </svg>
      {[
        { left: "58%", top: "18%", s: 1 },
        { left: "70%", top: "48%", s: 0.7 },
        { left: "40%", top: "70%", s: 0.55 },
      ].map((b, i) => (
        <svg
          key={i}
          viewBox="0 0 64 32"
          className="absolute h-6 w-12 animate-[up-twinkle_2.6s_ease-in-out_infinite]"
          style={{ left: b.left, top: b.top, transform: `scale(${b.s})`, animationDelay: `${i * 0.7}s` }}
        >
          <path d="M32 14 C26 2 14 6 2 4 C10 10 8 18 14 20 C20 16 26 18 32 24 C38 18 44 16 50 20 C56 18 54 10 62 4 C50 6 38 2 32 14 Z" fill="#FF8A3D" />
        </svg>
      ))}
    </>
  )
}

function EasterHero() {
  const colors = ["#FFB4C8", "#B8E1FF", "#FFE08A", "#8EE3C8", "#C9B8FF"]
  return (
    <>
      {DOTS.map((d, i) => (
        <span
          key={i}
          className="absolute rounded-sm"
          style={{
            left: `${d.left}%`,
            top: `${d.top}%`,
            width: d.size + 2,
            height: d.size,
            background: colors[i % colors.length],
            opacity: 0.7,
            transform: `rotate(${i * 29}deg)`,
          }}
        />
      ))}
    </>
  )
}

function EidHero() {
  return (
    <>
      {DOTS.slice(0, 22).map((d, i) => (
        <svg
          key={i}
          viewBox="0 0 10 10"
          className="absolute animate-[up-twinkle_3s_ease-in-out_infinite]"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size * 2.4, height: d.size * 2.4, animationDelay: `${d.delay}s` }}
        >
          <path d="M5 0 l1.2 3.6 3.8 0 -3 2.3 1.1 3.7 -3.1 -2.2 -3.1 2.2 1.1 -3.7 -3 -2.3 3.8 0z" fill="#E8B931" />
        </svg>
      ))}
      <svg viewBox="0 0 48 100" className="absolute right-[44%] top-0 h-24 w-11 animate-[up-swing_3.6s_ease-in-out_infinite] lg:right-[38%]" style={{ transformOrigin: "50% 0" }}>
        <line x1="24" y1="0" x2="24" y2="40" stroke="#E8B931" strokeWidth="1.4" />
        <path d="M17 42 h14 l-2 -4 h-10 z" fill="#E8B931" />
        <path d="M14 44 h20 l4 14 -4 20 h-20 l-4 -20 z" fill="#0F7B5F" stroke="#E8B931" strokeWidth="2" />
        <path d="M18 49 h12 l2 9 -2 15 h-12 l-2 -15 z" fill="#FFE08A" />
        <path d="M18 78 h12 l-2 5 h-8 z" fill="#E8B931" />
      </svg>
      <svg viewBox="0 0 40 40" className="absolute left-5 top-14 h-10 w-10 opacity-80 lg:left-auto lg:right-[60%] lg:top-6">
        <path d="M24 4 A16 16 0 1 0 36 30 A12 12 0 1 1 24 4Z" fill="#E8B931" />
      </svg>
    </>
  )
}

function ValentinesHero() {
  return (
    <>
      {DOTS.slice(0, 18).map((d, i) => (
        <svg
          key={i}
          viewBox="0 0 12 11"
          className="absolute animate-[up-twinkle_3s_ease-in-out_infinite]"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size * 3, height: d.size * 3, animationDelay: `${d.delay}s`, opacity: 0.85 }}
        >
          <path d="M6 10.5 C1 7 0 4.5 1.5 2.2 C3 0.2 5.5 1 6 3 C6.5 1 9 0.2 10.5 2.2 C12 4.5 11 7 6 10.5 Z" fill={i % 3 === 0 ? "#FDA4AF" : i % 3 === 1 ? "#E11D48" : "#FFFFFF"} />
        </svg>
      ))}
    </>
  )
}

function WorkersHero() {
  const flags = ["#FF6A00", "#FACC15", "#22C55E", "#2F7DF6"]
  return (
    <>
      <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-10 w-full">
        <path d="M0 4 Q200 34 400 4" stroke="rgba(251,250,247,0.5)" strokeWidth="1.2" fill="none" />
        {Array.from({ length: 16 }, (_, i) => {
          const x = 12 + i * 25
          const t = x / 400
          const y = 4 + 4 * 30 * t * (1 - t)
          return <path key={i} d={`M${x - 8} ${y} L${x + 8} ${y + 1} L${x} ${y + 16} Z`} fill={flags[i % 4]} />
        })}
      </svg>
      {DOTS.slice(0, 24).map((d, i) => (
        <span
          key={i}
          className="absolute rounded-[2px]"
          style={{ left: `${d.left}%`, top: `${20 + (d.top % 70)}%`, width: d.size + 3, height: d.size, background: flags[i % 4], transform: `rotate(${i * 31}deg)`, opacity: 0.8 }}
        />
      ))}
    </>
  )
}

/** Fireworks bursting behind the title, with gold glitter. */
function NewYearHero() {
  const bursts = [
    { x: "62%", y: "12%", s: 70, c: "#F5C04A", d: 0 },
    { x: "80%", y: "48%", s: 46, c: "#D7DCE6", d: 0.9 },
    { x: "12%", y: "8%", s: 40, c: "#FFFFFF", d: 1.6 },
  ]
  return (
    <>
      {DOTS.slice(0, 20).map((d, i) => (
        <span
          key={i}
          className="absolute rounded-full animate-[up-twinkle_3s_ease-in-out_infinite]"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size, background: i % 2 ? "#F5C04A" : "#D7DCE6", animationDelay: `${d.delay}s` }}
        />
      ))}
      {bursts.map((b, i) => (
        <svg key={i} viewBox="0 0 100 100" className="up-firework absolute" style={{ left: b.x, top: b.y, width: b.s, height: b.s, animationDelay: `${b.d}s` }}>
          <g stroke={b.c} strokeWidth="3" strokeLinecap="round">
            {Array.from({ length: 12 }, (_, k) => {
              const a = (k / 12) * Math.PI * 2
              return <line key={k} x1={50 + Math.cos(a) * 16} y1={50 + Math.sin(a) * 16} x2={50 + Math.cos(a) * 44} y2={50 + Math.sin(a) * 44} />
            })}
          </g>
          <circle cx="50" cy="50" r="5" fill="#FFFFFF" />
        </svg>
      ))}
    </>
  )
}
