"use client"

/** "Share my card": the card as a picture to post, with a link to the profile. */

import { useEffect, useRef, useState } from "react"
import { RiDownload2Line, RiLinkM, RiShareForwardLine } from "react-icons/ri"
import { toast } from "sonner"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { drawCardPicture, type CardPicture } from "@/lib/profile/card-image"
import { createShareLink } from "@/lib/share-links"
import { noteTapResponse } from "@/lib/tap-response"
import { cn } from "@/lib/utils"

const BUTTON = "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-5 text-[14.5px] font-bold transition-transform active:scale-[0.98] disabled:opacity-45"

export function ShareCardSheet({ open, onClose, card, path }: { open: boolean; onClose: () => void; card: CardPicture; path: string }) {
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null)
  const [failed, setFailed] = useState(false)
  const latest = useRef(card)
  latest.current = card

  // Made when the sheet opens, so Share itself never waits: a phone only opens its share
  // sheet straight after a tap.
  useEffect(() => {
    if (!open) return
    let live = true
    let url = ""
    setFailed(false)
    drawCardPicture(latest.current)
      .then((blob) => {
        if (!live) return
        url = URL.createObjectURL(blob)
        setPicture({ file: new File([blob], "my-up-card.png", { type: "image/png" }), url })
      })
      .catch(() => live && setFailed(true))
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
      setPicture(null)
    }
  }, [open])

  const canShare = Boolean(picture && typeof navigator !== "undefined" && navigator.canShare?.({ files: [picture.file] }))
  const link = (channel: "native" | "copy") => createShareLink({ path, contentType: "page", contentId: path, channel })
  const share = async () => {
    if (!picture) return
    noteTapResponse()
    try {
      // The link goes in the words: many apps drop a separate one when there is a picture.
      await navigator.share({ files: [picture.file], text: `My card on UP\n${link("native")}` })
      onClose()
    } catch (error) {
      if ((error as { name?: string } | null)?.name !== "AbortError") toast.error("Could not open sharing. Save the picture instead.")
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link("copy"))
      toast.success("Link copied")
    } catch {
      toast.error("Could not copy the link")
    }
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-xl overflow-y-auto px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 sm:px-6">
        <SheetHeader>
          <SheetTitle>Share your card</SheetTitle>
          <SheetDescription>Post it anywhere. This is exactly what people will see.</SheetDescription>
        </SheetHeader>
        <div className="mx-auto mt-4 aspect-[4/5] w-[min(100%,calc(52dvh*0.8))] overflow-hidden rounded-up-xl bg-up-navy">
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={picture.url} alt="Your UP card" className="h-full w-full object-cover" />
          ) : (
            <p className={cn("grid h-full place-items-center px-6 text-center text-[14px] font-bold text-[#FBFAF7]", !failed && "animate-pulse")} role="status">
              {failed ? "The picture could not be made. You can still copy the link." : "Making your picture…"}
            </p>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {canShare ? (
            <button type="button" onClick={() => void share()} className={cn(BUTTON, "col-span-2 bg-up-orange text-[#0B1233]")}>
              <RiShareForwardLine className="h-5 w-5" aria-hidden />
              Share
            </button>
          ) : null}
          <a
            href={picture?.url}
            download="my-up-card.png"
            aria-disabled={!picture}
            className={cn(BUTTON, canShare ? "bg-up-fill text-foreground" : "bg-up-orange text-[#0B1233]", !picture && "pointer-events-none opacity-45")}
          >
            <RiDownload2Line className="h-5 w-5" aria-hidden />
            Save picture
          </a>
          <button type="button" onClick={() => void copy()} className={cn(BUTTON, "bg-up-fill text-foreground")}>
            <RiLinkM className="h-5 w-5" aria-hidden />
            Copy link
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
