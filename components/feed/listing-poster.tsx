"use client"

/**
 * One listing on a shelf or in a grid. Opportunities, jobs, events and resources share
 * one shape: a picture with how long is left and how many people have seen it, then the
 * title, who it is from, and what people did with it.
 *
 * The seen, like, save, playlist and share counts are always there on purpose: they are
 * what makes someone want to look.
 */

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { MouseEvent, ReactNode } from "react"
import type { IconType } from "react-icons"
import { RiArrowRightLine, RiBookmarkLine, RiEyeLine, RiHeartLine, RiListOrdered, RiShareLine } from "react-icons/ri"
import { ListingPicture } from "@/components/feed/listing-picture"
import ApiClient from "@/lib/api-client"
import { cardLocationLine } from "@/lib/content-detail/format"
import { useListingPrice } from "@/lib/currency/use-listing-price"
import { resolveFeedContentKind } from "@/lib/feed-content-type"
import { dateOf, daysLeft, seenBy, type Listing } from "@/lib/feed-shelves"
import { useListingImpression } from "@/lib/listing-impressions"
import { isPromoted } from "@/lib/promotion-boost"
import { resourceKind, resourcePrice, type ResourceLike } from "@/lib/resources/browse"
import { trackCard } from "@/lib/traffic"
import { cn } from "@/lib/utils"

const PATH = { opportunity: "opportunities", job: "jobs", event: "events", resource: "resources" } as const

/** Link, tracking and the facts every shape needs. */
function useListing(item: Listing) {
  const kind = resolveFeedContentKind(item.type)
  const pathname = usePathname()
  const ref = useListingImpression(kind, item._id)
  const open = (event: MouseEvent) => {
    trackCard("click", kind, item._id, event.currentTarget)
    ApiClient.recordPromotionClick(item._id, kind, "show_more").catch(() => {})
  }
  const from = String(item.company || item.organizer || item.organization || item.provider || item.author || "")
  return {
    kind,
    ref,
    link: { href: `/${PATH[kind]}/${item._id}${pathname === "/" ? "?src=feed" : ""}`, onClick: open },
    from: isPromoted(item) ? ["Sponsored", from].filter(Boolean).join(" · ") : from,
  }
}

const COUNTS: [icon: IconType, label: string, keys: string[]][] = [
  [RiHeartLine, "likes", ["likeCount"]],
  [RiBookmarkLine, "saves", ["saveCount"]],
  [RiListOrdered, "in playlists", ["playlistAddCount", "playlistCount"]],
  [RiShareLine, "shares", ["shareCount"]],
]

/** Likes, saves, playlists and shares. A listing nobody touched yet asks to be first. */
export function Counts({ item, className }: { item: Listing; className?: string }) {
  const metrics = (item.metrics ?? {}) as Record<string, number | undefined>
  const shown = COUNTS.map(([Icon, label, keys]) => ({ Icon, label, n: keys.map((key) => metrics[key]).find((n) => n) ?? 0 })).filter((row) => row.n > 0)
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-bold leading-none tabular-nums text-muted-foreground", className)}>
      {shown.length === 0
        ? "Be first to save"
        : shown.map(({ Icon, label, n }) => (
            <span key={label} className="inline-flex items-center gap-[3px]" aria-label={`${n.toLocaleString("en-US")} ${label}`}>
              <Icon className="h-[14px] w-[14px]" aria-hidden />
              {n.toLocaleString("en-US")}
            </span>
          ))}
    </p>
  )
}

export function SeenPill({ item, className }: { item: Listing; className?: string }) {
  const seen = seenBy(item).toLocaleString("en-US")
  return (
    <span
      aria-label={`${seen} seen`}
      className={cn(
        "inline-flex items-center gap-[5px] rounded-full bg-[#D6FF3F] px-2.5 py-1.5 text-[13px] font-extrabold leading-none tabular-nums text-[#0B1233]",
        className,
      )}
    >
      <RiEyeLine className="h-[14px] w-[14px]" aria-hidden />
      {seen}
    </span>
  )
}

const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })

/** "8 days left", in orange inside the last week. Resources say what they cost instead. */
function Tag({ item, now }: { item: Listing; now: number }) {
  let text: string | null = null
  let hot = false
  if (item.type === "resource") {
    const price = resourcePrice(item as ResourceLike)
    text = price === "paid" ? "Paid" : price === "free" ? "Free" : null
    hot = price === "free"
  } else {
    const days = daysLeft(item, now)
    const date = dateOf(item)
    if (days === null || date === null) text = "Open"
    else text = days < 1 ? "Last day" : days < 61 ? `${days} ${days === 1 ? "day" : "days"} left` : `Until ${SHORT.format(date)}`
    hot = days !== null && days <= 7
  }
  if (!text) return null
  return (
    <span
      className={cn(
        "absolute left-2 top-2 rounded-full px-[9px] py-[5px] text-[12px] font-bold leading-none",
        hot ? "bg-up-orange text-[#0B1233]" : "bg-[rgba(11,18,51,0.86)] text-[#FBFAF7]",
      )}
    >
      {text}
    </span>
  )
}

function DateBlock({ item }: { item: Listing }) {
  const date = dateOf(item)
  if (date === null) return null
  const [day, month] = SHORT.format(date).split(" ")
  return (
    <span className="grid h-[52px] w-[46px] shrink-0 content-center rounded-up-md bg-up-orange-tint text-center">
      <span className="text-[11.5px] font-extrabold leading-none text-up-orange-ink">{month}</span>
      <span className="mt-1 font-display text-[19px] font-bold leading-none text-foreground">{day}</span>
    </span>
  )
}

const TITLE =
  "line-clamp-2 text-[14px] font-bold leading-[1.35] text-foreground [overflow-wrap:anywhere] before:absolute before:inset-0 group-hover:underline group-hover:underline-offset-[3px] lg:text-[15px]"

export function ListingPoster({
  item,
  now,
  fill = false,
  square = false,
  eager = false,
}: {
  item: Listing
  now: number
  /** In a grid: take the column's width, not the shelf's. */
  fill?: boolean
  /** Every kind the same shape, for a shelf that mixes them. */
  square?: boolean
  eager?: boolean
}) {
  const { kind, ref, link, from } = useListing(item)
  const price = useListingPrice(item as Parameters<typeof useListingPrice>[0])
  const place = kind === "resource" ? resourceKind(item as ResourceLike) : cardLocationLine(item)
  const event = kind === "event" && !square
  // Known only from the list it is in: no counts and no date to show.
  const partial = item.partial === true
  const pay = kind === "job" || kind === "opportunity" ? price.primary : null

  const words: ReactNode = (
    <div className="min-w-0 flex-1">
      <Link {...link} className={TITLE}>
        {item.title || "Untitled"}
      </Link>
      {from ? <p className="mt-[3px] truncate text-[12.5px] text-muted-foreground">{from}</p> : null}
      {place || pay ? (
        <p className="truncate text-[12.5px] text-muted-foreground">
          {pay ? <span className="font-bold text-foreground">{pay}</span> : null}
          {pay && place ? " · " : null}
          {place}
        </p>
      ) : null}
      {partial ? null : <Counts item={item} className="mt-1.5" />}
    </div>
  )

  return (
    <article
      ref={ref}
      data-feed-card={item._id}
      data-poster
      className={cn("group relative", fill ? "min-w-0" : cn("shrink-0 snap-start", event ? "w-[232px] md:w-[272px] xl:w-[312px]" : "w-[148px] md:w-[176px] xl:w-[204px]"))}
    >
      <div className={cn("relative isolate overflow-hidden rounded-up-lg bg-up-navy", event ? "aspect-[232/132]" : square || kind === "resource" ? "aspect-square" : "aspect-[148/186]")}>
        <ListingPicture item={item} width={event ? 312 : 204} height={event ? 178 : square || kind === "resource" ? 204 : 256} eager={eager} />
        {event || partial ? null : <Tag item={item} now={now} />}
        {partial ? null : <SeenPill item={item} className="absolute bottom-2 left-2" />}
      </div>
      {event ? (
        <div className="mt-[9px] flex gap-2.5">
          <DateBlock item={item} />
          {words}
        </div>
      ) : (
        <div className="mt-2">{words}</div>
      )}
    </article>
  )
}

/** The extreme promotion: the whole width, always first, all five counts. */
export function LeadPromotion({ item, now }: { item: Listing; now: number }) {
  const { kind, ref, link, from } = useListing(item)
  return (
    <article
      ref={ref}
      data-feed-card={item._id}
      data-poster
      className="group relative isolate overflow-hidden rounded-up-xl bg-up-navy text-[#FBFAF7] md:grid md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]"
    >
      <div className="relative aspect-[343/180] md:order-2 md:aspect-auto md:min-h-[280px] lg:min-h-[320px]">
        <ListingPicture item={item} width={720} height={400} eager />
        <Tag item={item} now={now} />
      </div>
      <div className="px-4 pb-[17px] pt-[13px] md:flex md:flex-col md:justify-center md:p-8 lg:p-10">
        <h2 className="font-display text-[17px] font-bold leading-[1.28] md:text-[24px] lg:text-[28px]">
          <Link {...link} className="before:absolute before:inset-0 before:z-[1]">
            {item.title}
          </Link>
        </h2>
        <p className="mt-1.5 truncate text-[13px] opacity-80 md:text-[15px]">{from}</p>
        <div className="mt-3.5 flex flex-wrap items-center gap-3 md:mt-5">
          <SeenPill item={item} />
          <Counts item={item} className="gap-x-3 text-[13.5px] text-[#FBFAF7]" />
        </div>
        <span
          aria-hidden
          className="mt-6 hidden h-11 w-fit items-center gap-2 rounded-full bg-up-orange px-5 text-[15px] font-bold text-[#0B1233] md:inline-flex"
        >
          See the {kind}
          <RiArrowRightLine className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  )
}

export function PosterSkeleton({ event = false, square = false, fill = false }: { event?: boolean; square?: boolean; fill?: boolean }) {
  return (
    <div className={cn("animate-pulse", fill ? "min-w-0" : cn("shrink-0", event ? "w-[232px] md:w-[272px] xl:w-[312px]" : "w-[148px] md:w-[176px] xl:w-[204px]"))}>
      <div className={cn("rounded-up-lg bg-up-fill", event ? "aspect-[232/132]" : square ? "aspect-square" : "aspect-[148/186]")} />
      <div className="mt-2.5 h-3.5 w-4/5 rounded-full bg-up-fill" />
      <div className="mt-2 h-3 w-1/2 rounded-full bg-up-fill" />
    </div>
  )
}
