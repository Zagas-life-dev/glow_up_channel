"use client"

/**
 * Start a Talk to UP thread: pick what it's about, then write it.
 *
 * ?type=suggestion|bug|listing_report|feedback   skips the picker
 * ?listing=<kind>:<id>                            the listing a report is about
 * ?from=/path                                     where they came from (sent as context)
 */

import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { RiArrowLeftLine, RiArrowRightSLine, RiImageAddLine, RiCloseLine, RiLoader4Line, RiShieldCheckLine } from "react-icons/ri"
import { PageShell } from "@/components/layout/page-shell"
import { AuthRequiredCard } from "@/components/auth-required-card"
import { FeedbackTypeTile, SectionEyebrow } from "@/components/feedback/status-bar"
import { useGoBack } from "@/lib/navigation/in-app-history"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import {
  FEEDBACK_TYPES,
  REPORT_REASONS,
  sendFeedback,
  type FeedbackType,
  type ListingKind,
  type ReportReason,
} from "@/lib/feedback"

const KINDS: ListingKind[] = ["opportunity", "job", "event", "resource"]
const MAX_LEN = 4000

const PROMPT: Record<FeedbackType, { title: string; placeholder: string }> = {
  suggestion: { title: "What should we add or change?", placeholder: "I'd love it if UP could…" },
  bug: { title: "What went wrong?", placeholder: "What you did, what you expected, and what happened instead" },
  listing_report: { title: "What's wrong with this listing?", placeholder: "Anything that helps us check (optional)" },
  feedback: { title: "What's on your mind?", placeholder: "Tell us anything" },
}

function parseListing(raw: string | null): { contentType: ListingKind; contentId: string } | null {
  if (!raw) return null
  const [kind, id] = raw.split(":")
  if (!KINDS.includes(kind as ListingKind) || !/^[a-f0-9]{24}$/i.test(id || "")) return null
  return { contentType: kind as ListingKind, contentId: id }
}

function NewFeedbackInner() {
  const router = useRouter()
  const params = useSearchParams()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const listing = useMemo(() => parseListing(params.get("listing")), [params])
  const from = params.get("from")
  const initialType = FEEDBACK_TYPES.some((t) => t.type === params.get("type")) ? (params.get("type") as FeedbackType) : null

  const [type, setType] = useState<FeedbackType | null>(initialType === "listing_report" && !listing ? null : initialType)
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [message, setMessage] = useState("")
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!screenshot) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(screenshot)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [screenshot])

  const trimmed = message.trim()
  const canSend =
    !!type &&
    !sending &&
    trimmed.length <= MAX_LEN &&
    (type === "listing_report" ? !!reason && !!listing : trimmed.length >= 3)

  const submit = async () => {
    if (!type || !canSend) return
    setSending(true)
    setError(null)
    try {
      const res = await sendFeedback({ type, message: trimmed, reason, listing: type === "listing_report" ? listing : null, page: from, screenshot })
      if (res.screenshotFailed) toast.warning("Sent, but the screenshot didn't upload. You can describe it in a reply.")
      else toast.success(type === "listing_report" ? "Thanks, we'll check this listing." : "Sent. We'll reply here.")
      router.replace(`/feedback/${res.thread._id}`)
    } catch (err) {
      setError((err as Error).message)
      setSending(false)
    }
  }

  if (!isAuthenticated && !authLoading) {
    return <AuthRequiredCard description="Send us ideas, problems and reports, and follow every reply." showSignUp />
  }

  // Step 1: what's it about? (Listing reports start from the listing itself.)
  if (!type) {
    return (
      <>
        <SectionEyebrow>Talk to UP</SectionEyebrow>
        <h1 className="mt-1 font-display text-[28px] font-bold leading-tight text-foreground">What&apos;s this about?</h1>
        <div className="mt-5 grid gap-2.5">
          {FEEDBACK_TYPES.filter((t) => t.type !== "listing_report" || listing).map((t) => (
            <button
              key={t.type}
              type="button"
              onClick={() => setType(t.type)}
              className="group flex min-h-[72px] items-center gap-3.5 rounded-up-xl border border-border bg-card p-3.5 text-left transition-colors hover:bg-up-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-up-orange"
            >
              <FeedbackTypeTile type={t.type} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold leading-snug text-foreground group-hover:text-up-orange-ink">{t.label}</span>
                <span className="mt-0.5 block text-[13px] text-muted-foreground">{t.desc}</span>
              </span>
              <RiArrowRightSLine className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          ))}
        </div>
        {!listing ? (
          <p className="mt-4 text-[13px] text-muted-foreground">To report a listing, open it and tap <span className="font-semibold text-foreground">Report this listing</span> at the bottom.</p>
        ) : null}
      </>
    )
  }

  const prompt = PROMPT[type]
  const typeInfo = FEEDBACK_TYPES.find((t) => t.type === type)!
  return (
    <>
      <div className="flex items-center gap-3">
        <FeedbackTypeTile type={type} />
        <div className="min-w-0 flex-1">
          <SectionEyebrow>{typeInfo.label}</SectionEyebrow>
          {!initialType ? (
            <button type="button" onClick={() => setType(null)} className="text-[13px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
              Change topic
            </button>
          ) : null}
        </div>
      </div>
      <h1 className="mt-4 font-display text-[26px] font-bold leading-tight text-foreground">{prompt.title}</h1>

      {type === "listing_report" ? (
        <div className="mt-5 flex flex-wrap gap-2" role="radiogroup" aria-label="What's wrong">
          {REPORT_REASONS.map((r) => (
            <button
              key={r.reason}
              type="button"
              role="radio"
              aria-checked={reason === r.reason}
              onClick={() => setReason(r.reason)}
              className={cn(
                "min-h-10 rounded-full border px-4 text-sm font-medium transition-colors",
                reason === r.reason ? "border-transparent bg-up-orange font-bold text-[#0B1233]" : "border-border bg-card text-foreground hover:bg-up-fill",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-5 rounded-up-xl border border-border bg-card p-1 transition-colors focus-within:border-up-orange">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={prompt.placeholder}
          rows={type === "listing_report" ? 3 : 6}
          maxLength={MAX_LEN + 200}
          className="block w-full resize-none rounded-up-lg bg-transparent px-3 py-2.5 text-[16px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
          aria-label={prompt.title}
        />
        {trimmed.length > MAX_LEN - 300 ? (
          <div className="px-3 pb-2 text-right text-[12px] tabular-nums text-muted-foreground">
            {trimmed.length.toLocaleString()} / {MAX_LEN.toLocaleString()}
          </div>
        ) : null}
      </div>

      {type === "bug" || type === "suggestion" ? (
        <div className="mt-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] || null
              if (f && f.size > 10 * 1024 * 1024) {
                toast.error("That picture is over 10 MB.")
                return
              }
              setScreenshot(f)
            }}
          />
          {preview ? (
            <div className="relative inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Your screenshot" className="h-28 rounded-up-md border border-border object-cover" />
              <button
                type="button"
                onClick={() => {
                  setScreenshot(null)
                  if (fileRef.current) fileRef.current.value = ""
                }}
                aria-label="Remove screenshot"
                className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-up-solid text-up-on-solid"
              >
                <RiCloseLine className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ) : (
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} className="h-10 rounded-full">
              <RiImageAddLine className="mr-1.5 h-4 w-4" aria-hidden />
              Add a screenshot
            </Button>
          )}
        </div>
      ) : null}

      {error ? <p className="mt-4 text-sm text-destructive">{error}</p> : null}

      <Button
        type="button"
        onClick={() => void submit()}
        disabled={!canSend}
        className="mt-6 h-12 w-full rounded-full bg-up-orange text-base font-bold text-[#0B1233] hover:bg-up-orange hover:brightness-105 disabled:opacity-40"
      >
        {sending ? <RiLoader4Line className="mr-2 h-5 w-5 animate-spin" aria-hidden /> : null}
        {type === "listing_report" ? "Send report" : "Send to UP"}
      </Button>
      <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-[12px] text-muted-foreground">
        <RiShieldCheckLine className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
        We add the page you were on and your device type, so we can fix things faster.
      </p>
    </>
  )
}

export default function NewFeedbackPage() {
  const goBack = useGoBack()
  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-xl pb-6 sm:px-2">
        <button
          type="button"
          onClick={goBack}
          className="-ml-2 mb-2 mt-1 flex min-h-11 min-w-11 items-center gap-2 rounded-full px-2 text-muted-foreground transition-colors hover:bg-up-fill hover:text-foreground"
          aria-label="Go back"
        >
          <RiArrowLeftLine className="h-5 w-5" aria-hidden />
          <span className="text-body-sm font-semibold">Back</span>
        </button>
        <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>
          <NewFeedbackInner />
        </Suspense>
      </div>
    </PageShell>
  )
}
