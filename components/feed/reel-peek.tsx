"use client"

/** The listing page as it slides in beside a reel: the top of the real one, before it has loaded. */

import { useSyncExternalStore, type RefObject } from "react"
import { createPortal } from "react-dom"
import { RiArrowLeftLine } from "react-icons/ri"
import { HERO_HEIGHT } from "@/components/content-detail/listing-hero"
import { ListingSheetSkeleton } from "@/components/skeletons/content-detail-skeleton"
import type { Peek } from "@/hooks/use-reel-open"
import { cn } from "@/lib/utils"

const never = () => () => {}

export function ReelPeek({ box, peek }: { box: RefObject<HTMLDivElement | null>; peek: Peek | null }) {
  const mounted = useSyncExternalStore(never, () => true, () => false)
  if (!mounted) return null
  // On the body: it must cover the feed header, and it follows the site's theme (reels are always dark).
  // Over the header and the gift box, under the phone tab bar.
  return createPortal(
    <div ref={box} aria-hidden data-reel-peek className="pointer-events-none invisible fixed inset-0 z-[46] overflow-hidden font-sans">
      <div className="h-full w-full translate-x-full overflow-hidden bg-page shadow-[-16px_0_40px_rgba(0,0,0,0.35)] will-change-transform">
        {peek ? (
          <div className="mx-auto w-full pt-[env(safe-area-inset-top,0px)] lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8 lg:px-8 lg:pt-8">
            <div className="min-w-0">
              <div className={cn("relative w-full overflow-hidden bg-[#0B1233] text-[#FBFAF7] lg:rounded-[28px]", HERO_HEIGHT)}>
                {peek.picture ? (
                  <>
                    {peek.flyer ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={peek.picture} alt="" referrerPolicy="no-referrer" className="absolute -inset-8 h-[calc(100%+4rem)] w-[calc(100%+4rem)] max-w-none object-cover blur-2xl brightness-[.55]" />
                    ) : null}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={peek.picture}
                      alt=""
                      referrerPolicy="no-referrer"
                      className={cn("absolute inset-0 w-full", peek.flyer ? "h-[calc(100%-1.5rem)] object-contain lg:h-full" : "h-full object-cover object-[50%_25%]")}
                    />
                  </>
                ) : null}
                <span className="absolute left-4 top-3 grid h-11 w-11 place-items-center rounded-full bg-[#0B1233]/80 lg:left-5 lg:top-5">
                  <RiArrowLeftLine className="h-5 w-5" />
                </span>
              </div>
              <div className="relative -mt-6 rounded-t-[1.75rem] bg-page pt-5 lg:mt-6 lg:rounded-up-xl lg:border lg:border-border lg:bg-card lg:p-8">
                <ListingSheetSkeleton title={peek.title} subtitle={peek.provider} />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
