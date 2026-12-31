"use client"

/**
 * The pieces every shelf page is built from: the feeds (shelf-feed.tsx) and Playlists
 * (components/playlists/playlist-shelves.tsx). One set, so the two always match.
 */

import { useEffect, useRef, useState, type ReactNode } from "react"
import { RiArrowLeftLine, RiArrowLeftSLine, RiArrowRightSLine } from "react-icons/ri"
import type { Category } from "@/lib/categories"
import { stockThumbUrl } from "@/lib/images/stock-thumb"
import { cn } from "@/lib/utils"

export const BLEED = "-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
export const NO_BAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
const CHIP = "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-bold transition-colors"

const shortLabel = (category: Category) => category.label.split(/,? & /)[0]

export function Chip({ category, count, on = false, onClick }: { category: Category; count: number; on?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(CHIP, on ? "bg-up-solid text-up-on-solid" : "bg-up-fill text-foreground hover:bg-up-orange-tint")}
    >
      {shortLabel(category)}
      <span className="text-[12px] font-semibold tabular-nums opacity-70">{count}</span>
    </button>
  )
}

/** A row that scrolls sideways. A mouse gets arrows. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null)
  const [ends, setEnds] = useState({ start: true, end: false })
  useEffect(() => {
    const el = row.current
    if (!el) return
    const measure = () =>
      setEnds((was) => {
        const start = el.scrollLeft < 8
        const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 8
        return was.start === start && was.end === end ? was : { start, end }
      })
    measure()
    el.addEventListener("scroll", measure, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => {
      el.removeEventListener("scroll", measure)
      observer.disconnect()
    }
  }, [])
  const go = (way: 1 | -1) => row.current?.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: "smooth" })
  const arrow = "absolute top-[84px] z-[2] hidden h-11 w-11 place-items-center rounded-full bg-card text-foreground shadow-up-pop transition-opacity hover:text-up-orange-ink [@media(hover:hover)]:lg:grid"
  return (
    <div className="relative">
      <div ref={row} className={cn(BLEED, NO_BAR, "flex snap-x snap-proximity scroll-pl-4 items-start gap-3 overflow-x-auto pb-1 md:gap-4 lg:scroll-pl-8")}>
        {children}
      </div>
      {!ends.start ? (
        <button type="button" onClick={() => go(-1)} aria-label={`Back in ${label}`} className={cn(arrow, "-left-4")}>
          <RiArrowLeftSLine className="h-6 w-6" aria-hidden />
        </button>
      ) : null}
      {!ends.end ? (
        <button type="button" onClick={() => go(1)} aria-label={`More in ${label}`} className={cn(arrow, "-right-4")}>
          <RiArrowRightSLine className="h-6 w-6" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}

/** A shelf's name, and the way into all of it. */
export function ShelfHead({ icon, title, total, onOpen }: { icon: ReactNode; title: string; total: number; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group/head mb-1.5 flex min-h-11 w-full items-center gap-2.5 text-left">
      <span className="shrink-0 text-up-orange-ink [&>svg]:h-5 [&>svg]:w-5">{icon}</span>
      <h2 className="min-w-0 font-display text-[16.5px] font-bold leading-tight text-foreground md:text-[21px]">{title}</h2>
      <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[13.5px] font-bold text-up-orange-ink group-hover/head:underline group-hover/head:underline-offset-[3px]">
        See all {total.toLocaleString("en-US")}
        <RiArrowRightSLine className="h-[17px] w-[17px]" aria-hidden />
      </span>
    </button>
  )
}

/** The big number beside each of the top ten. Place it with a padding-top. */
export function Rank({ n, className }: { n: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("-mr-2.5 shrink-0 self-start font-display text-[84px] font-extrabold leading-none tracking-[-0.06em] text-up-orange md:text-[104px]", className)}
    >
      {n}
    </span>
  )
}

/** The top of one opened shelf: a photo of its field, its name and its numbers. */
export function ShelfHero({
  title,
  line,
  photo,
  backLabel,
  onBack,
  className,
}: {
  title: string
  line: string
  photo: { url: string; credit: string }
  backLabel: string
  onBack: () => void
  className?: string
}) {
  return (
    <div className={cn(BLEED, "relative isolate mb-4 flex min-h-[176px] items-end overflow-hidden bg-up-navy pb-4 text-[#FBFAF7] md:min-h-[230px] md:pb-7", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={stockThumbUrl(photo.url, 1600, 640)} alt="" title={`Photo: ${photo.credit}`} className="absolute inset-0 -z-10 h-full w-full object-cover" />
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(rgba(11,18,51,0.35),rgba(11,18,51,0.94))]" />
      <button
        type="button"
        onClick={onBack}
        aria-label={backLabel}
        className="absolute left-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-[rgba(11,18,51,0.75)] hover:text-up-orange sm:left-6 lg:left-8"
      >
        <RiArrowLeftLine className="h-[21px] w-[21px]" aria-hidden />
      </button>
      <div>
        <h2 className="font-display text-[23px] font-bold leading-tight md:text-[34px]">{title}</h2>
        <p className="mt-1 text-[13.5px] tabular-nums opacity-85 md:text-[16px]">{line}</p>
      </div>
    </div>
  )
}

/** The order of a list, as a row of choices. */
export function SortChips<T extends string>({ options, sort, onSort }: { options: [T, string][]; sort: T; onSort: (sort: T) => void }) {
  return (
    <div className={cn(BLEED, NO_BAR, "mb-4 flex gap-1.5 overflow-x-auto")} role="group" aria-label="Order">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={sort === id}
          onClick={() => onSort(id)}
          className={cn(CHIP, "px-3", sort === id ? "bg-up-solid text-up-on-solid" : "bg-up-fill text-foreground hover:bg-up-orange-tint")}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
