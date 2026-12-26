"use client"

/**
 * The poster-style hero every content detail page opens with.
 *
 * A navy "place" in both themes (UP Design v1): the one element on the page
 * that does not follow the theme, with the orange/lime card-stack tiles off
 * its top-right corner. The closing-date tile turns solid orange when the
 * deadline is three days away or less.
 *
 * L1 (docs/feed-and-listing-media-designs.html): a listing with the organiser's
 * flyer shows it whole under the top buttons, over a blur of itself, credited,
 * with a full-screen view. Stock photos never appear here; only real flyers.
 */

import { useMediaHidden } from "@/lib/media/holdout"
import { useState } from "react"
import { RiArrowLeftLine, RiFullscreenLine } from "react-icons/ri"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { useGoBack } from "@/lib/navigation/in-app-history"
import { cn } from "@/lib/utils"
import { SeasonalHeroDecor } from "@/components/seasonal/seasonal-hero-decor"
import type { StatTile } from "@/lib/content-detail/format"
import { sizedImage } from "@/lib/images/cloudinary"

/**
 * The per-type accent, applied to the eyebrow only.
 *
 * Urgency is never an accent: a closing deadline is orange on every type,
 * because it means the same thing everywhere. Written as whole class strings
 * because Tailwind cannot see a name assembled at runtime.
 */
export type DetailAccent = "orange" | "emerald" | "violet"

// The type now lives in the chip colour elsewhere; on the navy hero every
// eyebrow is orange, so the accent no longer changes the colour.
const EYEBROW_CLASS: Record<DetailAccent, string> = {
  orange: "text-up-orange",
  emerald: "text-up-orange",
  violet: "text-up-orange",
}

export interface DetailHeroProps {
  /** Small uppercase line above the title, e.g. "Grant · Deadline 12 Sep". */
  eyebrow?: string | null
  title: string
  /** Organisation and place, e.g. "Vital Impacts · Lagos, Nigeria". */
  subtitle?: string | null
  tiles?: StatTile[]
  accent?: DetailAccent
  onShare?: () => void
  /** The organiser's flyer (`image`) and where it came from, for the credit. */
  flyer?: { url: string; site?: string | null } | null
  /**
   * The quieter header of the listing pages: a smaller title, no eyebrow, muted
   * subtitle, and the tile motif tucked further into the corner. The deadline is
   * said once, under the action, instead of here.
   */
  compact?: boolean
}

export function DetailHero({
  eyebrow,
  title,
  subtitle,
  tiles = [],
  accent = "orange",
  onShare,
  flyer,
  compact = false,
}: DetailHeroProps) {
  const goBack = useGoBack()
  const [flyerFailed, setFlyerFailed] = useState(false)
  const [flyerOpen, setFlyerOpen] = useState(false)
  // The media holdout (lib/media/holdout): 10% of members see no flyer hero for 14 days.
  const hideMedia = useMediaHidden()
  const showFlyer = !!flyer?.url && /^https:\/\//.test(flyer.url) && !flyerFailed && !hideMedia

  return (
    <header className="relative overflow-hidden bg-up-lead text-up-on-navy lg:rounded-[28px] dark:lg:shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
      {/* Card-stack motif */}
      <span aria-hidden className={cn(
          "pointer-events-none absolute h-[130px] w-[180px] -rotate-[8deg] rounded-up-xl bg-up-orange lg:h-[170px] lg:w-[240px] lg:rounded-[24px]",
          compact ? "-right-[84px] -top-[84px] lg:-right-[70px] lg:-top-[90px]" : "-right-12 -top-12 lg:-right-[30px] lg:-top-10",
        )} />
      <span aria-hidden className={cn(
          "pointer-events-none absolute z-[1] h-[70px] w-[90px] rotate-[7deg] rounded-up-lg bg-up-lime lg:h-[90px] lg:w-[120px] lg:rounded-up-xl",
          compact ? "-right-1 -top-[52px] lg:right-10 lg:-top-[58px]" : "-top-8 right-10 lg:right-20",
        )} />

      {/* Christmas / Halloween / Easter dressing, in season only. */}
      <SeasonalHeroDecor />

      {/* The app shell already applies the top safe-area inset, so this only
          needs its own breathing room. */}
      <div className="relative z-[2] mx-auto max-w-[680px] px-5 pb-8 pt-3 lg:max-w-none lg:px-9 lg:pb-[34px] lg:pt-7">
        <div className="flex items-center justify-between gap-3 pr-[150px] lg:pr-[260px]">
          <button
            onClick={goBack}
            className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] text-up-on-navy transition-colors hover:bg-white/[0.14]"
            aria-label="Go back"
          >
            <RiArrowLeftLine className="h-5 w-5" aria-hidden />
          </button>
          {onShare && (
            <button
              onClick={onShare}
              className="h-10 rounded-full bg-white/[0.08] px-4 text-sm font-bold text-up-on-navy transition-colors hover:bg-white/[0.14]"
            >
              Share
            </button>
          )}
        </div>

        {showFlyer && flyer ? (
          <div className="relative mt-5 h-[300px] overflow-hidden rounded-[20px] bg-black lg:h-[380px] lg:max-w-3xl">
            <div
              aria-hidden
              className="absolute -inset-6 scale-110 bg-cover bg-center [filter:blur(22px)_brightness(.6)]"
              style={{ backgroundImage: `url("${flyer.url.replace(/"/g, "%22")}")` }}
            />
            <button
              type="button"
              onClick={() => setFlyerOpen(true)}
              className="relative mx-auto block h-full"
              aria-label="View the flyer full screen"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sizedImage(flyer.url, 768)}
                alt={`Flyer for ${title}`}
                referrerPolicy="no-referrer"
                decoding="async"
                // The flyer is this page's largest paint (events p75 4.4 s): fetch it first.
                fetchPriority="high"
                loading="eager"
                onError={() => setFlyerFailed(true)}
                className="h-full w-auto max-w-full object-contain shadow-[0_10px_30px_rgba(0,0,0,.5)]"
              />
            </button>
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
              <RiFullscreenLine className="h-3 w-3" aria-hidden /> View flyer
            </span>
            {flyer.site ? (
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur">
                Flyer via {flyer.site}
              </span>
            ) : null}
          </div>
        ) : null}

        {showFlyer && flyer ? (
          <Dialog open={flyerOpen} onOpenChange={setFlyerOpen}>
            <DialogContent className="max-w-[min(94vw,900px)] border-0 bg-black p-0 pt-6">
              <DialogTitle className="sr-only">Flyer for {title}</DialogTitle>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={flyer.url} alt={`Flyer for ${title}`} referrerPolicy="no-referrer" className="mx-auto max-h-[84dvh] w-auto max-w-full object-contain" />
            </DialogContent>
          </Dialog>
        ) : null}

        <div className={cn("lg:mt-[26px] lg:max-w-3xl", compact ? "mt-5" : "mt-6")}>
          {eyebrow && !compact && (
            <p
              className={cn(
                "text-xs font-bold uppercase tracking-[0.1em]",
                EYEBROW_CLASS[accent],
              )}
            >
              {eyebrow}
            </p>
          )}
          <h1
            className={cn(
              "font-display font-bold",
              compact
                ? "text-[21px] leading-[1.25] lg:text-[32px] lg:leading-[1.2]"
                : "mt-2.5 text-[26px] leading-[1.15] lg:text-[36px]",
            )}
          >
            {title}
          </h1>
          {subtitle && (
            <p className={cn("mt-2.5 text-[15px]", compact ? "text-up-on-navy-muted" : "text-up-orange")}>{subtitle}</p>
          )}
        </div>

        {tiles.length > 0 && (
          <div className="mt-6 grid grid-cols-3 gap-3 lg:mt-[26px] lg:max-w-[600px]">
            {tiles.map((tile) => (
              <div
                key={tile.label}
                className={cn(
                  "rounded-up-lg px-3.5 py-3.5 lg:px-4",
                  tile.urgent
                    ? "bg-up-orange"
                    : "bg-up-navy-subtle shadow-[inset_0_0_0_1px_var(--up-border-on-navy)]",
                )}
              >
                <p
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-[0.1em] lg:text-[11px]",
                    tile.urgent ? "text-up-navy" : "text-up-orange",
                  )}
                >
                  {tile.label}
                </p>
                {/* The countdown is computed against "now", which moves between the
                    server render and hydration; a one-day drift is expected. */}
                <p suppressHydrationWarning className={cn(
                  "mt-1.5 truncate font-display text-lg font-bold leading-none lg:text-[22px]",
                  tile.urgent ? "text-up-navy" : "text-up-on-navy",
                )}>
                  {tile.value}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </header>
  )
}

export default DetailHero
