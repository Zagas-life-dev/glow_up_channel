"use client"

/** One Talk to UP conversation: status, the listing it's about, messages, reply box. */

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { RiArrowLeftLine, RiLoader4Line, RiSendPlane2Line } from "react-icons/ri"
import { PageShell } from "@/components/layout/page-shell"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { FeedbackStatusBar, FeedbackStatusPill } from "@/components/feedback/status-bar"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import { getFeedbackThread, replyToFeedback, type FeedbackThread } from "@/lib/feedback"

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

  const send = async () => {
    const text = reply.trim()
    if (!text || sending) return
    setSending(true)
    setSendError(null)
    try {
      setThread((await replyToFeedback(id, text)).thread)
      setReply("")
    } catch (err) {
      setSendError((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-2xl py-6 sm:px-2">
        <Link href="/feedback" className="mb-4 inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground">
          <RiArrowLeftLine className="mr-1 h-4 w-4" aria-hidden />
          Talk to UP
        </Link>

        {!isAuthenticated && !authLoading ? (
          <p className="text-sm text-muted-foreground">
            <Link href={`/login?callbackUrl=/feedback/${id}`} className="font-semibold text-foreground underline">Sign in</Link> to see this conversation.
          </p>
        ) : loading ? (
          <div className="flex justify-center py-16">
            <RiLoader4Line className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
          </div>
        ) : error || !thread ? (
          <p className="text-sm text-destructive">{error || "Conversation not found."}</p>
        ) : (
          <>
            <div className="rounded-up-lg border border-border bg-card p-4">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">{thread.typeLabel}</span>
                <FeedbackStatusPill status={thread.status} className="ml-auto" />
              </div>
              <h1 className="mt-1 font-display text-xl font-bold leading-snug text-foreground">{thread.subject}</h1>
              {thread.listing ? (
                <Link href={thread.listing.url} className="mt-2 inline-block text-sm font-medium text-up-orange underline-offset-2 hover:underline">
                  {thread.listing.title}
                </Link>
              ) : null}
              <div className="mt-4">
                <FeedbackStatusBar status={thread.status} showLabels />
              </div>
            </div>

            <ol className="mt-5 space-y-3" aria-label="Messages">
              {thread.messages.map((m) => (
                <li key={m._id} className={cn("flex", m.from === "user" ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-up-lg px-4 py-2.5",
                      m.from === "user" ? "bg-up-solid text-up-on-solid" : "border border-border bg-card text-foreground",
                    )}
                  >
                    <p className={cn("text-[12px] font-semibold", m.from === "user" ? "opacity-75" : "text-up-orange")}>{m.author}</p>
                    <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{m.text}</p>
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
              <p className="mt-3 text-center text-[13px] text-muted-foreground">We&apos;ll reply here and in your notifications.</p>
            ) : null}
            <div ref={endRef} />

            {thread.status === "closed" ? (
              <p className="mt-6 rounded-up-lg bg-up-fill p-4 text-center text-sm text-muted-foreground">
                This conversation is closed. <Link href="/feedback/new" className="font-semibold text-foreground underline">Start a new one</Link> if you need us.
              </p>
            ) : (
              <div className="mt-6">
                <Textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder={thread.status === "done" ? "Still a problem? Reply to open it again" : "Write a reply"}
                  rows={3}
                  aria-label="Your reply"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send()
                  }}
                />
                {sendError ? <p className="mt-2 text-sm text-destructive">{sendError}</p> : null}
                <div className="mt-2 flex justify-end">
                  <Button type="button" onClick={() => void send()} disabled={!reply.trim() || sending} className="h-10">
                    {sending ? <RiLoader4Line className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : <RiSendPlane2Line className="mr-1.5 h-4 w-4" aria-hidden />}
                    Send
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </PageShell>
  )
}
