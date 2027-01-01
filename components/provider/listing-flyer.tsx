"use client"

/**
 * The organiser nudge: ask publishers for their flyer.
 *
 * A listing with a real flyer gets the big feed banner, the listing page hero
 * and a better Story slide, and it ranks a little higher in Stories and emails
 * (listingPicks). So the posting form offers a flyer field, and the dashboard
 * asks again on live listings that have none.
 */

import { useRef, useState } from "react"
import { RiImageAddLine, RiLoader4Line, RiCheckLine, RiCloseLine } from "react-icons/ri"
import { toast } from "sonner"
import ApiClient from "@/lib/api-client"
import { IMAGE_TARGETS, prepareErrorMessage, prepareImageUpload } from "@/lib/images/compress-image"
import { cn } from "@/lib/utils"

export type FlyerKind = "opportunity" | "job" | "event"

export const FLYER_PITCH = "Listings with a flyer show big in the feed and Stories, and get picked more often."

/** Compress (kept whole, phone-sized), then upload. Returns the hosted URL. */
export async function uploadFlyer(kind: FlyerKind, id: string, file: File): Promise<string> {
  const target = IMAGE_TARGETS.listingFlyer
  const prepared = await prepareImageUpload(file, target)
  if (!prepared.ok) throw new Error(prepareErrorMessage(prepared, file, target))
  return ApiClient.uploadListingFlyer(kind, id, prepared.file)
}

/** The posting form's optional field. Holds the file; the form uploads it once the listing exists. */
export function FlyerPicker({ file, onChange, disabled }: { file: File | null; onChange: (f: File | null) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const preview = file ? URL.createObjectURL(file) : null
  return (
    <div className="rounded-up-lg border border-dashed border-border bg-up-fill/60 p-3.5">
      <div className="flex items-start gap-3">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-20 w-16 shrink-0 rounded-up-sm object-cover" onLoad={() => URL.revokeObjectURL(preview)} />
        ) : (
          <span className="grid h-20 w-16 shrink-0 place-items-center rounded-up-sm bg-card text-muted-foreground">
            <RiImageAddLine className="h-6 w-6" aria-hidden />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground">Your flyer or poster <span className="font-medium text-muted-foreground">(optional)</span></p>
          <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{FLYER_PITCH}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => input.current?.click()}
              className="h-9 rounded-full bg-card px-3.5 text-[13px] font-bold text-foreground shadow-[inset_0_0_0_1.5px_hsl(var(--border))] hover:shadow-[inset_0_0_0_1.5px_var(--up-border-hover)] disabled:opacity-60"
            >
              {file ? "Change flyer" : "Add a flyer"}
            </button>
            {file ? (
              <button type="button" disabled={disabled} onClick={() => onChange(null)} className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-muted-foreground hover:text-foreground">
                <RiCloseLine className="h-4 w-4" aria-hidden /> Remove
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null
          e.target.value = ""
          if (f && !f.type.startsWith("image/")) return toast.error("Choose an image (JPG, PNG or WebP)")
          onChange(f)
        }}
      />
    </div>
  )
}

/** The dashboard nudge on a listing without a flyer: one tap to add it. */
export function FlyerNudge({ kind, id, className, onAdded }: { kind: FlyerKind; id: string; className?: string; onAdded?: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<"idle" | "uploading" | "done">("idle")
  if (state === "done") {
    return (
      <p className={cn("inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-emerald-700 dark:text-emerald-400", className)}>
        <RiCheckLine className="h-4 w-4" aria-hidden /> Flyer added
      </p>
    )
  }
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-up-md bg-up-fill px-3 py-2", className)}>
      <RiImageAddLine className="h-4 w-4 shrink-0 text-up-orange-ink" aria-hidden />
      <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-muted-foreground">
        <b className="text-foreground">No flyer yet.</b> {FLYER_PITCH}
      </p>
      <button
        type="button"
        disabled={state === "uploading"}
        onClick={() => input.current?.click()}
        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-up-orange px-3 text-[12.5px] font-bold text-up-navy hover:brightness-105 disabled:opacity-70"
      >
        {state === "uploading" ? <RiLoader4Line className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
        {state === "uploading" ? "Uploading…" : "Add flyer"}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (!f) return
          setState("uploading")
          try {
            const url = await uploadFlyer(kind, id, f)
            setState("done")
            onAdded?.(url)
            toast.success("Flyer added. During a standard promotion, it shows once the promotion ends.")
          } catch (err) {
            setState("idle")
            toast.error(err instanceof Error ? err.message : "Could not upload the flyer")
          }
        }}
      />
    </div>
  )
}
