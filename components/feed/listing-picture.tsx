"use client"

/**
 * What fills a listing's picture on the shelves. Never empty:
 *
 *   jobs       the company's logo on a tile of its colour, then the rest
 *   the rest   the organiser's flyer, the photo the backend picked, or a photo of its field
 *
 * A picture that fails to load falls through to the next one.
 */

import { useMemo, useState } from "react"
import { picturesFor } from "@/lib/listing-pictures"
import type { Listing } from "@/lib/feed-shelves"
import { cn } from "@/lib/utils"

export function ListingPicture({
  item,
  width,
  height,
  eager = false,
  className,
}: {
  item: Listing
  /** The size it is drawn at, at most: twice this is downloaded, for sharp phone screens. */
  width: number
  height: number
  eager?: boolean
  className?: string
}) {
  const pictures = useMemo(() => picturesFor(item, width, height), [item, width, height])
  const [failed, setFailed] = useState(0)
  // A flyer far from the frame's shape is shown whole over a blurred copy, never cropped through its words.
  const [whole, setWhole] = useState(false)
  const picture = pictures[Math.min(failed, pictures.length - 1)]
  const next = () => setFailed((n) => n + 1)
  if (failed >= pictures.length) return <span className={cn("absolute inset-0 bg-up-navy", className)} aria-hidden />

  if (picture.kind === "logo") {
    return (
      <span className={cn("absolute inset-0 grid place-items-center", className)} style={{ background: picture.tile }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={picture.src}
          src={picture.src}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={next}
          // Google answers with a tiny globe when a site has no icon of its own.
          onLoad={(event) => picture.unchecked && event.currentTarget.naturalWidth < 64 && next()}
          className={cn(
            "max-h-[42%] w-[64%] object-contain transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none",
            picture.unchecked && "w-[44%] rounded-up-md",
            picture.blend && "mix-blend-multiply",
          )}
        />
      </span>
    )
  }

  return (
    <span className={cn("absolute inset-0 bg-up-navy", className)} title={picture.credit ? `Photo: ${picture.credit}` : undefined}>
      {whole && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-md" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={picture.src}
        src={picture.src}
        alt=""
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={next}
        onLoad={(event) => {
          const { naturalWidth: w, naturalHeight: h } = event.currentTarget
          const fit = w / h / (width / height)
          setWhole(picture.kind === "flyer" && (fit > 1.45 || fit < 0.62))
        }}
        className={cn(
          "absolute inset-0 h-full w-full transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none",
          whole ? "object-contain" : "object-cover",
        )}
      />
    </span>
  )
}
