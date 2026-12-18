"use client"

/**
 * Talk to UP: everything you've sent us (suggestions, bug reports, listing reports,
 * feedback), with where each one stands and the latest reply. Same language as the
 * Tracker: navy hero, then a card list of rows.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { RiAddLine, RiArrowRightSLine, RiNotification3Line } from "react-icons/ri"
import { PageShell } from "@/components/layout/page-shell"
import { AuthRequiredCard } from "@/components/auth-required-card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  FeedbackStatusBar,
  FeedbackStatusPill,
  FeedbackTypeTile,
  SectionEyebrow,
  TalkHero,
} from "@/components/feedback/status-bar"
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

/** The three things people start here; listing reports start from the listing itself. */
function StartCards() {
  return (
    <div className="grid gap-2.5 sm:grid-cols-3">
      {FEEDBACK_TYPES.filter((t) => t.type !== "listing_report").map((t) => (
        <Link
          key={t.type}
          href={`/feedback/new?type=${t.type}`}
          className="group flex items-center gap-3 rounded-up-xl border border-border bg-card p-3.5 transition-colors hover:bg-up-fill sm:flex-col sm:items-start sm:p-4"
        >
          <FeedbackTypeTile type={t.type} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold leading-snug text-foreground group-hover:text-up-orange-ink">{t.label}</span>
            <span className="mt-0.5 block text-[13px] text-muted-foreground">{t.desc}</span>
          </span>
          <RiArrowRightSLine className="h-5 w-5 shrink-0 text-muted-foreground sm:hidden" aria-hidden />
        </Link>
      ))}
    </div>
  )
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

  if (!isAuthenticated && !authLoading) {
    return <AuthRequiredCard description="Send us ideas, problems and reports, and follow every reply." showSignUp />
  }

  const waiting = threads.filter((t) => t.unread).length

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-2xl">
        <TalkHero title="A real person reads every message.">
          <p className="mt-2 max-w-lg text-[15px] text-up-on-navy-muted">
            Ideas, problems, listing reports. You follow each one here, from received to done.
          </p>
          <Button asChild className="mt-5 h-11 rounded-full bg-up-orange px-5 font-bold text-[#0B1233] hover:bg-up-orange hover:brightness-105">
            <Link href="/feedback/new">
              <RiAddLine className="mr-1.5 h-5 w-5" aria-hidden />
              Send us something
            </Link>
          </Button>
        </TalkHero>

        <section className="mt-7">
          {loading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-[104px] w-full rounded-up-xl" />
              <Skeleton className="h-[104px] w-full rounded-up-xl" />
            </div>
          ) : error ? (
            <div className="rounded-up-xl border border-border bg-card p-6 text-center">
              <p className="text-sm text-foreground">{error}</p>
              <Button type="button" variant="outline" onClick={() => void load()} className="mt-3 h-10 rounded-full">Try again</Button>
            </div>
          ) : threads.length === 0 ? (
            <>
              <SectionEyebrow>Start here</SectionEyebrow>
              <h2 className="mb-3 font-display text-xl font-bold text-foreground">What do you want to tell us?</h2>
              <StartCards />
            </>
          ) : (
            <>
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <SectionEyebrow>{waiting > 0 ? `${waiting} new ${waiting === 1 ? "reply" : "replies"}` : "Your conversations"}</SectionEyebrow>
                  <h2 className="font-display text-xl font-bold text-foreground">Everything you&apos;ve sent</h2>
                </div>
                <span className="pb-0.5 text-[13px] tabular-nums text-muted-foreground">{threads.length}</span>
              </div>
              <ul className="divide-y divide-border overflow-hidden rounded-up-xl border border-border bg-card">
                {threads.map((t) => (
                  <li key={t._id} className={cn("group relative transition-colors hover:bg-up-fill", t.unread && "bg-up-orange-tint")}>
                    <div className="flex gap-3.5 px-4 py-3.5 sm:px-[18px]">
                      <div className="relative">
                        <FeedbackTypeTile type={t.type} />
                        {t.unread ? (
                          <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-card bg-up-orange" aria-label="New reply" />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <Link
                            href={`/feedback/${t._id}`}
                            className="line-clamp-2 min-w-0 flex-1 text-[15px] font-bold leading-snug text-foreground before:absolute before:inset-0 group-hover:text-up-orange-ink"
                          >
                            {t.subject}
                          </Link>
                          <span className="shrink-0 pt-0.5 text-[12px] tabular-nums text-muted-foreground">{when(t.lastMessageAt)}</span>
                        </div>
                        {t.preview ? (
                          <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">
                            <span className={cn("font-semibold", t.preview.author === "UP team" && "text-up-orange-ink")}>{t.preview.author}:</span>{" "}
                            {t.preview.text}
                          </p>
                        ) : null}
                        <div className="mt-2 flex items-center gap-3">
                          <FeedbackStatusPill status={t.status} />
                          <div className="w-20 sm:w-28"><FeedbackStatusBar status={t.status} /></div>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-8">
                <SectionEyebrow>Something else?</SectionEyebrow>
                <h2 className="mb-3 font-display text-xl font-bold text-foreground">Start a new conversation</h2>
                <StartCards />
              </div>
            </>
          )}

          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[13px] text-muted-foreground">
            <RiNotification3Line className="h-4 w-4 shrink-0" aria-hidden />
            <span>
              Replies also land in your <Link href="/notifications" className="font-semibold text-foreground underline underline-offset-2">notifications</Link>. To report a listing, open it and tap Report this listing.
            </span>
          </p>
        </section>
      </div>
    </PageShell>
  )
}
