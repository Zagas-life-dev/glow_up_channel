"use client"

/**
 * Admin: one member, everything we know about them.
 *
 * Who they are (account, profile answers), how they arrived (sign-up method,
 * channel, who shared UP with them), what they did (totals and a day-by-day
 * timeline of visits, searches, saves, applies, outcomes, surveys, messages,
 * payments), whether they have gone quiet, and the account actions: approve,
 * switch off, change role, delete their tracking data.
 */

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bookmark,
  CircleDot,
  CreditCard,
  Eye,
  LogIn,
  MessageSquare,
  MousePointerClick,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { MonitorAssignmentsPanel } from "@/components/admin/monitor-assignments-panel"
import { AdminSection, AdminSkeletonRows, AdminSkeletonStats } from "@/components/admin/ui"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import ApiClient from "@/lib/api-client"
import { useAuth } from "@/lib/auth-context"
import { heardFromLabel } from "@/lib/heard-from"
import { channelLabel } from "@/lib/analytics/shares"
import {
  MEDIUM_NAMES,
  OUTCOME_LABELS,
  ROLE_OPTIONS,
  ago,
  byDay,
  deleteTracking,
  fetchPerson,
  methodLabel,
  personSummary,
  roleLabel,
  type PersonInsight,
  type TimelineKind,
} from "@/lib/admin/people"
import { naira } from "@/lib/analytics/retention"
import { ROLES } from "@/lib/roles"

const FILTERS: { id: string; label: string; kinds: TimelineKind[] | null }[] = [
  { id: "all", label: "Everything", kinds: null },
  { id: "visits", label: "Visits and searches", kinds: ["visit", "search"] },
  { id: "applying", label: "Saves and applies", kinds: ["save", "apply", "link", "outcome", "survey", "action"] },
  { id: "messages", label: "Messages", kinds: ["message"] },
  { id: "account", label: "Account and payments", kinds: ["account", "payment", "problem"] },
]

const KIND_ICON: Record<TimelineKind, typeof Eye> = {
  visit: Eye,
  search: Search,
  apply: Send,
  link: MousePointerClick,
  save: Bookmark,
  action: CircleDot,
  outcome: UserCheck,
  survey: MessageSquare,
  account: LogIn,
  problem: AlertTriangle,
  payment: CreditCard,
  message: Bell,
}

const date = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—")
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
const label = (s: string | undefined | null) => (s ? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "—")

function yearsOld(dob: string | null): string | null {
  if (!dob) return null
  const d = new Date(dob)
  if (Number.isNaN(d.getTime())) return null
  const now = new Date()
  let y = now.getFullYear() - d.getFullYear()
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) y--
  return y > 0 && y < 120 ? `${y}` : null
}

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-border/60 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-4 py-2 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-muted-foreground">{k}</dt>
          <dd className="min-w-0 text-right text-foreground">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  )
}

function Chips({ items }: { items?: string[] }) {
  if (!items?.length) return <span className="text-muted-foreground">—</span>
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {items.map((i) => (
        <span key={i} className="rounded-full bg-muted px-2 py-0.5 text-xs text-foreground">
          {label(i)}
        </span>
      ))}
    </span>
  )
}

function Stat({ value, name }: { value: number; name: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3" data-person-stat={name}>
      <p className="text-xl font-semibold tabular-nums text-foreground">{value.toLocaleString()}</p>
      <p className="text-xs text-muted-foreground">{name}</p>
    </div>
  )
}

export default function AdminPerson() {
  const { user: me, isLoading: authLoading } = useAuth()
  const params = useParams()
  const id = params.id as string
  const [data, setData] = useState<PersonInsight | null>(null)
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [filter, setFilter] = useState("all")
  const [busy, setBusy] = useState<string | null>(null)
  const [role, setRole] = useState<string>("")
  const [confirmDelete, setConfirmDelete] = useState(false)
  const allowed = me?.role === "super_admin"

  const load = useCallback(async () => {
    if (!allowed) return
    setLoading(true)
    try {
      const d = await fetchPerson(id)
      setData(d)
      setRole(d.account.role)
      setMissing(false)
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not load this member"
      if (/not found/i.test(msg)) setMissing(true)
      else toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [allowed, id])

  useEffect(() => {
    if (!authLoading) void load()
  }, [authLoading, load])

  const timeline = useMemo(() => {
    const kinds = FILTERS.find((f) => f.id === filter)?.kinds
    return byDay((data?.timeline ?? []).filter((e) => !kinds || kinds.includes(e.kind)))
  }, [data, filter])

  const act = async <T,>(key: string, fn: () => Promise<T>, done: string | ((r: T) => string)) => {
    setBusy(key)
    try {
      const r = await fn()
      toast.success(typeof done === "function" ? done(r) : done)
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not work")
    } finally {
      setBusy(null)
    }
  }

  const changeRole = async () => {
    if (!data || role === data.account.role) return
    const a = data.account
    const [first, ...rest] = (a.name ?? "").split(" ")
    const response = await ApiClient.makeAuthenticatedRequest(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/users/${a.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      // The endpoint wants all four fields filled.
      body: JSON.stringify({ firstName: first || a.email.split("@")[0], lastName: rest.join(" ") || "—", email: a.email, role }),
    })
    const json = await response.json().catch(() => null)
    if (!response.ok || !json?.success) throw new Error(json?.message || "Could not change the role")
  }

  const a = data?.account
  const s = data?.signup
  const p = data?.profile
  const act7 = data?.activity
  const where = p ? [p.city, p.province, p.country].filter(Boolean).join(", ") : ""

  return (
    <AdminShell
      title={a ? a.name || a.email.split("@")[0] : "Member"}
      description={a?.email}
      requireSuperAdmin
      width="wide"
      onRefresh={load}
      refreshing={loading}
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/admin/users">
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />
            All users
          </Link>
        </Button>
      }
    >
      {missing ? (
        <AdminSection>
          <p className="py-6 text-center text-sm text-muted-foreground">There is no member with this id. They may have deleted their account.</p>
        </AdminSection>
      ) : !data ? (
        <div className="space-y-6">
          <AdminSkeletonStats count={6} />
          <AdminSkeletonRows rows={8} />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col gap-2" data-person-summary>
            <p className="text-sm text-foreground">{personSummary(data)}</p>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {data.atRisk && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-800 dark:text-amber-300" data-flag="at-risk">
                  <AlertTriangle className="h-3 w-3" aria-hidden />
                  Gone quiet: {data.atRisk.daysAway ?? "14+"} days away
                </span>
              )}
              {!a!.emailVerified && <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Email not confirmed</span>}
              {!a!.isActive && <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-red-700 dark:text-red-300">Account switched off</span>}
              {a!.status === "pending" && <span className="rounded-full bg-muted px-2 py-0.5 text-foreground">Waiting for approval</span>}
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-foreground">
                <ShieldCheck className="h-3 w-3" aria-hidden />
                {roleLabel(a!.role)}
              </span>
            </div>
          </div>

          <section aria-label="Activity totals" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat value={act7!.visits} name="Visits" />
            <Stat value={act7!.activeDays} name="Days active" />
            <Stat value={act7!.listingsOpened} name="Listings opened" />
            <Stat value={act7!.searches} name="Searches" />
            <Stat value={act7!.saves} name="Saves" />
            <Stat value={act7!.applyClicks} name="Apply clicks" />
          </section>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <AdminSection title="What they did" description={`Newest first. ${data.timeline.length >= 150 ? "The latest 150 things." : `${data.timeline.length} things in all.`}`}>
              <div className="-mx-1 mb-4 overflow-x-auto px-1">
                <div className="flex gap-2" role="tablist" aria-label="Filter the timeline">
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      role="tab"
                      aria-selected={filter === f.id}
                      onClick={() => setFilter(f.id)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${filter === f.id ? "border-foreground bg-foreground text-background" : "border-border text-foreground hover:bg-muted"}`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              {!timeline.length ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Nothing recorded here.</p>
              ) : (
                <ol className="space-y-5" data-timeline>
                  {timeline.map((d) => (
                    <li key={d.day}>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{d.day}</p>
                      <ol className="space-y-2 border-l border-border pl-4">
                        {d.items.map((e, i) => {
                          const Icon = KIND_ICON[e.kind] ?? CircleDot
                          return (
                            <li key={`${e.at}-${i}`} className="relative" data-event={e.kind}>
                              <span className={`absolute -left-[25px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-background ${e.kind === "problem" ? "text-amber-600" : "text-muted-foreground"}`}>
                                <Icon className="h-3.5 w-3.5" aria-hidden />
                              </span>
                              <p className="text-sm text-foreground">
                                {e.text}
                                {e.detail && <span className="text-muted-foreground"> · {MEDIUM_NAMES[e.detail] ?? e.detail}</span>}
                              </p>
                              <p className="text-xs text-muted-foreground">{time(e.at)}</p>
                            </li>
                          )
                        })}
                      </ol>
                    </li>
                  ))}
                </ol>
              )}
            </AdminSection>

            <div className="space-y-6">
              <AdminSection title="How they joined">
                <Facts
                  rows={[
                    ["Joined", date(a!.joinedAt)],
                    ["Signed up with", methodLabel(s!.method)],
                    ["Came from", s!.source],
                    [
                      "Shared with them by",
                      s!.referral?.sharerId ? (
                        <Link href={`/dashboard/admin/users/${s!.referral.sharerId}`} className="text-primary hover:underline">
                          {s!.referral.sharer ?? "A member"}
                        </Link>
                      ) : s!.referral ? (
                        "Someone not signed in"
                      ) : (
                        "—"
                      ),
                    ],
                    ["Shared on", s!.referral ? `${channelLabel(s!.referral.channel)}${s!.referral.viaPlaylist ? " (a playlist)" : ""}` : "—"],
                    ["Told us they heard from", s!.heardFrom ? `${heardFromLabel(s!.heardFrom.source)}${s!.heardFrom.detail ? `: ${s!.heardFrom.detail}` : ""}` : "—"],
                  ]}
                />
              </AdminSection>

              <AdminSection title="Account">
                <Facts
                  rows={[
                    ["Email", a!.email],
                    ["Email confirmed", a!.emailVerified ? "Yes" : "No"],
                    ["Phone", a!.phone || "—"],
                    ["Age", yearsOld(a!.dateOfBirth) ?? "—"],
                    ["Last signed in", a!.lastLoginAt ? `${date(a!.lastLoginAt)} (${ago(a!.lastLoginAt)})` : "—"],
                    ["First seen", date(act7!.firstSeenAt)],
                    ["Last seen", act7!.lastSeenAt ? ago(act7!.lastSeenAt) : "—"],
                    ["Browsers used", a!.browsers.toLocaleString()],
                  ]}
                />
              </AdminSection>

              <AdminSection title="Profile answers" description={p?.completionPercentage != null ? `${Math.round(p.completionPercentage)}% filled in.` : undefined}>
                {p ? (
                  <Facts
                    rows={[
                      ["Lives in", where || "—"],
                      ["Career stage", label(p.careerStage)],
                      ["Education", label(p.educationLevel)],
                      ["Studies", [p.fieldOfStudy, p.institution].filter(Boolean).join(", ") || "—"],
                      ["Interests", <Chips key="i" items={p.interests} />],
                      ["Sectors", <Chips key="s" items={p.industrySectors} />],
                      ["Skills", <Chips key="k" items={p.skills} />],
                    ]}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">They have not filled in a profile.</p>
                )}
              </AdminSection>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <AdminSection title="After applying" description="What they told us about listings they applied to.">
              {act7!.outcomes.length ? (
                <Facts rows={act7!.outcomes.map((o) => [OUTCOME_LABELS[o.status] ?? label(o.status), o.count.toLocaleString()])} />
              ) : (
                <p className="text-sm text-muted-foreground">No applications tracked.</p>
              )}
            </AdminSection>

            <AdminSection title="How they arrive" description="How their visits started, and on what.">
              {act7!.cameFrom.length || act7!.devices.length ? (
                <Facts
                  rows={[
                    ...act7!.cameFrom.slice(0, 4).map((m) => [MEDIUM_NAMES[m.medium] ?? label(m.medium), `${m.visits} ${m.visits === 1 ? "visit" : "visits"}`] as [string, string]),
                    ...act7!.devices.slice(0, 3).map((d) => [`${label(d.device)}, ${d.os}`, `${d.views} pages`] as [string, string]),
                  ]}
                />
              ) : (
                <p className="text-sm text-muted-foreground">No visits recorded.</p>
              )}
            </AdminSection>

            <AdminSection title="Messages we sent" description="Push and email, and how many they opened.">
              {data.messages.length ? (
                <Facts rows={data.messages.slice(0, 6).map((m) => [`${m.channel === "email" ? "Email" : "Push"}: ${label(m.kind)}`, `${m.opened} of ${m.sent} opened`])} />
              ) : (
                <p className="text-sm text-muted-foreground">Nothing sent yet.</p>
              )}
            </AdminSection>

            <AdminSection title="Payments" description="Work with us orders made with this email.">
              {data.payments.length ? (
                <Facts rows={data.payments.map((o) => [`${date(o.createdAt)} · ${label(o.track)}`, `${naira(o.amountNg)} ${o.status === "paid" ? "paid" : `(${label(o.status)})`}`])} />
              ) : (
                <p className="text-sm text-muted-foreground">No orders.</p>
              )}
            </AdminSection>

            <AdminSection title="Other activity">
              <Facts
                rows={[
                  ["Pages viewed", act7!.pageViews.toLocaleString()],
                  ["Likes", act7!.likes.toLocaleString()],
                  ["Shares", act7!.shares.toLocaleString()],
                  ["Playlists made", act7!.playlists.toLocaleString()],
                  ["Survey answers", act7!.surveysAnswered.toLocaleString()],
                ]}
              />
            </AdminSection>

            <AdminSection title="Account actions">
              <div className="space-y-4" data-person-actions>
                {a!.status === "pending" && (
                  <div className="flex gap-2">
                    <Button className="flex-1" disabled={!!busy} onClick={() => act("approve", () => ApiClient.approveUser(a!.id), "Approved")}>
                      <UserCheck className="mr-1.5 h-4 w-4" aria-hidden />
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      disabled={!!busy}
                      onClick={() => {
                        const why = window.prompt("Why are you rejecting this account?")
                        if (why?.trim()) void act("reject", () => ApiClient.rejectUser(a!.id, why.trim()), "Rejected")
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                )}
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">Role</p>
                  <div className="flex gap-2">
                    <Select value={role} onValueChange={setRole}>
                      <SelectTrigger className="flex-1" aria-label="Role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLE_OPTIONS.map((r) => (
                          <SelectItem key={r.value} value={r.value}>
                            {r.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button variant="outline" disabled={!!busy || role === a!.role} onClick={() => act("role", changeRole, `Role changed to ${roleLabel(role)}`)}>
                      Save
                    </Button>
                  </div>
                </div>
                <Button
                  variant={a!.isActive ? "outline" : "default"}
                  className="w-full"
                  disabled={!!busy || a!.id === me?._id}
                  onClick={() => act("toggle", () => ApiClient.toggleUserStatus(a!.id, !a!.isActive), a!.isActive ? "Account switched off" : "Account switched on")}
                >
                  {a!.isActive ? <UserX className="mr-1.5 h-4 w-4" aria-hidden /> : <UserCheck className="mr-1.5 h-4 w-4" aria-hidden />}
                  {a!.isActive ? "Switch account off" : "Switch account on"}
                </Button>
                <Button variant="outline" className="w-full text-red-700 hover:text-red-800 dark:text-red-400" disabled={!!busy} onClick={() => setConfirmDelete(true)} data-delete-tracking>
                  <Trash2 className="mr-1.5 h-4 w-4" aria-hidden />
                  Delete their tracking data
                </Button>
              </div>
            </AdminSection>
          </div>

          {a!.role === ROLES.MONITOR && <MonitorAssignmentsPanel monitorId={a!.id} />}

          <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {a!.name || a!.email}&apos;s tracking data?</AlertDialogTitle>
                <AlertDialogDescription>
                  Their visits, searches, clicks, sign-in steps, survey answers and messages log are removed for good, here and in PostHog. Their account, saved items and applications stay. Use this when they ask us to.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-red-600 text-white hover:bg-red-700"
                  data-confirm-delete
                  onClick={() => void act("delete", () => deleteTracking(a!.email), (n) => `Tracking data deleted (${n.toLocaleString()} records)`)}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </AdminShell>
  )
}
