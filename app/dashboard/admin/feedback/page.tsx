"use client"

/**
 * Staff desk for Talk to UP: feedback, suggestions, bug reports and listing reports.
 *
 * Admins, super admins and monitors read, reply and move status. The person always
 * sees replies as "UP team"; here each reply shows which teammate wrote it. Every
 * reply or status change lands in the person's notifications + push. Hiding a
 * reported listing is admin only. ?thread=<id> opens one (staff push links use it).
 */

import { Suspense, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { formatDistanceToNow } from "date-fns"
import { toast } from "sonner"
import { RiArrowLeftLine, RiChat3Line, RiEyeOffLine, RiExternalLinkLine, RiLoader4Line } from "react-icons/ri"
import { AdminShell } from "@/components/admin/admin-shell"
import { AdminCard, AdminEmpty, AdminSkeletonRows, AdminTabs } from "@/components/admin/ui"
import { ConfirmDialog } from "@/components/up/confirm-dialog"
import { FeedbackStatusPill } from "@/components/feedback/status-bar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import { FEEDBACK_TYPES, statusLabel, type FeedbackStatus, type FeedbackType } from "@/lib/feedback"
import {
  getDesk,
  getDeskThread,
  hideReportedListing,
  replyFromDesk,
  setDeskStatus,
  type DeskCounts,
  type DeskFilter,
  type DeskSummary,
  type DeskThread,
} from "@/lib/admin-feedback"

const FILTERS: { value: DeskFilter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "received", label: "Received" },
  { value: "looking", label: "Looking into it" },
  { value: "done", label: "Done" },
  { value: "closed", label: "Closed" },
]

const ago = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true })

function ThreadDetail({ id, isAdmin, onChanged, onBack }: { id: string; isAdmin: boolean; onChanged: () => void; onBack: () => void }) {
  const [thread, setThread] = useState<DeskThread | null>(null)
  const [loading, setLoading] = useState(true)
  const [reply, setReply] = useState("")
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmHide, setConfirmHide] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setThread((await getDeskThread(id)).thread)
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setLoading(false)
    }
    // onChanged is stable enough; re-running on it would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const send = async (status?: FeedbackStatus) => {
    const text = reply.trim()
    if (!text || busy) return
    setBusy(status ? `reply-${status}` : "reply")
    try {
      setThread((await replyFromDesk(id, text, status)).thread)
      setReply("")
      toast.success(status ? `Replied and marked ${statusLabel(status).toLowerCase()}` : "Reply sent")
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const move = async (status: FeedbackStatus) => {
    if (busy) return
    setBusy(`status-${status}`)
    try {
      setThread((await setDeskStatus(id, status)).thread)
      toast.success(`Marked ${statusLabel(status).toLowerCase()}`)
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const hide = async () => {
    setBusy("hide")
    try {
      setThread((await hideReportedListing(id)).thread)
      toast.success("Listing hidden. It's in Moderation → Hidden if you need it back.")
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(null)
      setConfirmHide(false)
    }
  }

  if (loading && !thread) return <AdminSkeletonRows rows={4} />
  if (!thread) return <AdminEmpty title="Conversation not found" />

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground lg:hidden">
        <RiArrowLeftLine className="mr-1 h-4 w-4" aria-hidden />
        All conversations
      </button>

      <AdminCard className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{thread.typeLabel}</span>
          <FeedbackStatusPill status={thread.status} className="ml-auto" />
        </div>
        <h2 className="mt-1 text-lg font-semibold leading-snug text-foreground">{thread.subject}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          From <span className="font-medium text-foreground">{thread.sender.name}</span>
          {thread.sender.email ? <> · {thread.sender.email}</> : null} · {ago(thread.createdAt)}
        </p>
        {thread.listing ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 p-3 text-sm">
            <span className="text-muted-foreground">Listing:</span>
            <Link href={thread.listing.url} target="_blank" className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-2 hover:underline">
              {thread.listing.title}
              <RiExternalLinkLine className="h-3.5 w-3.5" aria-hidden />
            </Link>
            {thread.listingHidden ? (
              <span className="ml-auto text-xs font-medium text-muted-foreground">Hidden {ago(thread.listingHidden.at)}</span>
            ) : isAdmin && thread.listing.contentType !== "resource" ? (
              <Button type="button" variant="outline" size="sm" className="ml-auto h-9" onClick={() => setConfirmHide(true)} disabled={!!busy}>
                <RiEyeOffLine className="mr-1.5 h-4 w-4" aria-hidden />
                Hide listing
              </Button>
            ) : null}
          </div>
        ) : null}
        {(thread.context.page || thread.context.device) && (
          <dl className="mt-3 grid gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-[auto_1fr]">
            {thread.context.page ? (<><dt className="font-medium">Page</dt><dd className="break-all">{thread.context.page}</dd></>) : null}
            {thread.context.device ? (<><dt className="font-medium">Device</dt><dd className="break-all">{thread.context.device}</dd></>) : null}
            {thread.context.viewport ? (<><dt className="font-medium">Screen</dt><dd>{thread.context.viewport}</dd></>) : null}
            {thread.context.appVersion ? (<><dt className="font-medium">Version</dt><dd>{thread.context.appVersion}</dd></>) : null}
          </dl>
        )}
      </AdminCard>

      <ol className="space-y-3" aria-label="Messages">
        {thread.messages.map((m) => (
          <li key={m._id} className={cn("flex", m.from === "staff" ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] rounded-xl px-4 py-2.5", m.from === "staff" ? "bg-up-solid text-up-on-solid" : "border border-border bg-card text-foreground")}>
              <p className={cn("text-xs font-semibold", m.from === "staff" ? "opacity-75" : "text-up-orange")}>
                {m.from === "staff" ? `UP team · ${m.staffName ?? "staff"}` : thread.sender.name}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.text}</p>
              <p className={cn("mt-1 text-[11px]", m.from === "staff" ? "opacity-60" : "text-muted-foreground")}>{ago(m.at)}</p>
            </div>
          </li>
        ))}
      </ol>
      {thread.screenshotUrl ? (
        <a href={thread.screenshotUrl} target="_blank" rel="noopener noreferrer" className="inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thread.screenshotUrl} alt="Screenshot from the sender" className="h-40 rounded-lg border border-border object-cover" />
        </a>
      ) : null}

      <AdminCard className="space-y-3 p-4">
        <Textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder={`Reply to ${thread.sender.name.split(" ")[0]} (they'll see it from "UP team")`}
          rows={4}
          aria-label="Your reply"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void send()} disabled={!reply.trim() || !!busy} className="h-10">
            {busy === "reply" ? <RiLoader4Line className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : null}
            Reply
          </Button>
          <Button type="button" variant="outline" onClick={() => void send("done")} disabled={!reply.trim() || !!busy} className="h-10">
            Reply and mark done
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">
          <span className="text-muted-foreground">Move to:</span>
          {(["looking", "done", "closed"] as FeedbackStatus[]).filter((s) => s !== thread.status).map((s) => (
            <Button key={s} type="button" variant="ghost" size="sm" className="h-9" onClick={() => void move(s)} disabled={!!busy}>
              {statusLabel(s)}
            </Button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground">Status changes notify them too.</span>
        </div>
        {thread.statusLog.length ? (
          <p className="text-xs text-muted-foreground">
            {thread.statusLog.slice(-3).map((s) => `${statusLabel(s.status)} by ${s.by} ${ago(s.at)}`).join(" · ")}
          </p>
        ) : null}
      </AdminCard>

      <ConfirmDialog
        open={confirmHide}
        onOpenChange={setConfirmHide}
        title="Hide this listing?"
        description="It leaves the feed and moves to Moderation → Hidden, where you can restore it."
        confirmLabel="Hide listing"
        onConfirm={() => void hide()}
      />
    </div>
  )
}

function DeskInner() {
  const { user } = useAuth()
  const isAdmin = user?.role === "admin" || user?.role === "super_admin"
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const openId = params.get("thread")
  const [filter, setFilter] = useState<DeskFilter>("open")
  const [type, setType] = useState<FeedbackType | null>(null)
  const [threads, setThreads] = useState<DeskSummary[]>([])
  const [counts, setCounts] = useState<DeskCounts | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const data = await getDesk(filter, type)
      setThreads(data.threads)
      setCounts(data.counts)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [filter, type])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  const open = (id: string | null) => router.replace(id ? `${pathname}?thread=${id}` : pathname, { scroll: false })

  return (
    <AdminShell
      allowMonitor
      width="wide"
      title="Talk to UP"
      description="Feedback, suggestions, bug reports and listing reports. Replies show to the person as UP team."
      onRefresh={() => void load()}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <div className={cn("space-y-3", openId && "hidden lg:block")}>
          <AdminTabs
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((f) => ({ ...f, count: counts ? counts[f.value] : undefined }))}
          />
          <div className="flex flex-wrap gap-1.5">
            {[{ type: null as FeedbackType | null, label: "All" }, ...FEEDBACK_TYPES.map((t) => ({ type: t.type as FeedbackType | null, label: `${t.emoji} ${t.label}` }))].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setType(t.type)}
                className={cn(
                  "min-h-8 rounded-full border px-3 text-xs font-medium",
                  type === t.type ? "border-transparent bg-up-solid text-up-on-solid" : "border-border bg-card text-foreground hover:bg-muted",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          {loading ? (
            <AdminSkeletonRows rows={6} />
          ) : threads.length === 0 ? (
            <AdminEmpty icon={RiChat3Line} title="Nothing here" description={filter === "open" ? "No open conversations. Nice." : "No conversations with this status."} />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {threads.map((t) => (
                <li key={t._id}>
                  <button
                    type="button"
                    onClick={() => open(t._id)}
                    className={cn("block w-full px-4 py-3 text-left transition-colors hover:bg-muted/60", openId === t._id && "bg-muted", t.unread && "font-semibold")}
                  >
                    <div className="flex items-center gap-2">
                      {t.unread ? <span className="h-2 w-2 shrink-0 rounded-full bg-up-orange" aria-label="Needs a reply" /> : null}
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t.typeLabel}</span>
                      <span className="ml-auto text-[11px] text-muted-foreground">{ago(t.lastMessageAt)}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-sm text-foreground">{t.subject}</p>
                    {t.preview ? (
                      <p className="line-clamp-1 text-xs font-normal text-muted-foreground">
                        {t.preview.from === "staff" ? "UP team: " : ""}{t.preview.text}
                      </p>
                    ) : null}
                    <div className="mt-1.5"><FeedbackStatusPill status={t.status} /></div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={cn(!openId && "hidden lg:block")}>
          {openId ? (
            <ThreadDetail key={openId} id={openId} isAdmin={isAdmin} onChanged={() => void load()} onBack={() => open(null)} />
          ) : (
            <AdminEmpty icon={RiChat3Line} title="Pick a conversation" description="Open one on the left to read it and reply." />
          )}
        </div>
      </div>
    </AdminShell>
  )
}

export default function AdminFeedbackPage() {
  return (
    <Suspense fallback={null}>
      <DeskInner />
    </Suspense>
  )
}
