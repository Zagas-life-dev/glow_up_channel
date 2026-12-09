/**
 * The twelve door illustrations of the advent calendar, one per day, drawn as
 * simple filled silhouettes so they read at tile size and take any colour
 * (`currentColor`). Order matches doors 1-12.
 */

type IconProps = { className?: string }

const wrap = (children: React.ReactNode) =>
  function Icon({ className }: IconProps) {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="currentColor" aria-hidden>
        {children}
      </svg>
    )
  }

/** 1 - Stocking */
const Stocking = wrap(
  <>
    <rect x="20" y="6" width="26" height="10" rx="3" />
    <path d="M22 18 h22 v20 c0 10 -6 18 -16 18 h-6 c-5 0 -9 -4 -9 -9 s4 -9 9 -9 V18 z" opacity="0.9" />
  </>,
)

/** 2 - Candle */
const Candle = wrap(
  <>
    <path d="M32 4 c5 6 6 10 6 13 a6 6 0 0 1 -12 0 c0 -3 1 -7 6 -13 z" />
    <rect x="22" y="24" width="20" height="30" rx="3" opacity="0.9" />
    <rect x="12" y="54" width="40" height="5" rx="2.5" />
  </>,
)

/** 3 - Snowflake */
const Snowflake = wrap(
  <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" fill="none">
    <path d="M32 6 V58 M9.5 19 L54.5 45 M9.5 45 L54.5 19" />
    <path d="M25 11 L32 17 L39 11 M25 53 L32 47 L39 53 M11 27 L19 29 L16 37 M53 37 L45 35 L48 27 M11 37 L19 35 L16 27 M53 27 L45 29 L48 37" strokeWidth="3.5" />
  </g>,
)

/** 4 - Present */
const Present = wrap(
  <>
    <path d="M32 18 c-4 -10 -16 -10 -14 -3 c1 4 9 4 14 3 z M32 18 c4 -10 16 -10 14 -3 c-1 4 -9 4 -14 3 z" />
    <rect x="10" y="20" width="44" height="10" rx="2" />
    <rect x="13" y="30" width="38" height="26" rx="2" opacity="0.9" />
  </>,
)

/** 5 - Tree */
const Tree = wrap(
  <>
    <path d="M32 4 l3 6 6 1 -4.5 4 1 6 -5.5 -3 -5.5 3 1 -6 -4.5 -4 6 -1z" />
    <path d="M32 18 L48 38 H40 L54 54 H10 L24 38 H16 Z" opacity="0.9" />
    <rect x="28" y="54" width="8" height="7" rx="1" />
  </>,
)

/** 6 - Bauble */
const Bauble = wrap(
  <>
    <rect x="26" y="8" width="12" height="7" rx="2" />
    <circle cx="32" cy="38" r="21" opacity="0.9" />
    <path d="M13 34 Q32 44 51 34" stroke="currentColor" strokeOpacity="0.35" strokeWidth="0" />
  </>,
)

/** 7 - Bell */
const Bell = wrap(
  <>
    <path d="M32 8 c-11 0 -16 9 -16 20 v10 l-6 8 h44 l-6 -8 v-10 c0 -11 -5 -20 -16 -20 z" opacity="0.9" />
    <circle cx="32" cy="52" r="6" />
  </>,
)

/** 8 - Star */
const Star = wrap(<path d="M32 4 l8 18 19 2 -14 13 4 19 -17 -10 -17 10 4 -19 -14 -13 19 -2z" />)

/** 9 - Gingerbread */
const Gingerbread = wrap(
  <path d="M32 4 a9 9 0 0 1 6 15.7 l13 5.3 a5 5 0 0 1 -3 9.5 l-8 -2 v8 l7 13 a5 5 0 0 1 -9 4.5 l-6 -10 -6 10 a5 5 0 0 1 -9 -4.5 l7 -13 v-8 l-8 2 a5 5 0 0 1 -3 -9.5 l13 -5.3 A9 9 0 0 1 32 4 z" />,
)

/** 10 - Candy cane */
const CandyCane = wrap(
  <path d="M24 58 V22 a12 12 0 0 1 24 0 v4 h-8 v-4 a4 4 0 0 0 -8 0 v36 z" />,
)

/** 11 - Mitten */
const Mitten = wrap(
  <>
    <path d="M22 8 h14 a12 12 0 0 1 12 12 v4 l5 -3 a4 4 0 0 1 4 7 l-9 8 v8 H18 V12 a4 4 0 0 1 4 -4 z" opacity="0.9" />
    <rect x="16" y="46" width="34" height="11" rx="3" />
  </>,
)

/** 12 - Santa hat (Christmas Day) */
const SantaHat = wrap(
  <>
    <path d="M8 44 C14 22 30 6 46 10 C54 12 58 22 56 30 C50 22 44 24 42 30 L44 44 Z" opacity="0.9" />
    <rect x="4" y="42" width="44" height="12" rx="6" />
    <circle cx="56" cy="32" r="6" />
  </>,
)

export const ADVENT_ICONS = [Stocking, Candle, Snowflake, Present, Tree, Bauble, Bell, Star, Gingerbread, CandyCane, Mitten, SantaHat]
