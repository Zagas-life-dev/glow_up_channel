"use client"

/**
 * The page of one opportunity, job, event or resource.
 *
 * The picture takes about 30% of the screen and the words slide up over it. In this order,
 * on every kind: what it is, three facts, Save and Remind me with how many people did each,
 * whether it fits you, then drawers (one open at a time), then what to look at next.
 * On phones the way out ("Apply on ...") is always pinned above the tab bar; from `lg` it
 * sits in a rail beside the read.
 */

import type { ReactNode } from "react"
import Link from "next/link"
import { RiArrowRightLine, RiFlag2Line, RiShakeHandsLine } from "react-icons/ri"
import { reportListingHref, type ListingKind } from "@/lib/feedback"
import type { FactBox } from "@/lib/content-detail/facts"
import { cn } from "@/lib/utils"

const PATH: Record<ListingKind, string> = { opportunity: "/opportunities/", job: "/jobs/", event: "/events/", resource: "/resources/" }

export function FactBoxes({ facts }: { facts: FactBox[] }) {
  if (facts.length === 0) return null
  return (
    <dl className="grid auto-cols-fr grid-flow-col gap-2 lg:max-w-xl">
      {facts.map((fact) => (
        <div key={fact.label} className={cn("min-w-0 rounded-[18px] px-3 py-3 max-[429px]:px-2.5", fact.hot ? "bg-up-orange text-[#0B1233]" : "bg-up-fill text-foreground")}>
          <dt className={cn("text-[12.5px] font-bold leading-tight", fact.hot ? null : "text-muted-foreground")}>{fact.label}</dt>
          {/* Counted against today, which can move between the cached server render and now. */}
          <dd suppressHydrationWarning className="mt-1.5 text-[16px] max-[429px]:text-[14px] font-extrabold leading-[1.2] [overflow-wrap:anywhere]">
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** In the page, and on PC again under the playlists in the rail. */
function WorkWithUsBox({ kind }: { kind: ListingKind }) {
  return (
    <Link
      href="/work-with-us"
      className="group flex min-h-[72px] shrink-0 items-center gap-3.5 rounded-up-xl bg-up-orange p-4 text-[#0B1233] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#0B1233] text-up-orange">
        <RiShakeHandsLine className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[15.5px] font-bold leading-tight">Your {kind} could be here</span>
        <span className="mt-0.5 block text-[13.5px] font-bold">Work with us</span>
      </span>
      <RiArrowRightLine className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
    </Link>
  )
}

export interface ListingPageProps {
  kind: ListingKind
  id: string
  /** `<ListingHero />`, or a book's pages. */
  hero: ReactNode
  title: string
  /** Who it is from, e.g. "Vital Impacts". */
  subtitle?: ReactNode
  /** A company's logo, beside its name. */
  logo?: ReactNode
  facts: FactBox[]
  /** One line under the facts for a date that does not fit in them ("Registration closes tomorrow"). */
  factsNote?: ReactNode
  /** Save, Remind me and the counts: `<EngagementActions variant="panel" />`. */
  engagement: ReactNode
  /** The primary button. Rendered in the desktop rail and in the phone bar. */
  action: ReactNode
  /** Under the rail's button, e.g. "Closes in 3 days, on Jan 3, 2027". */
  actionNote?: ReactNode
  /** Set false when `action` is only a sentence ("No application link yet"): it is then shown in the page. */
  showActionBar?: boolean
  /** The playlists it is in: `<ListingPlaylists />`. PC only. */
  playlists?: ReactNode
  /** "Can you apply?" and the drawers. */
  children: ReactNode
  /** After the drawers: Recommended, then more like this. */
  next?: ReactNode
  /** Share on WhatsApp, X and Telegram. */
  channels?: ReactNode
  /** Modals and overlays, outside the layout. */
  overlays?: ReactNode
}

export function ListingPage({
  kind,
  id,
  hero,
  title,
  subtitle,
  logo,
  facts,
  factsNote,
  engagement,
  action,
  actionNote,
  showActionBar = true,
  playlists,
  children,
  next,
  channels,
  overlays,
}: ListingPageProps) {
  return (
    <div className="min-h-screen bg-page pb-12">
      <div className="mx-auto w-full lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8 lg:px-8 lg:pt-8">
        <div className="min-w-0">
          {hero}

          <main className="relative z-[1] -mt-6 rounded-t-[1.75rem] bg-page pt-5 lg:mt-6 lg:rounded-up-xl lg:border lg:border-border lg:bg-card lg:p-8">
            <div className="mx-auto w-full max-w-[680px] space-y-7 px-4 lg:mx-0 lg:max-w-none lg:px-0">
              <div>
                <h1 className="text-balance font-display text-[21px] font-bold leading-[1.24] text-foreground [overflow-wrap:anywhere] lg:text-[30px] lg:leading-[1.2]">{title}</h1>
                {subtitle || logo ? (
                  <div className="mt-2 flex items-center gap-2.5">
                    {logo}
                    {subtitle ? <p className="min-w-0 text-[14.5px] leading-snug text-muted-foreground lg:text-[15px]">{subtitle}</p> : null}
                  </div>
                ) : null}
                <div className="mt-4">
                  <FactBoxes facts={facts} />
                  {factsNote ? <p className="mt-2.5">{factsNote}</p> : null}
                </div>
                <div className="mt-4">{engagement}</div>
                {showActionBar ? null : <div className="lg:hidden">{action}</div>}
              </div>

              {children}
              {next}

              <WorkWithUsBox kind={kind} />

              <div className="border-t border-border pt-4">
                {channels}
                {/* Talk to UP: a quiet way to flag a dead link, a closed listing or a scam. */}
                <Link
                  href={reportListingHref(kind, id, `${PATH[kind]}${id}`)}
                  className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
                >
                  <RiFlag2Line className="h-4 w-4" aria-hidden />
                  Report this listing
                </Link>
              </div>
            </div>
          </main>
        </div>

        {/* As tall as the page (self-stretch), or the card has no room to stick and the
            button scrolls away. A long list of playlists scrolls inside the card. */}
        <aside className="hidden self-stretch lg:block">
          <div className="sticky top-8 flex max-h-[calc(100dvh-4rem)] flex-col gap-3">
            <div className="flex min-h-0 flex-col gap-3 rounded-up-xl border border-border bg-card p-5">
              <div className="shrink-0">{action}</div>
              {actionNote ? <p className="shrink-0 pt-1 text-center text-[13px] text-muted-foreground">{actionNote}</p> : null}
              {playlists ? <div className="min-h-0 overflow-y-auto overflow-x-hidden empty:hidden">{playlists}</div> : null}
            </div>
            <WorkWithUsBox kind={kind} />
          </div>
        </aside>
      </div>

      {showActionBar ? (
        // Fixed just above the tab bar (app-bottom-nav: 3.5rem of tabs, its border and padding).
        <div
          data-testid="listing-action-bar"
          // The gift box moves out of its way (components/seasonal/advent-calendar.tsx).
          data-action-bar
          className="stays-put fixed inset-x-0 bottom-[calc(3.5rem+1px+max(0.25rem,env(safe-area-inset-bottom)))] z-40 border-t border-border bg-up-bar backdrop-blur-md lg:hidden"
        >
          <div className="mx-auto max-w-[680px] px-4 py-2">{action}</div>
        </div>
      ) : null}

      {overlays}
    </div>
  )
}

export default ListingPage
