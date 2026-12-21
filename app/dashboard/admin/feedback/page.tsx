"use client"

/**
 * Staff desk for Talk to UP: feedback, suggestions, bug reports and listing reports.
 *
 * Mobile first: on a phone the list and the thread are two screens (the thread
 * has a sticky bar with Back + status, and a sticky composer at the bottom with the
 * status chips). From lg up they sit side by side.
 *
 * Admins, super admins and monitors read, reply and move status. The person always
 * sees replies as "UP team"; here each reply shows which teammate wrote it. Every
 * reply or status change lands in the person's notifications + push. Hiding a
 * reported listing is admin only. ?thread=<id> opens one (staff push links use it).
 */

import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { formatDistanceToNowStrict } from "date-fns"
import { toast } from "sonner"
import {
  RiArrowLeftLine,
  RiChat3Line,
  RiCheckboxBlankCircleLine,
  RiCheckboxCircleFill,
  RiDeleteBinLine,
  RiEyeOffLine,
  RiExternalLinkLine,
  RiLoader4Line,
  RiSendPlane2Fill,
  RiInformationLine,
} from "react-icons/ri"
import { AdminShell } from "@/components/admin/admin-shell"
import { AdminEmpty, AdminSkeletonRows } from "@/components/admin/ui"
import { ConfirmDialog } from "@/components/up/confirm-dialog"
import { AttachBar, AttachmentList } from "@/components/feedback/attach"
import { FeedbackStatusPill, FeedbackTypeTile } from "@/components/feedback/status-bar"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import { FEEDBACK_TYPES, statusLabel, type DraftAttachment, type FeedbackStatus, type FeedbackType } from "@/lib/feedback"
import {
  deleteDeskThreads,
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
  { value: "received", label: "New" },
  { value: "looking", label: "Looking into it" },
  { value: "done", label: "Done" },
  { value: "closed", label: "Closed" },
]

const MOVES: FeedbackStatus[] = ["looking", "done", "closed"]

const ago = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true })

/** One row of pills that scrolls sideways instead of wrapping (thumb-friendly on phones). */
function ChipRow({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div role="group" aria-label={label} className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {children}
    </div>
  )
}

function Chip({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors disabled:opacity-50",
        active ? "border-transparent bg-up-orange font-bold text-[#0B1233]" : "border-border bg-card text-foreground hover:bg-up-fill",
      )}
    >
      {children}
    </button>
  )
}

function ThreadDetail({ id, isAdmin, onChanged, onBack }: { id: string; isAdmin: boolean; onChanged: () => void; onBack: () => void }) {
  const [thread, setThread] = useState<DeskThread | null>(null)
  const [loading, setLoading] = useState(true)
  const [reply, setReply] = useState("")
  const [markDone, setMarkDone] = useState(false)
  const [attachments, setAttachments] = useState<DraftAttachment[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmHide, setConfirmHide] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const boxRef = useRef<HTMLTextAreaElement>(null)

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
    // onChanged changes every render; re-running on it would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  // The reply box grows with the text, up to ~5 lines, like a chat app.
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }, [reply])

  const send = async () => {
    const text = reply.trim()
    if ((!text && !attachments.length) || busy) return
    setBusy("reply")
    try {
      const res = await replyFromDesk(id, text, markDone ? "done" : null, attachments)
      if (res.imagesFailed) toast.warning("Sent, but a picture didn't upload. Try adding it again.")
      setThread(res.thread)
      setReply("")
      setAttachments([])
      setMarkDone(false)
      toast.success(markDone ? "Replied and marked done" : "Reply sent")
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const move = async (status: FeedbackStatus) => {
    if (busy || thread?.status === status) return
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
      toast.success("Listing hidden. Restore it from Moderation → Hidden.")
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(null)
      setConfirmHide(false)
    }
  }

  const ctx = thread?.context || {}
  const details = thread
    ? ([
        ["Email", thread.sender.email],
        ["Page", ctx.page],
        ["Device", ctx.device],
        ["Screen", ctx.viewport],
        ["Version", ctx.appVersion],
      ].filter(([, v]) => v) as [string, string][])
    : []

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] flex-col lg:min-h-0">
      {/* Sticky thread bar: under the admin top bar on phones, top of the column on desktop. */}
      <div className="sticky top-14 z-10 -mx-4 flex min-h-12 items-center gap-2 border-b border-border bg-page/95 px-2 backdrop-blur-xl sm:-mx-6 sm:px-4 lg:static lg:mx-0 lg:rounded-t-xl lg:border lg:bg-card lg:px-4">
        <button
          type="button"
          onClick={onBack}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted lg:hidden"
          aria-label="All conversations"
        >
          <RiArrowLeftLine className="h-5 w-5" aria-hidden />
        </button>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {thread ? thread.typeLabel : "Loading…"}
        </span>
        {thread ? <FeedbackStatusPill status={thread.status} /> : null}
      </div>

      {loading && !thread ? (
        <div className="py-4"><AdminSkeletonRows rows={4} /></div>
      ) : !thread ? (
        <AdminEmpty title="Conversation not found" className="mt-4" />
      ) : (
        <>
          <div className="flex-1 space-y-4 py-4 lg:rounded-b-xl lg:border lg:border-t-0 lg:bg-card lg:px-4">
            <div>
              <h2 className="text-[17px] font-semibold leading-snug text-foreground">{thread.subject}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{thread.sender.name}</span> · {ago(thread.createdAt)}
              </p>
              {details.length ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowDetails((v) => !v)}
                    aria-expanded={showDetails}
                    className="mt-1 inline-flex min-h-9 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <RiInformationLine className="h-4 w-4" aria-hidden />
                    {showDetails ? "Hide details" : "Details"}
                  </button>
                  {showDetails ? (
                    <dl className="mt-1 space-y-1 rounded-lg bg-muted/60 p-3 text-xs">
                      {details.map(([k, v]) => (
                        <div key={k} className="flex gap-2">
                          <dt className="w-14 shrink-0 font-medium text-muted-foreground">{k}</dt>
                          <dd className="min-w-0 break-all text-foreground">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </>
              ) : null}
            </div>

            {thread.listing ? (
              <div className="rounded-up-xl border border-border bg-card p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Reported listing</p>
                <Link href={thread.listing.url} target="_blank" className="mt-0.5 flex min-h-10 items-center gap-1.5 text-sm font-semibold text-foreground">
                  <span className="min-w-0 flex-1 truncate">{thread.listing.title}</span>
                  <RiExternalLinkLine className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
                {thread.listingHidden ? (
                  <p className="text-xs font-medium text-muted-foreground">Hidden {ago(thread.listingHidden.at)}</p>
                ) : isAdmin && thread.listing.contentType !== "resource" ? (
                  <Button type="button" variant="outline" className="mt-1 h-11 w-full sm:w-auto" onClick={() => setConfirmHide(true)} disabled={!!busy}>
                    <RiEyeOffLine className="mr-1.5 h-4 w-4" aria-hidden />
                    Hide listing
                  </Button>
                ) : null}
              </div>
            ) : null}

            <ol className="space-y-2.5" aria-label="Messages">
              {thread.messages.map((m) => (
                <li key={m._id} className={cn("flex", m.from === "staff" ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[88%] rounded-2xl px-3.5 py-2.5", m.from === "staff" ? "rounded-br-md bg-up-solid text-up-on-solid" : "rounded-bl-md border border-border bg-card text-foreground")}>
                    <p className={cn("text-[11px] font-semibold", m.from === "staff" ? "opacity-75" : "text-up-orange")}>
                      {m.from === "staff" ? `UP team · ${m.staffName ?? "staff"}` : thread.sender.name}
                    </p>
                    {m.text ? <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{m.text}</p> : null}
                    <AttachmentList items={m.attachments} />
                    <p className={cn("mt-0.5 text-[11px]", m.from === "staff" ? "opacity-60" : "text-muted-foreground")}>{ago(m.at)}</p>
                  </div>
                </li>
              ))}
            </ol>

            {thread.screenshotUrl ? (
              <a href={thread.screenshotUrl} target="_blank" rel="noopener noreferrer" className="block w-fit">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thread.screenshotUrl} alt="Screenshot from the sender" className="max-h-48 rounded-lg border border-border object-cover" />
              </a>
            ) : null}

            {thread.statusLog.length ? (
              <p className="text-center text-[11px] text-muted-foreground">
                {thread.statusLog.slice(-2).map((s) => `${statusLabel(s.status)} by ${s.by} ${ago(s.at)}`).join(" · ")}
              </p>
            ) : null}
          </div>

          {/* Sticky composer: always in reach of the thumb. */}
          <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t border-border bg-page/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-3 lg:rounded-xl lg:border lg:px-4">
            <ChipRow label="Move to">
              {MOVES.map((s) => (
                <Chip key={s} active={thread.status === s} onClick={() => void move(s)} disabled={!!busy}>
                  {busy === `status-${s}` ? <RiLoader4Line className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
                  {statusLabel(s)}
                </Chip>
              ))}
            </ChipRow>
            <div className="mt-2.5">
            <AttachBar value={attachments} onChange={setAttachments}>
              <textarea
                ref={boxRef}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void send()
                }}
                placeholder={`Reply to ${thread.sender.name.split(" ")[0]} as UP team`}
                rows={1}
                aria-label="Your reply"
                className="min-h-12 min-w-0 flex-1 resize-none rounded-2xl border border-border bg-card px-3.5 py-2.5 text-[16px] leading-snug text-foreground outline-none placeholder:text-muted-foreground focus:border-up-orange"
              />
              <button
                type="button"
                onClick={() => void send()}
                disabled={(!reply.trim() && !attachments.length) || !!busy}
                aria-label={markDone ? "Send and mark done" : "Send reply"}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-up-orange text-[#0B1233] transition-opacity hover:brightness-105 disabled:opacity-40"
              >
                {busy === "reply" ? <RiLoader4Line className="h-5 w-5 animate-spin" aria-hidden /> : <RiSendPlane2Fill className="h-5 w-5" aria-hidden />}
              </button>
            </AttachBar>
            </div>
            <label className="mt-1.5 flex min-h-9 w-fit cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={markDone} onChange={(e) => setMarkDone(e.target.checked)} className="h-4 w-4 accent-[#FF6A00]" />
              Mark done when sent
            </label>
          </div>
        </>
      )}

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
  const [refreshing, setRefreshing] = useState(false)
  // Admin-only select and delete. Null means not selecting.
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const load = useCallback(async () => {
    setRefreshing(true)
    try {
      const data = await getDesk(filter, type)
      setThreads(data.threads)
      setCounts(data.counts)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [filter, type])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  // Phones swap screens, so each open/back starts at the top.
  const open = (id: string | null) => {
    router.replace(id ? `${pathname}?thread=${id}` : pathname, { scroll: false })
    window.scrollTo({ top: 0 })
  }

  const toggle = (id: string) =>
    setPicked((cur) => {
      const next = new Set(cur)
      if (!next.delete(id)) next.add(id)
      return next
    })

  // Only what is on screen can be deleted, so a filter change never hides a pick.
  const chosen = threads.filter((t) => picked?.has(t._id)).map((t) => t._id)

  const remove = async () => {
    try {
      const { deleted } = await deleteDeskThreads(chosen)
      toast.success(`Deleted ${deleted}`)
      if (openId && chosen.includes(openId)) open(null)
      setPicked(null)
      await load()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setConfirmDelete(false)
    }
  }

  return (
    <AdminShell allowMonitor bare width="wide" title="Talk to UP" onRefresh={() => void load()} refreshing={refreshing}>
      <div className="mb-5 hidden lg:block">
        <h1 className="text-2xl font-semibold text-foreground">Talk to UP</h1>
        <p className="mt-1 text-sm text-muted-foreground">Feedback, suggestions, bug reports and listing reports. Replies show to the person as UP team.</p>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className={cn("space-y-3", openId && "hidden lg:block")}>
          <ChipRow label="Status">
            {FILTERS.map((f) => (
              <Chip key={f.value} active={filter === f.value} onClick={() => setFilter(f.value)}>
                {f.label}
                {counts ? (
                  <span className={cn("tabular-nums", filter === f.value ? "opacity-70" : "text-muted-foreground")}>{counts[f.value]}</span>
                ) : null}
              </Chip>
            ))}
          </ChipRow>
          <ChipRow label="Type">
            {[{ type: null as FeedbackType | null, label: "All types" }, ...FEEDBACK_TYPES.map((t) => ({ type: t.type as FeedbackType | null, label: t.short }))].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setType(t.type)}
                aria-pressed={type === t.type}
                className={cn(
                  "min-h-9 shrink-0 whitespace-nowrap rounded-full px-3 text-[13px] font-medium transition-colors",
                  type === t.type ? "bg-up-solid font-semibold text-up-on-solid" : "text-muted-foreground hover:bg-up-fill hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </ChipRow>

          {counts && counts.unread > 0 ? (
            <p className="text-xs font-medium text-up-orange">{counts.unread} waiting on a reply</p>
          ) : null}

          {isAdmin && threads.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {picked ? (
                <>
                  <Button type="button" variant="outline" className="h-10 rounded-full" onClick={() => setPicked(new Set(threads.map((t) => t._id)))}>
                    Select all
                  </Button>
                  <Button type="button" variant="destructive" className="h-10 rounded-full" disabled={!chosen.length} onClick={() => setConfirmDelete(true)}>
                    <RiDeleteBinLine className="mr-1.5 h-4 w-4" aria-hidden />
                    Delete{chosen.length ? ` (${chosen.length})` : ""}
                  </Button>
                  <Button type="button" variant="ghost" className="h-10 rounded-full" onClick={() => setPicked(null)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button type="button" variant="ghost" className="h-10 rounded-full" onClick={() => setPicked(new Set())}>
                  Select
                </Button>
              )}
            </div>
          ) : null}

          {loading ? (
            <AdminSkeletonRows rows={6} />
          ) : threads.length === 0 ? (
            <AdminEmpty icon={RiChat3Line} title="Nothing here" description={filter === "open" ? "No open conversations. Nice." : "No conversations with this status."} />
          ) : (
            <ul className="space-y-2">
              {threads.map((t) => (
                <li key={t._id}>
                  <button
                    type="button"
                    onClick={() => (picked ? toggle(t._id) : open(t._id))}
                    aria-pressed={picked ? picked.has(t._id) : undefined}
                    className={cn(
                      "block w-full rounded-up-xl border bg-card px-3.5 py-3 text-left transition-colors active:bg-up-fill lg:hover:bg-up-fill",
                      (picked ? picked.has(t._id) : openId === t._id) ? "border-up-orange" : "border-border",
                    )}
                  >
                    <div className="flex gap-3">
                      {picked ? (
                        picked.has(t._id) ? (
                          <RiCheckboxCircleFill className="mt-2.5 h-5 w-5 shrink-0 text-up-orange" aria-hidden />
                        ) : (
                          <RiCheckboxBlankCircleLine className="mt-2.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                        )
                      ) : null}
                      <span className="relative h-fit">
                        <FeedbackTypeTile type={t.type} className="h-10 w-10" />
                        {t.unread ? <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-card bg-up-orange" aria-label="Needs a reply" /> : null}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{t.typeLabel}</span>
                          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{ago(t.lastMessageAt)}</span>
                        </div>
                        <p className={cn("mt-0.5 line-clamp-2 text-[15px] leading-snug text-foreground", t.unread ? "font-bold" : "font-semibold")}>{t.subject}</p>
                        {t.preview ? (
                          <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">
                            {t.preview.from === "staff" ? <span className="font-semibold text-up-orange-ink">UP team: </span> : null}{t.preview.text}
                          </p>
                        ) : null}
                        <div className="mt-2"><FeedbackStatusPill status={t.status} /></div>
                      </div>
                    </div>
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

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={chosen.length === 1 ? "Delete this conversation?" : `Delete ${chosen.length} conversations?`}
        description="It leaves this desk and the sender's Talk to UP list."
        confirmLabel="Delete"
        onConfirm={() => void remove()}
      />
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
