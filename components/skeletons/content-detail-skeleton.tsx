"use client"

import { HERO_HEIGHT } from "@/components/content-detail/listing-hero"
import { cn } from "@/lib/utils"

/** The words of a listing page before they arrive: the boxes, the buttons and the first lines. */
export function ListingSheetSkeleton({ title, subtitle }: { title?: string; subtitle?: string | null }) {
  return (
    <div className="mx-auto w-full max-w-[680px] px-4 lg:mx-0 lg:max-w-none lg:px-0">
      {title ? (
        <>
          <p className="text-balance font-display text-[21px] font-bold leading-[1.24] text-foreground [overflow-wrap:anywhere] lg:text-[30px] lg:leading-[1.2]">{title}</p>
          {subtitle ? <p className="mt-1.5 truncate text-[14.5px] text-muted-foreground lg:text-[15px]">{subtitle}</p> : null}
        </>
      ) : (
        <>
          <div className="h-5 w-11/12 max-w-lg rounded-full bg-up-fill" />
          <div className="mt-2.5 h-5 w-3/5 max-w-sm rounded-full bg-up-fill" />
        </>
      )}
      <div className="mt-4 grid grid-cols-3 gap-2 lg:max-w-xl">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[66px] rounded-[18px] bg-up-fill" />
        ))}
      </div>
      <div className="mt-4 flex gap-2.5 lg:max-w-md">
        <div className="h-12 flex-1 rounded-full bg-up-fill" />
        <div className="h-12 flex-1 rounded-full bg-up-fill" />
      </div>
      <div className="mt-16 space-y-3">
        <div className="h-4 w-36 rounded-full bg-up-fill" />
        <div className="h-3 w-full rounded-full bg-up-hairline" />
        <div className="h-3 w-full rounded-full bg-up-hairline" />
        <div className="h-3 w-4/5 rounded-full bg-up-hairline" />
      </div>
    </div>
  )
}

/** Mirrors the listing page: the picture's place (so the page doesn't flash white, then dark), the words, the rail. */
export default function ContentDetailSkeleton() {
  return (
    <div className="min-h-screen bg-page pb-24 lg:pb-12" aria-busy="true" aria-label="Loading">
      <div className="mx-auto w-full lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8 lg:px-8 lg:pt-8">
        <div className="min-w-0">
          <div className={cn("w-full bg-[#0B1233] lg:rounded-[28px]", HERO_HEIGHT)} />
          <div className="relative -mt-6 animate-pulse rounded-t-[1.75rem] bg-page pt-5 motion-reduce:animate-none lg:mt-6 lg:rounded-up-xl lg:border lg:border-border lg:bg-card lg:p-8">
            <ListingSheetSkeleton />
          </div>
        </div>
        <div className="hidden animate-pulse rounded-up-xl border border-border bg-card p-5 motion-reduce:animate-none lg:block">
          <div className="h-14 w-full rounded-full bg-up-fill" />
          <div className="mx-auto mt-4 h-3 w-1/2 rounded-full bg-up-hairline" />
        </div>
      </div>
    </div>
  )
}
