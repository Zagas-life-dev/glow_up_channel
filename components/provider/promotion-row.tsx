"use client"

/**
 * One promotion, with the controls to change it.
 *
 * Until now a campaign was write-once: you chose a length when you started it
 * and the only way out was to cancel and start again — which throws away the
 * delivery history and, for an extreme campaign, re-rolls the announcement
 * schedule. Extending and trimming are the two things providers actually ask
 * for, and both are one operation on the end date.
 *
 * The control is expressed as **total days from the start**, not "add N more",
 * because that is the number the campaign is described by everywhere else on
 * the page. "30 days" means the campaign is thirty days long, whether it was
 * started yesterday or a fortnight ago; the "ends on" preview underneath makes
 * the consequence concrete before anything is saved.
 *
 * Trimming below what has already elapsed is a legitimate way to stop early
 * while keeping the record, so it is allowed and the button says what it will
 * do rather than silently completing the campaign.
 */

import { useRef, useState } from "react"
import { toast } from "sonner"
import {
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  Clock,
  ImagePlus,
  Loader2,
  Megaphone,
  Settings2,
  Target,
  X,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import ApiClient from "@/lib/api-client"
import { IMAGE_TARGETS, formatBytes, prepareErrorMessage, prepareFullPhoto, prepareImageUpload } from "@/lib/images/compress-image"
import { ImageCropDialog } from "@/components/image-crop-dialog"
import { announcementCount } from "@/lib/promotions/announcement"
import { cn } from "@/lib/utils"
import { statusToneClass } from "@/components/provider/provider-ui"

const DAY_MS = 24 * 60 * 60 * 1000
const MAX_DURATION = 365

/** Total-length presets. Not increments — see the header. */
const DURATION_PRESETS = [7, 14, 21, 30, 60, 90]

export interface PromotionRowData {
  _id: string
  contentId: string
  contentType: string
  packageType: string
  packageName?: string
  duration: number
  status: string
  createdAt: string
  startDate?: string
  endDate?: string
  remainingDays?: number
  /**
   * The span the extreme tier's announcement days are drawn from, pinned at
   * creation. Null on every other package, and absent on extreme campaigns
   * created before the field existed — `announcementCount` falls back to
   * `duration` for those, which is what they were already using.
   */
  announcementSpanDays?: number | null
  /** The photo this promotion put on the listing, if any. Editable while it runs. */
  heroImageUrl?: string | null
  content?: { title?: string; image?: string | null } | null
}

const CONTENT_ICONS: Record<string, typeof Target> = {
  event: Calendar,
  job: Briefcase,
  resource: BookOpen,
  opportunity: Target,
}

const isExtreme = (p: PromotionRowData) => p.packageType === "extreme"

/** Finished campaigns are a record, not something to edit. */
const isFinished = (p: PromotionRowData) =>
  ["completed", "cancelled", "expired"].includes(p.status)

function formatDate(value?: string | Date | null): string {
  if (!value) return "—"
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString()
}

export function PromotionRow({
  promotion,
  now,
  onChanged,
}: {
  promotion: PromotionRowData
  /**
   * The clock, passed in rather than read here.
   *
   * Progress and the "ends on" preview both depend on the current time, and
   * reading it during render makes the component impure: the server and the
   * first client render would disagree about how far through a campaign is,
   * which is a hydration mismatch on every row. The page reads it once when it
   * loads its data, which is also the more honest number — this is progress as
   * of the data being fetched, not as of an arbitrary re-render.
   */
  now: number
  onChanged: () => void
}) {
  const Icon = CONTENT_ICONS[promotion.contentType] ?? Target
  const extreme = isExtreme(promotion)
  const finished = isFinished(promotion)

  /**
   * Read off the pinned span rather than the current duration, and that is the
   * point of the fallback order: extending a run below does not buy more
   * announcements, because the days — and now the count — are drawn from the
   * span frozen at creation. Showing the number the duration implies would
   * promise a provider something the schedule will not deliver.
   */
  const announcementDayCount = announcementCount(
    promotion.announcementSpanDays ?? promotion.duration,
  )

  const [managing, setManaging] = useState(false)
  const [days, setDays] = useState(promotion.duration || 7)
  const [saving, setSaving] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [confirmStop, setConfirmStop] = useState(false)
  const [photo, setPhoto] = useState<string | null>(promotion.heroImageUrl ?? null)
  const [photoBusy, setPhotoBusy] = useState<false | "compressing" | "uploading" | "removing">(false)
  const fileRef = useRef<HTMLInputElement>(null)
  // Picked photo waiting to be framed (GIFs skip it: a crop would freeze them).
  const [cropFile, setCropFile] = useState<File | null>(null)

  /** `original`: the whole photo the crop was cut from, kept for Stories. */
  const changePhoto = async (file: File, original: File | null = null) => {
    setPhotoBusy("compressing")
    try {
      const [result, fullFile] = await Promise.all([
        prepareImageUpload(file, IMAGE_TARGETS.promotionHero),
        original ? prepareFullPhoto(original) : Promise.resolve(null),
      ])
      if (!result.ok) {
        toast.error(prepareErrorMessage(result, file, IMAGE_TARGETS.promotionHero))
        return
      }
      setPhotoBusy("uploading")
      const uploaded = await ApiClient.uploadPromotionHeroImage({
        file: result.file,
        fullFile,
        contentId: promotion.contentId,
        contentType: promotion.contentType as "opportunity" | "event" | "job" | "resource",
      })
      setPhoto(await ApiClient.updatePromotionHeroImage(promotion._id, uploaded.heroImageUrl, uploaded.heroImageFullUrl))
      toast.success(
        result.compressedFrom ? `Photo updated (compressed from ${formatBytes(result.compressedFrom)})` : "Photo updated",
      )
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change the photo")
    } finally {
      setPhotoBusy(false)
    }
  }

  const removePhoto = async () => {
    setPhotoBusy("removing")
    try {
      setPhoto(await ApiClient.updatePromotionHeroImage(promotion._id, null))
      toast.success("Photo removed")
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not remove the photo")
    } finally {
      setPhotoBusy(false)
    }
  }

  const start = promotion.startDate ? new Date(promotion.startDate) : null
  const end = promotion.endDate ? new Date(promotion.endDate) : null

  // How far through the run we are. Only meaningful while it is running.
  const progress =
    start && end && end.getTime() > start.getTime()
      ? Math.min(1, Math.max(0, (now - start.getTime()) / (end.getTime() - start.getTime())))
      : 0

  const safeDays = Math.min(Math.max(1, days || 1), MAX_DURATION)
  const previewEnd = start ? new Date(start.getTime() + safeDays * DAY_MS) : null
  const previewEndsNow = previewEnd ? previewEnd.getTime() <= now : false
  const unchanged = safeDays === promotion.duration

  const handleSave = async () => {
    setSaving(true)
    try {
      const result = await ApiClient.updatePromotionDuration(promotion._id, safeDays)
      toast.success(
        result.ended
          ? "Promotion ended"
          : `Now runs for ${result.duration} days · ${result.remainingDays} left`,
      )
      setManaging(false)
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the promotion")
    } finally {
      setSaving(false)
    }
  }

  const handleStop = async () => {
    setStopping(true)
    try {
      await ApiClient.cancelPromotion(promotion._id)
      toast.success("Promotion stopped")
      setManaging(false)
      setConfirmStop(false)
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not stop the promotion")
    } finally {
      setStopping(false)
    }
  }

  return (
    <div
      className={cn(
        "rounded-up-lg border bg-card px-4 py-3.5 transition-colors",
        extreme ? "border-up-orange" : "border-border",
        !managing && "hover:border-up-border-hover hover:bg-card",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-up-sm",
            extreme ? "bg-up-orange text-up-navy" : "bg-up-fill text-foreground",
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <h3 className="min-w-0 flex-1 truncate text-[15px] font-bold text-foreground">
              {promotion.content?.title || "Listing removed"}
            </h3>
            {extreme && (
              <Badge className="shrink-0 rounded-full border-transparent bg-up-orange px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-up-navy hover:bg-up-orange">
                Extreme
              </Badge>
            )}
            <Badge
              className={cn(
                "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize hover:bg-inherit",
                statusToneClass(promotion.status),
              )}
            >
              {promotion.status}
            </Badge>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
            <span className="capitalize">{promotion.contentType || "—"}</span>
            <span className="opacity-40">·</span>
            <span className="tabular-nums">{promotion.duration ?? 0} days</span>
            <span className="opacity-40">·</span>
            <span>
              {formatDate(promotion.startDate)} → {formatDate(promotion.endDate)}
            </span>
          </div>

          {/* Progress. A bar rather than a number, because "12 days remaining"
              says nothing about whether that is most of the run or the tail. */}
          {!finished && start && end && (
            <div className="mt-2.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-up-fill">
                <div
                  className="h-full rounded-full bg-up-orange transition-[width]"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3 w-3" />
                  {typeof promotion.remainingDays === "number"
                    ? `${promotion.remainingDays} days left`
                    : "Running"}
                </span>
                <span className="tabular-nums">{Math.round(progress * 100)}%</span>
              </div>
            </div>
          )}

          {extreme && !finished && (
            <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <Megaphone className="mt-0.5 h-3 w-3 shrink-0 text-up-orange-ink" aria-hidden />
              Announced to each reader on {announcementDayCount}{" "}
              {announcementDayCount === 1 ? "day" : "separate days"} of this campaign,
              with a push notification and an email slot.
            </p>
          )}

          {!finished && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={managing ? "secondary" : "outline"}
                className="h-8"
                onClick={() => {
                  setManaging((v) => !v)
                  setConfirmStop(false)
                  setDays(promotion.duration || 7)
                }}
              >
                <Settings2 className="mr-1.5 h-3.5 w-3.5" />
                {managing ? "Close" : "Manage"}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Management panel. */}
      {managing && !finished && (
        <div className="mt-3 space-y-3 rounded-lg border border-border bg-up-fill p-3">
          {/* Photo: change or remove the hero this promotion shows, mid-run. Extreme only: a regular one shows a generic photo. */}
          {extreme && (
          <div className="space-y-2 border-b border-border pb-3">
            <p className="text-xs font-medium text-foreground">Photo</p>
            <div className="flex items-center gap-3">
              <div className="grid h-16 w-28 shrink-0 place-items-center overflow-hidden rounded-md bg-card ring-1 ring-border">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus className="h-5 w-5 text-muted-foreground" aria-hidden />
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8"
                  disabled={!!photoBusy || saving || stopping}
                  onClick={() => fileRef.current?.click()}
                >
                  {photoBusy === "compressing" || photoBusy === "uploading" ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      {photoBusy === "compressing" ? "Compressing…" : "Uploading…"}
                    </>
                  ) : (
                    <>
                      <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
                      {photo ? "Change photo" : "Add photo"}
                    </>
                  )}
                </Button>
                {photo && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 text-muted-foreground"
                    disabled={!!photoBusy || saving || stopping}
                    onClick={removePhoto}
                  >
                    {photoBusy === "removing" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <X className="mr-1.5 h-3.5 w-3.5" />}
                    Remove
                  </Button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ""
                  if (!file) return
                  if (file.type === "image/gif") void changePhoto(file)
                  else setCropFile(file)
                }}
              />
              <ImageCropDialog
                file={cropFile}
                width={IMAGE_TARGETS.promotionHero.width}
                height={IMAGE_TARGETS.promotionHero.height}
                title="Choose what shows on your listing"
                onCancel={() => setCropFile(null)}
                onDone={(cropped) => {
                  const original = cropFile
                  setCropFile(null)
                  void changePhoto(cropped, original)
                }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">Comes off the listing when the promotion ends.</p>
          </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-medium text-foreground">
              Total length, counted from the day it started
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_PRESETS.map((n) => (
                <Button
                  key={n}
                  type="button"
                  size="sm"
                  variant={safeDays === n ? "default" : "outline"}
                  className="h-8"
                  disabled={saving || stopping}
                  onClick={() => setDays(n)}
                >
                  {n}d
                </Button>
              ))}
              <Input
                type="number"
                min={1}
                max={MAX_DURATION}
                value={days}
                disabled={saving || stopping}
                onChange={(e) => setDays(parseInt(e.target.value, 10) || 1)}
                className="h-8 w-20"
                aria-label="Total days"
              />
            </div>

            <p className="text-[11px] text-muted-foreground">
              {previewEndsNow ? (
                <span className="text-up-orange-ink">
                  That is shorter than this campaign has already run — saving will
                  end it now.
                </span>
              ) : (
                <>Ends {formatDate(previewEnd)}.</>
              )}
              {extreme && !previewEndsNow && (
                <> Announcement days stay where they were.</>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button
              type="button"
              size="sm"
              className="h-8"
              disabled={saving || stopping || unchanged}
              onClick={handleSave}
            >
              {saving ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Saving…
                </>
              ) : previewEndsNow ? (
                "End now"
              ) : (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5" />
                  Save length
                </>
              )}
            </Button>

            {confirmStop ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  className="h-8"
                  disabled={stopping}
                  onClick={handleStop}
                >
                  {stopping ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Stopping…
                    </>
                  ) : (
                    "Yes, stop it"
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8"
                  disabled={stopping}
                  onClick={() => setConfirmStop(false)}
                >
                  Keep running
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="ml-auto h-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={saving || stopping}
                onClick={() => setConfirmStop(true)}
              >
                <X className="mr-1.5 h-3.5 w-3.5" />
                Stop promotion
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
