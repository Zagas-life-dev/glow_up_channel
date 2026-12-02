"use client"

import { useSeason } from "./season-context"

/**
 * Seasonal wrapping for playlist covers. In season every cover is dressed:
 * tied up like a present at Christmas, a cobweb corner at Halloween, a painted
 * egg at Easter, a gold crescent and frame at Eid, a ribbon and heart at
 * Valentine's, hazard tape and a hard hat on Workers' Day. Sized in
 * percentages so it reads the same on a 64px row cover and a 176px header.
 * Drop it as the last child of a `relative overflow-hidden` cover.
 */
export function SeasonalCoverTrim() {
  const { season } = useSeason()
  if (!season) return null

  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-[2] h-full w-full">
      {season === "christmas" && (
        <>
          {/* Ribbon round the "box" and a bow on top */}
          <rect x="68" y="0" width="9" height="100" fill="#FFC93C" opacity="0.95" />
          <rect x="0" y="62" width="100" height="9" fill="#FFC93C" opacity="0.95" />
          <path d="M72.5 66 C60 52 48 58 54 66 C58 71 68 69 72.5 66 Z" fill="#E2312D" />
          <path d="M72.5 66 C85 52 97 58 91 66 C87 71 77 69 72.5 66 Z" fill="#C41A22" />
          <circle cx="72.5" cy="66" r="4" fill="#FFD966" />
        </>
      )}
      {season === "halloween" && (
        <g stroke="rgba(251,250,247,0.6)" strokeWidth="0.8" fill="none">
          <path d="M100 0 L60 0 M100 0 L66 22 M100 0 L82 36 M100 0 L100 40" />
          <path d="M88 0 Q89 6 92 8 Q96 9 100 10" />
          <path d="M76 0 Q78 12 84 17 Q92 20 100 22" />
          <line x1="80" y1="18" x2="80" y2="40" />
          <circle cx="80" cy="43" r="3.4" fill="#0B1233" stroke="#FF6A00" />
        </g>
      )}
      {season === "easter" && (
        <>
          <ellipse cx="82" cy="80" rx="11" ry="14" fill="#FFB4C8" />
          <path d="M71 80 l3.5 -3.5 3.5 3.5 3.5 -3.5 3.5 3.5 3.5 -3.5 3.5 3.5" stroke="#FFFFFF" strokeWidth="1.6" fill="none" />
          <ellipse cx="66" cy="86" rx="8" ry="10" fill="#B8E1FF" />
        </>
      )}
      {season === "eid" && (
        <>
          <rect x="3" y="3" width="94" height="94" rx="10" fill="none" stroke="#E8B931" strokeWidth="1.6" strokeDasharray="4 3" />
          <path d="M84 8 A13 13 0 1 0 94 30 A10 10 0 1 1 84 8 Z" fill="#E8B931" />
          <path d="M70 12 l1.4 3 3.2 .4 -2.4 2.2 .6 3.2 -2.8 -1.6 -2.8 1.6 .6 -3.2 -2.4 -2.2 3.2 -.4z" fill="#FFF6D6" />
        </>
      )}
      {season === "valentines" && (
        <>
          <path d="M0 84 L100 54 L100 64 L0 94 Z" fill="#E11D48" opacity="0.9" />
          <path d="M80 78 C66 68 64 60 68 55 C72 50 78 52 80 57 C82 52 88 50 92 55 C96 60 94 68 80 78 Z" fill="#FDA4AF" stroke="#FFFFFF" strokeWidth="1.5" />
        </>
      )}
      {season === "newyear" && (
        <>
          {/* Gold firework burst and a silver streamer */}
          <g stroke="#F5C04A" strokeWidth="2" strokeLinecap="round">
            {Array.from({ length: 10 }, (_, k) => {
              const a = (k / 10) * Math.PI * 2
              return <line key={k} x1={80 + Math.cos(a) * 5} y1={20 + Math.sin(a) * 5} x2={80 + Math.cos(a) * 15} y2={20 + Math.sin(a) * 15} />
            })}
          </g>
          <circle cx="80" cy="20" r="2.5" fill="#FFFFFF" />
          <path d="M0 78 C18 70 26 90 44 82 C60 75 66 92 84 86 C92 83 96 88 100 86" stroke="#D7DCE6" strokeWidth="3" fill="none" />
        </>
      )}
      {season === "workers" && (
        <>
          <g transform="rotate(-18 50 50)">
            <rect x="-20" y="74" width="140" height="10" fill="#FACC15" />
            {Array.from({ length: 14 }, (_, i) => (
              <path key={i} d={`M${-20 + i * 10} 84 l6 -10 h5 l-6 10 z`} fill="#0B1233" />
            ))}
          </g>
          <path d="M70 26 C70 14 76 8 84 8 C92 8 98 14 98 26 Z" fill="#FACC15" stroke="#0B1233" strokeWidth="1.2" />
          <rect x="66" y="25" width="34" height="5" rx="2.5" fill="#FACC15" stroke="#0B1233" strokeWidth="1.2" />
        </>
      )}
    </svg>
  )
}
