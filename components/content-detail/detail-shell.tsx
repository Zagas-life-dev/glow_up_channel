"use client"

/**
 * The page frame shared by opportunity, event, job and resource detail pages.
 *
 * Two layouts in one component, which is the point: on phones the light panel
 * curls over the hero and the call to action sits in a bar pinned to the
 * bottom; from `lg` it becomes a two-column read with the action parked in a
 * sticky rail. Both keep the action reachable without hunting for it, which is
 * the only thing these pages exist to do.
 */

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { RiFlag2Line } from "react-icons/ri"
import { reportListingHref, type ListingKind } from "@/lib/feedback"
import { cn } from "@/lib/utils"


const LISTING_PATH: Record<ListingKind, string> = { opportunity: "/opportunities/", job: "/jobs/", event: "/events/", resource: "/resources/" }

export interface ContentDetailShellProps {
  /** A `<DetailHero />`. */
  hero: ReactNode
  /** The article body. */
  children: ReactNode
  /**
   * The primary outbound button. Rendered three times — once inside the
   * article (above the body on phones, below it from `lg`), once in the desktop
   * rail and once in the phone bar — because a single element cannot be in
   * several places, and duplicating the node is cheaper than a portal.
   */
  action?: ReactNode
  /**
   * Set false to drop the in-article copy of the action, leaving only the rail
   * and the phone bar.
   */
  showInlineAction?: boolean
  /** Square button beside the action, e.g. add to playlist. */
  secondaryAction?: ReactNode
  /**
   * The playlists this listing is in, with the add button, e.g. `<ListingPlaylists />`.
   * Replaces the rail's "save it to a playlist" caption, and shows after the read on phones.
   */
  playlists?: ReactNode
  /** Caption under the rail action, e.g. "Closes 12 Sep". */
  actionNote?: ReactNode
  /** Extra cards below the action in the desktop rail. */
  rail?: ReactNode
  /** Modals and overlays, rendered outside the layout flow. */
  overlays?: ReactNode
  /**
   * Save, reminder and the public counts, right under the action. Passing it turns
   * on the listing-page layout: one action on screen at a time. The phone bar waits
   * until the action in the article is out of view, and the article does not repeat
   * the action the desktop rail already holds.
   */
  engagement?: ReactNode
  /** Set false when `action` is only a note ("No application link yet"): no phone bar for it. */
  showActionBar?: boolean
  /** The listing, for the "Report this listing" link at the end of the read. */
  report?: { contentType: ListingKind; contentId: string }
}

export function ContentDetailShell({
  hero,
  children,
  action,
  secondaryAction,
  playlists,
  actionNote,
  rail,
  overlays,
  report,
  engagement,
  showActionBar = true,
  showInlineAction = true,
}: ContentDetailShellProps) {
  const hasActionBar = Boolean(action || secondaryAction)
  const hasInlineAction = Boolean(action) && showInlineAction
  const oneAction = Boolean(engagement)

  // Listing pages: is the article's own action out of sight? Starts false, so the
  // bar never flashes in over a page that opens with the action already showing.
  const inlineActionRef = useRef<HTMLDivElement>(null)
  const [actionOutOfView, setActionOutOfView] = useState(false)
  useEffect(() => {
    const el = inlineActionRef.current
    if (!oneAction || !el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      ([entry]) => setActionOutOfView(!entry.isIntersecting),
      // The bottom 64px sit behind the tab bar.
      { rootMargin: "0px 0px -64px 0px" },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [oneAction])

  return (
    <div className={cn("min-h-screen bg-page lg:pb-12", oneAction ? "pb-40" : "pb-24")}>
      <div className="mx-auto w-full lg:max-w-6xl lg:px-8 lg:pt-8">
        {hero}

        <div className="relative -mt-5 rounded-t-[1.75rem] bg-page pt-6 lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8 lg:rounded-none lg:bg-transparent lg:pt-0">
          <main className="mx-auto w-full max-w-[680px] space-y-7 px-5 lg:mx-0 lg:max-w-none lg:rounded-up-xl lg:border lg:border-border lg:bg-card lg:p-8">
            {/* Phones get the action before the read: the pinned bottom bar can sit under
                browser chrome or a keyboard, so the exit is offered where the eye already is. */}
            {hasInlineAction && (
              <div ref={inlineActionRef} className="space-y-2 lg:hidden">
                {action}
                {actionNote && (
                  <p className="text-center text-[13px] text-muted-foreground">{actionNote}</p>
                )}
              </div>
            )}

            {/* From lg it is the first thing shown; the hidden phone action above must not add a gap. */}
            {engagement && <div className="lg:!mt-0">{engagement}</div>}

            {/* Guests read the whole listing; only Apply asks them to sign up. */}
            {children}

            {/* Phones: the playlists it is in, after the read. Collapses when there is nothing to show. */}
            {playlists && (
              <div className="rounded-up-xl border border-border bg-card p-4 empty:hidden lg:hidden">
                {playlists}
              </div>
            )}

            {/* Desktop gets it after the read instead. The rail already holds the action level
                with the top of the article, so repeating it there is noise — the useful place
                is the end of the page, where someone who has finished reading lands. */}
            {hasInlineAction && !oneAction && (
              <div className="hidden space-y-2 lg:block lg:max-w-sm">
                {action}
                {actionNote && <p className="text-[13px] text-muted-foreground">{actionNote}</p>}
              </div>
            )}

            {/* Talk to UP: a quiet way to flag a dead link, a closed listing or a scam. */}
            {report && (
              <div className="border-t border-border pt-4">
                <Link
                  href={reportListingHref(report.contentType, report.contentId, `${LISTING_PATH[report.contentType]}${report.contentId}`)}
                  className="inline-flex min-h-10 items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
                >
                  <RiFlag2Line className="h-4 w-4" aria-hidden />
                  Report this listing
                </Link>
              </div>
            )}
          </main>

          {/* Desktop rail: the action stays in view while the body scrolls. */}
          {(hasActionBar || rail) && (
            <aside className="hidden lg:block">
              <div className="sticky top-8 space-y-6">
                {hasActionBar && (
                  <div className="space-y-3 rounded-up-xl border border-border bg-card p-5">
                    {action}
                    {playlists ? (
                      playlists
                    ) : secondaryAction && (
                      <div className="flex items-center gap-3">
                        {secondaryAction}
                        <p className="text-[13px] leading-snug text-muted-foreground">
                          Save it to a playlist to come back to it.
                        </p>
                      </div>
                    )}
                    {actionNote && (
                      <p className="pt-1 text-center text-[13px] text-muted-foreground">
                        {actionNote}
                      </p>
                    )}
                  </div>
                )}
                {rail}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Phone and tablet action bar */}
      {oneAction && action && showActionBar && actionOutOfView ? (
        // Fixed just above the tab bar (app-bottom-nav: 3.5rem of tabs, its border and padding).
        <div
          data-testid="listing-action-bar"
          className="fixed inset-x-0 bottom-[calc(3.5rem+1px+max(0.25rem,env(safe-area-inset-bottom)))] z-40 border-t border-border bg-up-bar backdrop-blur-md duration-200 animate-in fade-in motion-reduce:animate-none lg:hidden"
        >
          <div className="mx-auto max-w-[680px] px-5 py-2.5">{action}</div>
        </div>
      ) : null}
      {hasActionBar && !oneAction && (
        <div className="sticky bottom-0 z-30 mt-6 border-t border-border bg-up-bar backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-[680px] items-center gap-3 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {secondaryAction}
            <div className="min-w-0 flex-1">{action}</div>
          </div>
        </div>
      )}

      {overlays}
    </div>
  )
}

export default ContentDetailShell
