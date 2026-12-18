"use client"

/**
 * Pending playlist invitations, shown at the top of /playlists (any tab).
 *
 * Accept opens the playlist straight away. Where it lives afterwards depends on the
 * role you were invited with: an editor finds it in Mine, a viewer in Saved (the
 * backend saves it on accept). The invite notice links here with ?invite=<id>,
 * which highlights that card.
 */

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { RiCheckLine, RiCloseLine, RiEyeLine, RiLoader4Line, RiMailOpenLine, RiPencilLine } from "react-icons/ri"
import { usePlaylist, type PlaylistInvitation } from "@/contexts/playlist-context"
import { cn } from "@/lib/utils"

export default function PlaylistInvitations({ highlight }: { highlight?: string | null }) {
  const router = useRouter()
  const { invitations, acceptInvitation, declineInvitation } = usePlaylist()
  const [busy, setBusy] = useState<{ id: string; action: "accept" | "decline" } | null>(null)

  if (!invitations.length) return null

  const accept = async (inv: PlaylistInvitation) => {
    setBusy({ id: inv._id, action: "accept" })
    try {
      const { playlistId, role } = await acceptInvitation(String(inv.playlistId))
      toast.success(role === "viewer" ? "Joined. It's in your Saved playlists." : "Joined. It's in your Mine playlists.")
      router.push(`/playlists/${playlistId}`)
    } catch (err) {
      toast.error((err as Error).message || "Couldn't accept the invitation")
      setBusy(null)
    }
  }

  const decline = async (inv: PlaylistInvitation) => {
    setBusy({ id: inv._id, action: "decline" })
    try {
      await declineInvitation(String(inv.playlistId))
      toast.success("Invitation declined")
    } catch (err) {
      toast.error((err as Error).message || "Couldn't decline the invitation")
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Playlist invitations" className="mb-5">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-up-orange-ink">
        {invitations.length === 1 ? "1 invitation" : `${invitations.length} invitations`}
      </p>
      <h2 className="mb-3 font-display text-xl font-bold text-foreground">You&apos;re invited</h2>
      <ul className="space-y-2.5">
        {invitations.map((inv) => {
          const editor = inv.role === "editor"
          const from = inv.invitedBy?.firstName || inv.invitedBy?.email || "Someone"
          const isBusy = busy?.id === inv._id
          const highlighted = !!highlight && String(inv.playlistId) === highlight
          return (
            <li
              key={inv._id}
              className={cn(
                "rounded-up-xl border bg-card p-4 transition-colors",
                highlighted ? "border-up-orange ring-1 ring-up-orange" : "border-border",
                isBusy && "opacity-70",
              )}
            >
              <div className="flex gap-3.5">
                <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-up-md bg-up-orange-tint text-up-orange-ink">
                  <RiMailOpenLine className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[15px] font-bold leading-snug text-foreground">{inv.playlistName}</p>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">From {from}</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-up-fill px-2.5 py-1 text-[12px] font-semibold text-foreground">
                    {editor ? <RiPencilLine className="h-3.5 w-3.5" aria-hidden /> : <RiEyeLine className="h-3.5 w-3.5" aria-hidden />}
                    {editor ? "Editor · lands in Mine" : "Viewer · lands in Saved"}
                  </p>
                </div>
              </div>
              <div className="mt-3.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => void accept(inv)}
                  disabled={!!busy}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-up-orange text-[15px] font-bold text-[#0B1233] transition hover:brightness-105 disabled:opacity-50"
                >
                  {isBusy && busy?.action === "accept" ? <RiLoader4Line className="h-4 w-4 animate-spin" aria-hidden /> : <RiCheckLine className="h-4 w-4" aria-hidden />}
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => void decline(inv)}
                  disabled={!!busy}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-border px-5 text-[15px] font-semibold text-foreground transition-colors hover:bg-up-fill disabled:opacity-50"
                >
                  {isBusy && busy?.action === "decline" ? <RiLoader4Line className="h-4 w-4 animate-spin" aria-hidden /> : <RiCloseLine className="h-4 w-4" aria-hidden />}
                  Decline
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
