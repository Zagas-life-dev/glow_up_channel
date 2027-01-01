"use client"

/** The shelves on a profile that are not playlists: saved listings, and gifts from UP. */

import Link from "next/link"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { RiArrowLeftLine, RiBookmarkFill, RiGiftFill, RiGiftLine } from "react-icons/ri"
import { ListingPoster, PosterSkeleton } from "@/components/feed/listing-poster"
import { BLEED, NO_BAR, Row, ShelfHead } from "@/components/feed/shelf-parts"
import type { Listing } from "@/lib/feed-shelves"
import { fetchGifts, primeGift } from "@/lib/gifts/api"
import { giftHref } from "@/lib/gifts/routes"
import type { Gift } from "@/lib/gifts/types"
import { sizedImage } from "@/lib/images/cloudinary"
import { cn } from "@/lib/utils"

/** How many a shelf shows before "See all". */
const ON_SHELF = 12

/** A shelf's name when there is nothing more to open. */
export function PlainHead({ icon, title, count }: { icon: ReactNode; title: string; count?: number }) {
  return (
    <div className="mb-1.5 flex min-h-11 items-center gap-2.5">
      <span className="shrink-0 text-up-orange-ink [&>svg]:h-5 [&>svg]:w-5">{icon}</span>
      <h2 className="min-w-0 font-display text-[16.5px] font-bold leading-tight text-foreground md:text-[21px]">{title}</h2>
      {count === undefined ? null : <span className="ml-auto text-[13.5px] font-bold tabular-nums text-muted-foreground">{count.toLocaleString("en-US")}</span>}
    </div>
  )
}

/** A shelf of listings, all one shape. `listings` is null while they load. Without `onOpen` this row is all there is. */
export function ListingShelf({
  icon,
  title,
  total = 6,
  listings,
  now,
  onOpen,
}: {
  icon: ReactNode
  title: string
  total?: number
  listings: Listing[] | null
  now: number
  onOpen?: () => void
}) {
  return (
    <section aria-busy={listings === null}>
      {onOpen ? <ShelfHead icon={icon} title={title} total={total} onOpen={onOpen} /> : <PlainHead icon={icon} title={title} />}
      <Row label={title}>
        {listings === null
          ? Array.from({ length: Math.min(6, Math.max(1, total)) }, (_, i) => <PosterSkeleton key={i} square />)
          : listings.slice(0, ON_SHELF).map((item) => <ListingPoster key={item._id} item={item} now={now} square />)}
      </Row>
    </section>
  )
}

/** Nothing on this shelf yet: say what puts something there. */
export function EmptyShelf({ icon, title, body, href, action }: { icon: ReactNode; title: string; body: string; href: string; action: string }) {
  return (
    <section>
      <PlainHead icon={icon} title={title} />
      <Link href={href} className="flex min-h-[92px] items-center gap-4 rounded-up-xl border-[1.5px] border-dashed border-border px-4 py-4 transition-colors hover:border-up-orange">
        <span className="min-w-0 flex-1 text-[14.5px] leading-snug text-muted-foreground">{body}</span>
        <span className="shrink-0 rounded-full bg-up-orange px-4 py-3 text-[14px] font-bold leading-none text-[#0B1233]">{action}</span>
      </Link>
    </section>
  )
}

function GiftTile({ gift }: { gift: Gift }) {
  const [gone, setGone] = useState(false)
  const image = gift.image || gift.listing?.image
  return (
    <Link href={giftHref(gift._id)} onClick={() => primeGift(gift)} className="group w-[148px] shrink-0 snap-start md:w-[176px] xl:w-[204px]">
      <span className="relative block aspect-square overflow-hidden rounded-up-lg bg-up-navy">
        {image && !gone ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sizedImage(image, 204)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setGone(true)} className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full place-items-center text-up-orange">
            <RiGiftFill className="h-12 w-12" aria-hidden />
          </span>
        )}
        {gift.isNew ? <span className="absolute bottom-2 left-2 rounded-full bg-up-orange px-[9px] py-[5px] text-[12px] font-bold leading-none text-[#0B1233]">New</span> : null}
      </span>
      <span className="mt-2 line-clamp-2 text-[14px] font-bold leading-[1.35] text-foreground [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-[3px] lg:text-[15px]">{gift.title}</span>
      <span className="mt-[3px] block truncate text-[12.5px] text-muted-foreground">{gift.listing?.provider || gift.category}</span>
    </Link>
  )
}

/** Gifts from UP. Not there at all when there are none, or while they load. */
export function GiftShelf({ onOpen, className }: { onOpen: () => void; className?: string }) {
  const [gifts, setGifts] = useState<{ list: Gift[]; total: number } | null>(null)
  useEffect(() => {
    let live = true
    fetchGifts(1, ON_SHELF)
      .then((page) => live && page && setGifts({ list: page.gifts, total: page.pagination.total }))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  if (!gifts || gifts.list.length === 0) return null
  return (
    <section className={className}>
      <ShelfHead icon={<RiGiftLine aria-hidden />} title="Gifts from UP" total={gifts.total} onOpen={onOpen} />
      <Row label="Gifts from UP">
        {gifts.list.map((gift) => (
          <GiftTile key={gift._id} gift={gift} />
        ))}
      </Row>
    </section>
  )
}

/** The top of one opened shelf. */
export function OpenedHead({ title, line, onBack, children }: { title: string; line?: string; onBack: () => void; children?: ReactNode }) {
  return (
    <div data-no-season-corner="" className={cn(BLEED, "sticky top-0 z-30 mb-3 flex min-h-16 items-center gap-3 bg-up-bar py-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] backdrop-blur-xl")}>
      <button type="button" onClick={onBack} aria-label="Back to your profile" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-up-fill text-foreground hover:bg-up-orange-tint">
        <RiArrowLeftLine className="h-[21px] w-[21px]" aria-hidden />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-[19px] font-bold leading-tight text-foreground md:text-[24px]">{title}</h1>
        {line ? <p className="truncate text-[13px] tabular-nums text-muted-foreground">{line}</p> : null}
      </div>
      {children}
    </div>
  )
}

const KINDS: [type: string, label: string][] = [
  ["opportunity", "Opportunities"],
  ["job", "Jobs"],
  ["event", "Events"],
  ["resource", "Resources"],
]

/** Everything saved, soonest to close first. */
export function SavedAll({ listings, now, listHref, onBack }: { listings: Listing[] | null; now: number; listHref: string; onBack: () => void }) {
  const [kind, setKind] = useState("")
  const kinds = useMemo(() => KINDS.map(([type, label]) => ({ type, label, count: (listings ?? []).filter((item) => item.type === type).length })).filter((row) => row.count > 0), [listings])
  const shown = kind ? (listings ?? []).filter((item) => item.type === kind) : (listings ?? [])
  const grid = "grid grid-cols-2 gap-x-3 gap-y-6 min-[520px]:grid-cols-3 md:grid-cols-4 md:gap-x-4 xl:grid-cols-5 2xl:grid-cols-6"
  return (
    <div>
      <OpenedHead title="Saved" line={listings ? `${listings.length.toLocaleString("en-US")} saved, closing first` : undefined} onBack={onBack}>
        <Link href={listHref} className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-up-fill px-4 text-[13.5px] font-bold text-foreground hover:bg-up-orange-tint">
          Edit list
        </Link>
      </OpenedHead>
      {kinds.length > 1 ? (
        <div className={cn(BLEED, NO_BAR, "mb-4 flex gap-1.5 overflow-x-auto")} role="group" aria-label="Kind">
          {[{ type: "", label: "All", count: listings?.length ?? 0 }, ...kinds].map(({ type, label, count }) => (
            <button
              key={label}
              type="button"
              aria-pressed={kind === type}
              onClick={() => setKind(type)}
              className={cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition-colors", kind === type ? "bg-up-solid text-up-on-solid" : "bg-up-fill text-foreground hover:bg-up-orange-tint")}
            >
              {label}
              <span className="text-[12px] font-semibold tabular-nums opacity-70">{count}</span>
            </button>
          ))}
        </div>
      ) : null}
      {listings === null ? (
        <div className={grid} aria-busy="true" aria-label="Loading what you saved">
          {Array.from({ length: 8 }, (_, i) => (
            <PosterSkeleton key={i} square fill />
          ))}
        </div>
      ) : shown.length > 0 ? (
        <div className={grid}>
          {shown.map((item) => (
            <ListingPoster key={item._id} item={item} now={now} square fill />
          ))}
        </div>
      ) : (
        <p className="py-14 text-center text-[15px] text-muted-foreground">
          <RiBookmarkFill className="mx-auto mb-3 h-8 w-8 text-up-orange-ink" aria-hidden />
          Nothing saved yet. Tap the bookmark on any listing and it will be here.
        </p>
      )}
    </div>
  )
}
