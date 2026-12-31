"use client"

/**
 * One listing as a full-screen reel. Only the look lives here: what it says and
 * what its buttons do come from `FeedCard`, so a reel and a card can never
 * disagree about a count, a price or a match.
 *
 * Always dark. A flyer shows whole over a blurred, darkened copy of itself; a photo
 * fills the reel; with neither, the title is the poster on navy. The extreme
 * promotion without a flyer wears the orange and lime tiles.
 *
 * Everything is sized in `--u`, a pixel that grows and shrinks with the reel itself
 * (app/globals.css, "Reels"), so the text, the buttons and the gaps between them keep
 * their proportions from a small phone to a wide screen. A reel wider than it is tall
 * puts the flyer beside the text instead of above it.
 */

import type { ReactNode, Ref } from "react"
import Link from "next/link"
import type { IconType } from "react-icons"
import { RiArrowRightLine, RiEyeLine } from "react-icons/ri"
import { sizedImage } from "@/lib/images/cloudinary"
import type { FeedContentKind } from "@/lib/feed-content-type"
import { cn } from "@/lib/utils"

/** Full numbers up to 99,999 ("10,865" is the point), then "120K". */
export function reelCount(n: number): string {
  return n < 100_000 ? n.toLocaleString("en-US") : Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n)
}

/** With no picture, the corner tile's colour says what kind of listing it is. */
const TILE: Record<FeedContentKind, string> = {
  opportunity: "bg-[#FF6A00]",
  event: "bg-[#D6FF3F]",
  job: "bg-[#5B6CFF]",
  resource: "bg-[#EFEBE1]",
}

export interface ReelAction {
  label: string
  icon: IconType
  count: number
  active: boolean
  onClick: (event: React.MouseEvent) => void
}

export function ReelCard({
  articleRef,
  id,
  kind,
  title,
  description,
  provider,
  sponsored,
  lead,
  flyer,
  flyerCredit,
  onFlyerError,
  photo,
  photoCredit,
  onPhotoError,
  closing,
  closingSoon,
  meta,
  href,
  cta,
  onOpen,
  seen,
  actions,
}: {
  articleRef: Ref<HTMLElement>
  id: string
  kind: FeedContentKind
  title: string
  description?: string
  provider: string | null
  /** The paid-placement label, or null. */
  sponsored: string | null
  lead: boolean
  flyer: string | null
  flyerCredit: string | null
  onFlyerError: () => void
  photo: string | null
  photoCredit: string | null
  onPhotoError: () => void
  closing: string | null
  closingSoon: boolean
  meta: ReactNode[]
  href: string
  cta: string
  onOpen: (event: React.MouseEvent) => void
  seen: number
  actions: ReelAction[]
}) {
  const poster = !flyer && !photo
  const credit = flyer ? flyerCredit && `Flyer via ${flyerCredit}` : photo && photoCredit && `Photo: ${photoCredit}`
  const longWord = title.split(/\s+/).some((word) => word.length > 12)

  return (
    <article
      ref={articleRef}
      data-feed-card={id}
      data-reel-card
      aria-label={title}
      className={cn(
        "relative h-full w-full overflow-hidden text-[#FBFAF7]",
        lead ? "bg-up-lead" : poster ? "bg-[#141D4A]" : "bg-[#0B1233]",
      )}
    >
      {/* Backdrop */}
      {flyer ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={sizedImage(flyer, 480)}
          alt=""
          aria-hidden
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute -inset-10 h-[calc(100%+5rem)] w-[calc(100%+5rem)] max-w-none object-cover blur-2xl brightness-50"
        />
      ) : photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          data-reel-photo
          src={photo}
          alt=""
          loading="lazy"
          decoding="async"
          onError={onPhotoError}
          className="absolute inset-0 h-full w-full object-cover motion-safe:animate-[reel-drift_16s_ease-in-out_infinite_alternate]"
        />
      ) : lead ? null : (
        <span
          aria-hidden
          className={cn(
            "absolute -right-14 -top-12 h-44 w-60 -rotate-[10deg] rounded-[28px]",
            TILE[kind],
          )}
        />
      )}

      {lead && !flyer ? (
        <>
          <span aria-hidden className="pointer-events-none absolute -right-10 -top-[50px] h-[130px] w-[170px] translate-y-[--reel-cover] -rotate-[8deg] rounded-up-xl bg-up-orange transition-transform duration-300 motion-reduce:transition-none" />
          <span aria-hidden className="pointer-events-none absolute -top-[26px] right-[30px] h-[70px] w-[90px] translate-y-[--reel-cover] rotate-[6deg] rounded-up-lg bg-up-lime transition-transform duration-300 motion-reduce:transition-none" />
        </>
      ) : null}

      {/* The flyer itself, whole, in the space the text leaves */}
      {flyer ? (
        <div
          data-reel-flyer
          // The promotion carries a line or two more text.
          data-lead={lead || undefined}
          className="absolute top-[calc(var(--reel-cover)+0.75rem)] transition-[top] duration-300 ease-out motion-reduce:transition-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={sizedImage(flyer, 480)}
            srcSet={`${sizedImage(flyer, 480)} 480w, ${sizedImage(flyer, 1080)} 1080w`}
            sizes="(min-width: 700px) 50vw, 60vw"
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={onFlyerError}
            className="h-full w-full object-contain"
          />
        </div>
      ) : null}

      {!poster ? (
        <span
          aria-hidden
          data-reel-shade
          className="pointer-events-none absolute inset-x-0 bottom-0"
        />
      ) : null}

      {/* The whole reel opens the listing; so does swiping it left (hooks/use-reel-open). */}
      <Link data-reel-open data-provider={provider ?? undefined} href={href} onClick={onOpen} aria-label={title} className="absolute inset-0 z-[1] outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-up-orange" />

      {poster ? (
        <div data-reel-poster-title className="pointer-events-none absolute left-[calc(18*var(--u))] right-[calc(84*var(--u))] top-[calc(var(--reel-cover)+1.75rem)] z-[2] transition-[top] duration-300 ease-out motion-reduce:transition-none">
          <h2
            className={cn(
              "line-clamp-5 break-words font-display font-bold leading-[1.18]",
              longWord ? "text-[length:calc(22*var(--u))]" : "text-[length:calc(27*var(--u))]",
            )}
          >
            {title}
          </h2>
        </div>
      ) : null}

      <div data-reel-text className="pointer-events-none absolute bottom-[calc(16*var(--u))] left-[calc(18*var(--u))] right-[calc(84*var(--u))] z-[2]">
        {closing ? (
          <span
            className={cn(
              "mb-[calc(10*var(--u))] inline-flex h-[calc(28*var(--u))] items-center rounded-full px-[calc(12*var(--u))] text-[length:calc(13*var(--u))] font-bold",
              closingSoon ? "bg-[#FF6A00] text-[#0B1233]" : "bg-white/[0.18]",
            )}
          >
            {closing}
          </span>
        ) : null}
        {poster ? null : (
          <h2 className="line-clamp-3 font-display text-[length:calc(19*var(--u))] font-bold leading-[1.25] [@media(max-height:700px)]:line-clamp-2">{title}</h2>
        )}
        {lead && description ? (
          <p className="mt-[calc(6*var(--u))] hidden text-[length:calc(13.5*var(--u))] leading-snug text-[#FBFAF7]/80 [@media(min-height:800px)]:line-clamp-2">
            {description}
          </p>
        ) : null}
        <p className="mt-[calc(6*var(--u))] truncate text-[length:calc(13.5*var(--u))] opacity-85">
          {[sponsored, provider].filter(Boolean).join(" · ")}
        </p>
        {meta.length > 0 ? (
          <div className="mt-[calc(4*var(--u))] flex flex-wrap items-center gap-x-[calc(12*var(--u))] gap-y-0.5 text-[length:calc(13.5*var(--u))] opacity-95 [&_*]:!text-inherit [&_*]:!text-[length:inherit] [&_svg]:!h-[1.1em] [&_svg]:!w-[1.1em]">{meta}</div>
        ) : null}
        <Link
          href={href}
          onClick={onOpen}
          className={cn(
            "pointer-events-auto mt-[calc(12*var(--u))] inline-flex h-[max(40px,calc(44*var(--u)))] items-center gap-[calc(8*var(--u))] rounded-full px-[calc(20*var(--u))] text-[length:calc(15*var(--u))] font-bold transition-[filter] hover:brightness-105",
            "bg-[#FF6A00] text-[#0B1233]",
          )}
        >
          {cta}
          <RiArrowRightLine className="h-[1.1em] w-[1.1em]" aria-hidden />
        </Link>
      </div>

      {/* The numbers: always here, always all of them. */}
      <div
        className={cn(
          "absolute bottom-[calc(16*var(--u))] right-[calc(8*var(--u))] z-[3] grid w-[calc(66*var(--u))] justify-items-center gap-[calc(10*var(--u))]",
          "[text-shadow:0_1px_4px_#0B1233,0_0_2px_#0B1233]",
        )}
      >
        <span className="grid justify-items-center gap-[calc(4*var(--u))] text-[length:calc(13*var(--u))] font-extrabold leading-none tabular-nums" aria-label={`${seen.toLocaleString("en-US")} seen`}>
          <span className={cn("grid h-[calc(44*var(--u))] w-[calc(44*var(--u))] place-items-center rounded-full", "bg-[#D6FF3F] text-[#0B1233]")}>
            <RiEyeLine className="h-[calc(21*var(--u))] w-[calc(21*var(--u))]" aria-hidden />
          </span>
          {seen > 0 ? reelCount(seen) : "New"}
        </span>
        {actions.map(({ label, icon: Icon, count, active, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            aria-pressed={active}
            aria-label={count > 0 ? `${label}, ${count.toLocaleString("en-US")}` : label}
            className="grid justify-items-center gap-[calc(4*var(--u))] rounded-up-md text-[length:calc(13*var(--u))] font-extrabold leading-none tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-current active:scale-95"
          >
            <span
              className={cn(
                "grid h-[calc(44*var(--u))] w-[calc(44*var(--u))] place-items-center rounded-full transition-colors",
                active ? "bg-[#FF6A00] text-[#0B1233]" : "bg-white/[0.18]",
              )}
            >
              <Icon className="h-[calc(21*var(--u))] w-[calc(21*var(--u))]" aria-hidden />
            </span>
            {count > 0 ? reelCount(count) : label}
          </button>
        ))}
      </div>

      {credit ? (
        <span className="pointer-events-none absolute right-3 top-[calc(var(--reel-cover)+0.75rem)] z-[2] max-w-[60%] truncate rounded-full bg-black/55 px-2 py-0.5 text-[length:max(10px,calc(10*var(--u)))] font-semibold text-white/90 transition-[top] duration-300 motion-reduce:transition-none">
          {credit}
        </span>
      ) : null}
    </article>
  )
}
