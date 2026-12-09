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

import type { ReactNode } from "react"

import { GuestReadGate, type GateKind } from "@/components/content-detail/guest-read-gate"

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
  /** Members-only listing: signed-out visitors get the first lines and a sign-up wall. */
  guestGate?: { kind: GateKind; id: string }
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
  showInlineAction = true,
  guestGate,
}: ContentDetailShellProps) {
  const hasActionBar = Boolean(action || secondaryAction)
  const hasInlineAction = Boolean(action) && showInlineAction

  return (
    <div className="min-h-screen bg-page pb-24 lg:pb-12">
      <div className="mx-auto w-full lg:max-w-6xl lg:px-8 lg:pt-8">
        {hero}

        <div className="relative -mt-5 rounded-t-[1.75rem] bg-page pt-6 lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8 lg:rounded-none lg:bg-transparent lg:pt-0">
          <main className="mx-auto w-full max-w-[680px] space-y-7 px-5 lg:mx-0 lg:max-w-none lg:rounded-up-xl lg:border lg:border-border lg:bg-card lg:p-8">
            {/* Phones get the action before the read: the pinned bottom bar can sit under
                browser chrome or a keyboard, so the exit is offered where the eye already is. */}
            {hasInlineAction && (
              <div className="space-y-2 lg:hidden">
                {action}
                {actionNote && (
                  <p className="text-center text-[13px] text-muted-foreground">{actionNote}</p>
                )}
              </div>
            )}

            {guestGate ? (
              <GuestReadGate kind={guestGate.kind} id={guestGate.id}>
                {children}
              </GuestReadGate>
            ) : (
              children
            )}

            {/* Phones: the playlists it is in, after the read. Collapses when there is nothing to show. */}
            {playlists && (
              <div className="rounded-up-xl border border-border bg-card p-4 empty:hidden lg:hidden">
                {playlists}
              </div>
            )}

            {/* Desktop gets it after the read instead. The rail already holds the action level
                with the top of the article, so repeating it there is noise — the useful place
                is the end of the page, where someone who has finished reading lands. */}
            {hasInlineAction && (
              <div className="hidden space-y-2 lg:block lg:max-w-sm">
                {action}
                {actionNote && <p className="text-[13px] text-muted-foreground">{actionNote}</p>}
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
      {hasActionBar && (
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
