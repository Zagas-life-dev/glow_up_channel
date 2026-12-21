"use client"

/** One Talk to UP conversation: status, the listing it's about, messages, reply box. */

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { RiArrowLeftLine, RiExternalLinkLine, RiLoader4Line, RiSendPlane2Fill } from "react-icons/ri"
import { PageShell } from "@/components/layout/page-shell"
import { AuthRequiredCard } from "@/components/auth-required-card"
import { AttachBar, AttachmentList } from "@/components/feedback/attach"
import { toast } from "sonner"
import { Skeleton } from "@/components/ui/skeleton"
import { FeedbackStatusBar, FeedbackStatusPill, feedbackIcon } from "@/components/feedback/status-bar"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import { getFeedbackThread, replyToFeedback, type DraftAttachment, type FeedbackThread } from "@/lib/feedback"

function stamp(iso: string) {
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
}

export default function FeedbackThreadPage() {
  const { id } = useParams<{ id: string }>()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const [thread, setThread] = useState<FeedbackThread | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reply, setReply] = useState("")
  const [attachments, setAttachments] = useState<DraftAttachment[]>([])
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      setThread((await getFeedbackThread(id)).thread)
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (isAuthenticated) void load()
    else if (!authLoading) setLoading(false)
  }, [isAuthenticated, authLoading, load])

  // New replies from the team show up without a reload while the page is open.
  useEffect(() => {
    if (!isAuthenticated) return
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, 30_000)
    return () => clearInterval(t)
  }, [isAuthenticated, load])

  const count = thread?.messages.length ?? 0
  useEffect(() => {
    if (count > 1) endRef.current?.scrollIntoView({ block: "end" })
  }, [count])

  const boxRef = useRef<HTMLTextAreaElement>(null)
  // The reply box grows with the text, like a chat app.
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [reply])

  const send = async () => {
    const text = reply.trim()
    if ((!text && !attachments.length) || sending) return
    setSending(true)
    setSendError(null)
    try {
      const res = await replyToFeedback(id, text, attachments)
      if (res.imagesFailed) toast.warning("Sent, but a picture didn't upload. Try adding it again.")
      setThread(res.thread)
      setReply("")
      setAttachments([])
    } catch (err) {
      setSendError((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  if (!isAuthenticated && !authLoading) {
    return <AuthRequiredCard description="Sign in to see this conversation." showSignUp />
  }

  const TypeIcon = thread ? feedbackIcon(thread.type) : null

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-2xl pb-6">
        <Link
          href="/feedback"
          className="-ml-2 mb-1 mt-1 inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-muted-foreground transition-colors hover:bg-up-fill hover:text-foreground"
        >
          <RiArrowLeftLine className="h-5 w-5" aria-hidden />
          <span className="text-body-sm font-semibold">Talk to UP</span>
        </Link>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-[188px] w-full rounded-up-2xl" />
            <Skeleton className="h-16 w-3/4 rounded-up-xl" />
          </div>
        ) : error || !thread ? (
          <div className="rounded-up-xl border border-border bg-card p-6 text-center text-sm text-foreground">{error || "Conversation not found."}</div>
        ) : (
          <>
            <header className="relative overflow-hidden rounded-up-2xl bg-up-navy px-5 pb-5 pt-5 text-up-on-navy sm:px-7 sm:pt-6">
              <div aria-hidden className="pointer-events-none absolute inset-0">
                <div className="absolute -right-24 -top-28 h-64 w-64 rounded-full bg-up-orange opacity-20 blur-3xl" />
              </div>
              <div className="relative">
                <div className="flex items-center gap-2">
                  <p className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-up-orange">
                    {TypeIcon ? <TypeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
                    <span className="truncate">{thread.typeLabel}</span>
                  </p>
                  <FeedbackStatusPill status={thread.status} onNavy />
                </div>
                <h1 className="mt-2 line-clamp-4 font-display text-[20px] font-bold leading-snug text-up-on-navy sm:text-[24px]">{thread.subject}</h1>
                {thread.listing ? (
                  <Link
                    href={thread.listing.url}
                    className="mt-3 flex min-h-11 items-center gap-2 rounded-up-lg bg-up-navy-subtle px-3 text-sm font-semibold text-up-on-navy transition-colors hover:ring-1 hover:ring-inset hover:ring-up-border-on-navy"
                  >
                    <span className="min-w-0 flex-1 truncate">{thread.listing.title}</span>
                    <RiExternalLinkLine className="h-4 w-4 shrink-0 text-up-on-navy-muted" aria-hidden />
                  </Link>
                ) : null}
                <div className="mt-5">
                  <FeedbackStatusBar status={thread.status} showLabels onNavy />
                </div>
              </div>
            </header>

            <ol className="mt-5 space-y-3" aria-label="Messages">
              {thread.messages.map((m) => (
                <li key={m._id} className={cn("flex", m.from === "user" ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-up-xl px-4 py-2.5",
                      m.from === "user" ? "rounded-br-md bg-up-solid text-up-on-solid" : "rounded-bl-md border border-border bg-card text-foreground",
                    )}
                  >
                    <p className={cn("text-[12px] font-bold", m.from === "user" ? "opacity-70" : "text-up-orange-ink")}>{m.from === "user" ? "You" : m.author}</p>
                    {m.text ? <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{m.text}</p> : null}
                    <AttachmentList items={m.attachments} />
                    <p className={cn("mt-1 text-[11px] tabular-nums", m.from === "user" ? "opacity-60" : "text-muted-foreground")}>{stamp(m.at)}</p>
                  </div>
                </li>
              ))}
            </ol>
            {thread.screenshotUrl ? (
              <a href={thread.screenshotUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex justify-end">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thread.screenshotUrl} alt="Your screenshot" className="h-28 rounded-up-md border border-border object-cover" />
              </a>
            ) : null}
            {thread.lastMessageFrom === "user" && thread.status !== "closed" ? (
              <p className="mt-4 text-center text-[13px] text-muted-foreground">We&apos;ll reply here and in your notifications.</p>
            ) : null}
            <div ref={endRef} />

            {thread.status === "closed" ? (
              <div className="mt-6 rounded-up-xl bg-up-fill p-4 text-center text-sm text-muted-foreground">
                This conversation is closed.{" "}
                <Link href="/feedback/new" className="font-semibold text-foreground underline underline-offset-2">Start a new one</Link> if you need us.
              </div>
            ) : (
              <div className="mt-6">
                <div className="mb-2">
                  <AttachBar value={attachments} onChange={setAttachments} />
                </div>
                <div className="flex items-end gap-2">
                  <textarea
                    ref={boxRef}
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={thread.status === "done" ? "Still a problem? Reply to open it again" : "Write a reply"}
                    rows={1}
                    aria-label="Your reply"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send()
                    }}
                    className="min-h-12 flex-1 resize-none rounded-up-xl border border-border bg-card px-4 py-3 text-[16px] leading-snug text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-up-orange"
                  />
                  <button
                    type="button"
                    onClick={() => void send()}
                    disabled={(!reply.trim() && !attachments.length) || sending}
                    aria-label="Send reply"
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-up-orange text-[#0B1233] transition-opacity hover:brightness-105 disabled:opacity-40"
                  >
                    {sending ? <RiLoader4Line className="h-5 w-5 animate-spin" aria-hidden /> : <RiSendPlane2Fill className="h-5 w-5" aria-hidden />}
                  </button>
                </div>
                {sendError ? <p className="mt-2 text-sm text-foreground">{sendError}</p> : null}
              </div>
            )}
          </>
        )}
      </div>
    </PageShell>
  )
}
