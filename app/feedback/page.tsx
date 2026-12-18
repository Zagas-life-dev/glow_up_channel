"use client"

/**
 * Talk to UP: everything you've sent us (suggestions, bug reports, listing reports,
 * feedback), with where each one stands and the latest reply.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { RiAddLine, RiChat3Line, RiLoader4Line } from "react-icons/ri"
import { PageShell } from "@/components/layout/page-shell"
import { Button } from "@/components/ui/button"
import { FeedbackStatusBar, FeedbackStatusPill } from "@/components/feedback/status-bar"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import { FEEDBACK_TYPES, getMyFeedback, type FeedbackSummary } from "@/lib/feedback"

function when(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "just now"
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

export default function FeedbackListPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const [threads, setThreads] = useState<FeedbackSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setThreads((await getMyFeedback()).threads)
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthenticated) void load()
    else if (!authLoading) setLoading(false)
  }, [isAuthenticated, authLoading, load])

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-2xl py-6 sm:px-2">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h1 className="font-display text-[26px] font-bold text-foreground">Talk to UP</h1>
          {isAuthenticated && threads.length > 0 ? (
            <Button asChild className="h-10">
              <Link href="/feedback/new">
                <RiAddLine className="mr-1 h-4 w-4" aria-hidden />
                New
              </Link>
            </Button>
          ) : null}
        </div>
        <p className="mb-6 text-sm text-muted-foreground">Ideas, problems, reports. A real person reads every one and replies here.</p>

        {!isAuthenticated && !authLoading ? (
          <p className="text-sm text-muted-foreground">
            <Link href="/login?callbackUrl=/feedback" className="font-semibold text-foreground underline">Sign in</Link> to talk to us.
          </p>
        ) : loading ? (
          <div className="flex justify-center py-16">
            <RiLoader4Line className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
          </div>
        ) : error ? (
          <div className="py-10 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" onClick={() => void load()} className="mt-3 h-10">Try again</Button>
          </div>
        ) : threads.length === 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {FEEDBACK_TYPES.filter((t) => t.type !== "listing_report").map((t) => (
              <Link
                key={t.type}
                href={`/feedback/new?type=${t.type}`}
                className="flex gap-3 rounded-up-lg border border-border bg-card p-4 transition-colors hover:bg-up-fill"
              >
                <span className="text-2xl" aria-hidden>{t.emoji}</span>
                <span>
                  <span className="block font-semibold text-foreground">{t.label}</span>
                  <span className="block text-[13px] text-muted-foreground">{t.desc}</span>
                </span>
              </Link>
            ))}
            <p className="text-[13px] text-muted-foreground sm:col-span-2">
              To report a listing, open it and tap <b>Report this listing</b> at the bottom.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-up-lg border border-border bg-card">
            {threads.map((t) => (
              <li key={t._id}>
                <Link href={`/feedback/${t._id}`} className={cn("block px-4 py-3.5 transition-colors hover:bg-up-fill", t.unread && "bg-up-orange-tint/40")}>
                  <div className="flex items-center gap-2">
                    {t.unread ? <span className="h-2 w-2 shrink-0 rounded-full bg-up-orange" aria-label="New reply" /> : null}
                    <span className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">{t.typeLabel}</span>
                    <FeedbackStatusPill status={t.status} className="ml-auto" />
                  </div>
                  <p className="mt-1 line-clamp-1 font-semibold text-foreground">{t.subject}</p>
                  {t.preview ? (
                    <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">
                      <span className="font-medium">{t.preview.author}:</span> {t.preview.text}
                    </p>
                  ) : null}
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex-1"><FeedbackStatusBar status={t.status} /></div>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">{when(t.lastMessageAt)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!isAuthenticated ? null : (
          <p className="mt-6 text-center text-[13px] text-muted-foreground">
            <RiChat3Line className="mr-1 inline h-4 w-4 align-[-3px]" aria-hidden />
            Replies also show in your <Link href="/notifications" className="font-semibold text-foreground underline">notifications</Link>.
          </p>
        )}
      </div>
    </PageShell>
  )
}
