import type { Season } from "@/lib/seasons"
import { cn } from "@/lib/utils"

/**
 * The UP mascot, dressed for the holiday, animated.
 *
 * The character is the official drawing (mascot-official/up-mascot-front.svg:
 * the #FF6A00 gumdrop body with its #C24600 side shade, mismatched googly eyes
 * with 7px navy rings, #FF4D6D blush, the navy smile and #FF6B8B tongue, the
 * noodle arms), redrawn inline so its parts can move. Only the outfit changes:
 *
 *   christmas   Santa hat and striped scarf
 *   halloween   witch hat and a pumpkin bucket
 *   easter      bunny ears and a basket of eggs
 *   eid         gold sash and a glowing lantern
 *   valentines  heart headband and a big heart
 *   workers     hard hat, hi-vis vest and a spanner
 *   newyear     party hat, gold bow tie and a party popper
 *
 * Motion follows anticipation → action → follow-through → settle: it dips
 * before each bounce, its hat/ears/antennae and resting arm trail the body,
 * the wave winds up and overshoots, it blinks irregularly, glances in quick
 * saccades and smiles for a beat. Reduced motion freezes it (globals.css). `season` null draws it plain. Size with a height.
 */
export function UpMascot({
  season,
  className,
  animated = true,
}: {
  season: Season | null
  className?: string
  animated?: boolean
}) {
  const a = (cls: string) => (animated ? cls : "")
  const id = `upm-${season ?? "plain"}`
  return (
    <svg viewBox="130 0 350 580" className={cn("overflow-visible", className)} role="img" aria-label={`The UP mascot${season ? ` dressed for ${LABEL[season]}` : ""}`}>
      <defs>
        <clipPath id={`${id}-body`}>
          <path d={BODY} />
        </clipPath>
        <filter id={`${id}-shade`} filterUnits="userSpaceOnUse" x="0" y="0" width="600" height="600">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id={`${id}-ground`} filterUnits="userSpaceOnUse" x="0" y="0" width="600" height="600">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      <ellipse cx="300" cy="551" rx="138" ry="14" fill="#000" opacity="0.3" filter={`url(#${id}-ground)`} className={a("animate-[up-mascot-shadow_2.4s_infinite] [transform-box:fill-box] [transform-origin:center]")} />

      <g className={a("animate-[up-mascot-bob_2.4s_infinite]")} style={{ transformOrigin: "300px 551px" }}>
        {/* Left arm, holding the holiday prop; lags the bounce (props drawn below join it) */}
        <g className={a("animate-[up-mascot-arm-lag_2.4s_0.12s_infinite]")} style={{ transformOrigin: "206px 346px" }}>
          <path d="M206 346 C180 372 166 410 166 448" fill="none" stroke="#FF6A00" strokeWidth="26" strokeLinecap="round" />
        </g>
        {/* Right arm, waving from the shoulder */}
        <g className={a("animate-[up-mascot-wave_2.4s_infinite]")} style={{ transformOrigin: "394px 346px" }}>
          <path d="M394 346 C424 322 444 290 452 252" fill="none" stroke="#FF6A00" strokeWidth="26" strokeLinecap="round" />
        </g>

        {/* Body + soft side shade, and anything worn on the body */}
        <path d={BODY} fill="#FF6A00" />
        <g clipPath={`url(#${id}-body)`}>
          <path d="M384 222 C398 249 406 285 410 326 C417 404 426 470 432 512 C436 534 424 546 400 549 C393 550 385 551 378 551 C386 520 380 300 384 222 Z" fill="#C24600" stroke="#C24600" strokeWidth="22" strokeLinejoin="round" filter={`url(#${id}-shade)`} />
          {season === "christmas" && (
            <>
              <path d="M150 318 Q300 352 450 318 L450 352 Q300 386 150 352 Z" fill="#E2312D" />
              <path d="M150 330 Q300 364 450 330 L450 338 Q300 372 150 338 Z" fill="#FBFAF7" />
            </>
          )}
          {season === "eid" && (
            <>
              {/* Gold sash with stars, shoulder to hip */}
              <path d="M210 300 L250 300 L430 520 L390 540 Z" fill="#E8B931" />
              <path d="M268 352 l4 8 9 1 -6.5 6 1.6 9 -8.1 -4.4 -8.1 4.4 1.6 -9 -6.5 -6 9 -1z M332 430 l4 8 9 1 -6.5 6 1.6 9 -8.1 -4.4 -8.1 4.4 1.6 -9 -6.5 -6 9 -1z" fill="#0F7B5F" />
            </>
          )}
          {season === "workers" && (
            <>
              {/* Hi-vis vest: two reflective bands */}
              <path d="M150 380 L450 380 L450 560 L150 560 Z" fill="#FACC15" opacity="0.95" />
              <rect x="150" y="410" width="300" height="16" fill="#E5E7EB" />
              <rect x="150" y="470" width="300" height="16" fill="#E5E7EB" />
              <rect x="294" y="380" width="12" height="180" fill="#F59E0B" />
            </>
          )}
        </g>
        {season === "christmas" && (
          <>
            <path d="M232 352 L220 436 L252 432 L258 356 Z" fill="#E2312D" />
            <path d="M222 418 L251 414 L250 424 L221 428 Z" fill="#FBFAF7" />
          </>
        )}

        {/* Headwear sits behind the eyes and trails the bounce (follow-through) */}
        <g className={a("animate-[up-mascot-follow_2.4s_0.1s_infinite]")} style={{ transformOrigin: "300px 170px" }}>
        {season === "christmas" && (
          <g>
            <path d="M218 150 C232 86 300 44 360 56 C392 62 410 84 412 108 C396 94 378 96 370 112 L382 150 Z" fill="#E2312D" />
            <path d="M300 58 C336 50 380 58 404 86" stroke="#B81F1C" strokeWidth="6" fill="none" opacity="0.5" />
            <circle cx="414" cy="112" r="20" fill="#FBFAF7" />
            <rect x="206" y="134" width="190" height="32" rx="16" fill="#FBFAF7" />
          </g>
        )}
        {season === "halloween" && (
          <g>
            <path d="M226 148 C246 100 262 56 300 18 C318 2 346 6 352 24 C336 22 326 34 330 52 L376 148 Z" fill="#1C1033" />
            <path d="M232 132 L370 132 L376 148 L226 148 Z" fill="#FF6A00" />
            <rect x="290" y="128" width="22" height="22" rx="3" fill="none" stroke="#D6FF3F" strokeWidth="5" />
            <ellipse cx="300" cy="150" rx="122" ry="18" fill="#1C1033" />
          </g>
        )}
        {season === "easter" && (
          <g className={a("animate-[up-ear-wiggle_4s_ease-in-out_infinite]")} style={{ transformOrigin: "300px 150px" }}>
            <ellipse cx="250" cy="70" rx="30" ry="78" fill="#FBFAF7" stroke="#0B1233" strokeWidth="5" transform="rotate(-14 250 140)" />
            <ellipse cx="250" cy="76" rx="14" ry="56" fill="#FFB4C8" transform="rotate(-14 250 140)" />
            <ellipse cx="352" cy="66" rx="30" ry="78" fill="#FBFAF7" stroke="#0B1233" strokeWidth="5" transform="rotate(12 352 140)" />
            <ellipse cx="352" cy="72" rx="14" ry="56" fill="#FFB4C8" transform="rotate(12 352 140)" />
          </g>
        )}
        {season === "valentines" && (
          <g>
            <path d="M232 150 C220 110 236 70 262 54 M368 146 C384 108 372 66 346 50" stroke="#0B1233" strokeWidth="6" fill="none" strokeLinecap="round" />
            <g className={a("animate-[up-mascot-boing_1.2s_ease-in-out_infinite]")} style={{ transformOrigin: "262px 54px" }}>
              <path d="M262 74 C236 58 234 40 244 32 C252 26 260 30 262 38 C264 30 272 26 280 32 C290 40 288 58 262 74 Z" fill="#E11D48" transform="translate(0 -26)" />
            </g>
            <g className={a("animate-[up-mascot-boing_1.2s_ease-in-out_0.3s_infinite]")} style={{ transformOrigin: "346px 50px" }}>
              <path d="M346 70 C320 54 318 36 328 28 C336 22 344 26 346 34 C348 26 356 22 364 28 C374 36 372 54 346 70 Z" fill="#FB7185" transform="translate(0 -26)" />
            </g>
          </g>
        )}
        {season === "newyear" && (
          <g>
            {/* Party hat, tilted, with stars and a pompom */}
            <path d="M268 140 L330 10 L366 148 Z" fill="#0A0F2C" stroke="#F5C04A" strokeWidth="6" strokeLinejoin="round" />
            <path d="M318 70 l5 10 11 1.5 -8 7.5 2 11 -10 -5.5 -10 5.5 2 -11 -8 -7.5 11 -1.5z M332 112 l4 8 9 1.2 -6.5 6 1.6 9 -8.1 -4.4 -8.1 4.4 1.6 -9 -6.5 -6 9 -1.2z" fill="#F5C04A" />
            <circle cx="330" cy="12" r="13" fill="#F5C04A" />
            <path d="M262 144 Q316 160 372 146" stroke="#D7DCE6" strokeWidth="10" fill="none" strokeLinecap="round" />
          </g>
        )}
        {season === "workers" && (
          <g>
            <path d="M210 148 C210 92 250 60 300 60 C350 60 390 92 390 148 Z" fill="#FACC15" stroke="#0B1233" strokeWidth="6" />
            <path d="M286 62 h28 v86 h-28 z" fill="#F0B800" />
            <rect x="186" y="140" width="228" height="22" rx="11" fill="#FACC15" stroke="#0B1233" strokeWidth="6" />
          </g>
        )}

        </g>

        {/* Googly eyes: blink together, pupils look around */}
        <g className={a("animate-[up-mascot-blink_5.3s_infinite] [transform-box:fill-box] [transform-origin:center]")}>
          <circle cx="262" cy="186" r="44" fill="#FFFFFF" stroke="#0B1233" strokeWidth="7" />
          <circle cx="330" cy="176" r="52" fill="#FFFFFF" stroke="#0B1233" strokeWidth="7" />
          <g className={a("animate-[up-mascot-look_6.2s_infinite]")}>
            <circle cx="264" cy="194" r="18" fill="#0B1233" />
            <circle cx="330" cy="186" r="21" fill="#0B1233" />
            <circle cx="270" cy="188" r="5" fill="#FFFFFF" />
            <circle cx="337" cy="179" r="6" fill="#FFFFFF" />
          </g>
        </g>

        {season === "newyear" && (
          /* Gold bow tie under the smile */
          <g transform="translate(300 318)">
            <path d="M0 0 L-34 -16 L-34 16 Z M0 0 L34 -16 L34 16 Z" fill="#F5C04A" stroke="#9A6B00" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="0" cy="0" r="8" fill="#F5C04A" stroke="#9A6B00" strokeWidth="3" />
          </g>
        )}

        {/* Blush and the open smile */}
        <circle cx="234" cy="258" r={season === "valentines" ? 15 : 11} fill="#FF4D6D" />
        <circle cx="368" cy="254" r={season === "valentines" ? 15 : 11} fill="#FF4D6D" />
        <g className={a("animate-[up-mascot-smile_7s_infinite]")} style={{ transformOrigin: "300px 262px" }}>
          <path d="M264 254 Q302 266 340 248 Q334 300 298 302 Q270 300 264 254 Z" fill="#0B1233" />
          <path d="M278 288 Q300 278 324 286 Q314 301 298 302 Q284 301 278 288 Z" fill="#FF6B8B" />
        </g>

        {/* The prop in the left hand, moving with the lagging arm */}
        <g className={a("animate-[up-mascot-arm-lag_2.4s_0.12s_infinite]")} style={{ transformOrigin: "206px 346px" }}>
        {season === "halloween" && (
          <g transform="translate(166 448)">
            <path d="M-26 -6 Q0 -40 26 -6" stroke="#0B1233" strokeWidth="5" fill="none" />
            <ellipse cx="0" cy="18" rx="32" ry="26" fill="#FF8A3D" stroke="#C24600" strokeWidth="4" />
            <path d="M-14 10 l6 -8 6 8 z M8 10 l6 -8 6 8 z M-14 24 Q0 36 14 24 L8 28 L2 24 L-4 28 Z" fill="#0B1233" />
          </g>
        )}
        {season === "easter" && (
          <g transform="translate(166 448)">
            <path d="M-34 -2 Q0 -48 34 -2" stroke="#B7791F" strokeWidth="6" fill="none" />
            <ellipse cx="-14" cy="-2" rx="11" ry="14" fill="#FFB4C8" />
            <ellipse cx="6" cy="-6" rx="11" ry="14" fill="#B8E1FF" />
            <ellipse cx="22" cy="0" rx="10" ry="13" fill="#FFE08A" />
            <path d="M-38 0 h76 l-8 34 h-60 z" fill="#D69E2E" stroke="#B7791F" strokeWidth="4" />
            <path d="M-34 12 h68 M-32 22 h64" stroke="#B7791F" strokeWidth="3" />
          </g>
        )}
        {season === "eid" && (
          <g transform="translate(166 448)">
            <line x1="0" y1="-8" x2="0" y2="8" stroke="#B8860B" strokeWidth="4" />
            <path d="M-12 8 h24 l-4 -6 h-16 z" fill="#B8860B" />
            <path d="M-18 10 h36 l6 22 -6 30 h-36 l-6 -30 z" fill="#0F7B5F" stroke="#E8B931" strokeWidth="4" />
            <path d="M-11 18 h22 l4 14 -4 22 h-22 l-4 -22 z" fill="#FFE08A" className={a("animate-[up-twinkle_2.4s_ease-in-out_infinite]")} />
            <path d="M-10 62 h20 l-4 8 h-12 z" fill="#B8860B" />
          </g>
        )}
        {season === "valentines" && (
          <g transform="translate(166 448)" className={a("animate-[up-heartbeat-plain_1.6s_ease-in-out_infinite]")} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <path d="M0 50 C-50 18 -52 -14 -30 -26 C-16 -34 -4 -26 0 -12 C4 -26 16 -34 30 -26 C52 -14 50 18 0 50 Z" fill="#E11D48" stroke="#FFFFFF" strokeWidth="5" />
            <circle cx="-18" cy="-10" r="6" fill="#FFFFFF" opacity="0.6" />
          </g>
        )}
        {season === "workers" && (
          <g transform="translate(166 448) rotate(-30)">
            <rect x="-6" y="-10" width="12" height="70" rx="5" fill="#9CA3AF" stroke="#4B5563" strokeWidth="3" />
            <path d="M-20 -26 a20 20 0 1 1 40 0 l-8 8 h-24 z" fill="#9CA3AF" stroke="#4B5563" strokeWidth="3" />
            <rect x="-7" y="-44" width="14" height="18" fill="#FFFFFF" />
          </g>
        )}
        {season === "newyear" && (
          <g transform="translate(166 448) rotate(-20)">
            {/* Party popper bursting with gold and silver confetti */}
            <path d="M-10 30 L10 30 L0 -30 Z" fill="#E2312D" stroke="#F5C04A" strokeWidth="4" strokeLinejoin="round" />
            <path d="M-6 14 h12 M-4 0 h8" stroke="#F5C04A" strokeWidth="4" />
            <g className={a("animate-[up-twinkle_1.6s_ease-in-out_infinite]")}>
              <rect x="-22" y="-56" width="10" height="5" fill="#F5C04A" transform="rotate(-30 -17 -54)" />
              <rect x="6" y="-62" width="10" height="5" fill="#D7DCE6" transform="rotate(25 11 -60)" />
              <circle cx="-4" cy="-70" r="5" fill="#F5C04A" />
              <rect x="18" y="-44" width="8" height="5" fill="#FFFFFF" transform="rotate(-15 22 -42)" />
            </g>
          </g>
        )}
        {season === "christmas" && (
          <g transform="translate(166 448)">
            {/* A wrapped present */}
            <rect x="-26" y="-6" width="52" height="44" rx="4" fill="#E2312D" />
            <rect x="-5" y="-6" width="10" height="44" fill="#FFC93C" />
            <rect x="-26" y="10" width="52" height="8" fill="#FFC93C" />
            <path d="M0 -6 C-14 -24 -26 -14 -16 -8 Z M0 -6 C14 -24 26 -14 16 -8 Z" fill="#FFC93C" />
          </g>
        )}
        </g>
      </g>
    </svg>
  )
}

const BODY =
  "M300 168 C372 168 402 236 410 326 C417 404 426 470 432 512 C436 534 424 546 400 549 C340 556 260 556 200 549 C176 546 164 534 168 512 C174 470 183 404 190 326 C198 236 228 168 300 168 Z"

const LABEL: Record<Season, string> = {
  christmas: "Christmas",
  halloween: "Halloween",
  easter: "Easter",
  eid: "Eid",
  valentines: "Valentine's Day",
  workers: "Workers' Day",
  newyear: "New Year",
}
