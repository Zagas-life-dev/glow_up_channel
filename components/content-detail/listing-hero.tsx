"use client"

/**
 * The picture a listing page opens with: the one its reel or shelf tile had, about a third
 * of the screen. It holds still while the page slides up over it (listing-page.tsx).
 *
 * The organiser's flyer is shown whole over a blurred copy, never cropped through its
 * words, and opens full screen. A photo of the listing's field fills the frame.
 */

import { useState, type ReactNode } from "react"
import { RiArrowLeftLine, RiFullscreenLine } from "react-icons/ri"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { SeasonalHeroDecor } from "@/components/seasonal/seasonal-hero-decor"
import type { Listing } from "@/lib/feed-shelves"
import { sizedImage } from "@/lib/images/cloudinary"
import { stockThumbUrl } from "@/lib/images/stock-thumb"
import { useGoBack } from "@/lib/navigation/in-app-history"
import { photoOf } from "@/lib/reel-photo"
import { cn } from "@/lib/utils"

/** Phone: 30% of the screen, so the words get the rest. The skeleton and the swiped-in page use it too. */
export const HERO_HEIGHT = "h-[30svh] min-h-[190px] max-h-[320px] lg:h-[320px]"

type Picture = { kind: "flyer" | "photo"; src: string; full?: string; credit: string | null }

const isLink = (value: unknown): value is string => typeof value === "string" && /^https:\/\//.test(value)

/** Everything the page could show, best first. */
function picturesOf(item: Listing, site: string | null): Picture[] {
  const out: Picture[] = []
  if (isLink(item.image)) out.push({ kind: "flyer", src: sizedImage(item.image, 768), full: item.image, credit: site })
  const own = item.stockImage as { url?: string | null; credit?: string | null } | null | undefined
  if (isLink(own?.url)) out.push({ kind: "photo", src: stockThumbUrl(own.url, 1200, 640), credit: own.credit ?? null })
  const field = photoOf(item)
  out.push({ kind: "photo", src: stockThumbUrl(field.url, 1200, 640), credit: field.credit })
  return out
}

/** The frame: back button, season dressing, whatever fills it. */
export function HeroFrame({ children, className }: { children?: ReactNode; className?: string }) {
  const goBack = useGoBack()
  return (
    <header
      data-listing-hero
      className={cn("sticky top-0 z-0 isolate w-full overflow-hidden bg-[#0B1233] text-[#FBFAF7] lg:relative lg:top-auto lg:rounded-[28px]", HERO_HEIGHT, className)}
    >
      {children}
      <SeasonalHeroDecor />
      <button
        type="button"
        onClick={goBack}
        aria-label="Go back"
        className="absolute left-4 top-3 z-[3] grid h-11 w-11 place-items-center rounded-full bg-[#0B1233]/80 text-[#FBFAF7] backdrop-blur transition-colors hover:bg-[#0B1233] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-up-orange lg:left-5 lg:top-5"
      >
        <RiArrowLeftLine className="h-5 w-5" aria-hidden />
      </button>
    </header>
  )
}

export function ListingHero({ item, site = null }: { item: Listing; /** Where the flyer came from, for its credit. */ site?: string | null }) {
  // Held from the first render: the photo must not change under the reader.
  const [pictures] = useState(() => picturesOf(item, site))
  const [failed, setFailed] = useState(0)
  const [open, setOpen] = useState(false)
  const picture = pictures[failed]
  const next = () => setFailed((n) => n + 1)
  if (!picture) return <HeroFrame />

  const flyer = picture.kind === "flyer"
  const credit = picture.credit ? `${flyer ? "Flyer via" : "Photo:"} ${picture.credit}` : null

  return (
    <HeroFrame>
      {flyer ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.src} alt="" aria-hidden referrerPolicy="no-referrer" className="absolute -inset-8 h-[calc(100%+4rem)] w-[calc(100%+4rem)] max-w-none object-cover blur-2xl brightness-[.55]" />
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={picture.src}
        src={picture.src}
        alt={flyer ? `Flyer for ${item.title}` : ""}
        referrerPolicy="no-referrer"
        decoding="async"
        // This page's largest paint: fetch it first.
        fetchPriority="high"
        loading="eager"
        onError={next}
        // The sheet covers the last 24px on a phone, so a flyer stops above it.
        className={cn("absolute inset-0 w-full", flyer ? "h-[calc(100%-1.5rem)] object-contain lg:h-full" : "h-full object-cover object-[50%_25%]")}
      />
      {flyer ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="See the whole flyer"
          className="absolute inset-0 z-[1] cursor-zoom-in focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-up-orange"
        >
          <span className="absolute right-4 top-3 grid h-11 w-11 place-items-center rounded-full bg-[#0B1233]/80 backdrop-blur lg:right-5 lg:top-5">
            <RiFullscreenLine className="h-5 w-5" aria-hidden />
          </span>
        </button>
      ) : null}
      {credit ? (
        <span className="pointer-events-none absolute bottom-8 right-3 z-[2] max-w-[70%] truncate rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white lg:bottom-3">
          {credit}
        </span>
      ) : null}
      {flyer ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-[min(94vw,900px)] border-0 bg-black p-0 pt-6">
            <DialogTitle className="sr-only">Flyer for {item.title}</DialogTitle>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={picture.full} alt={`Flyer for ${item.title}`} referrerPolicy="no-referrer" className="mx-auto max-h-[84dvh] w-auto max-w-full object-contain" />
          </DialogContent>
        </Dialog>
      ) : null}
    </HeroFrame>
  )
}
