"use client"

/**
 * The desk on each Work with us card: the /work-with-up skill's verdict, the
 * special-case flag, and every reply as an editable draft with a Send button.
 *
 * Everything here is saved on the server (backend work_with_us_desk), so the
 * skill on any machine and this page on any device see the same drafts. Send
 * goes through the backend's one-time lock: once a reply is sent it shows
 * "Sent" everywhere and can't be sent or edited again.
 */
import { useEffect, useMemo, useState } from "react"
import { RiCheckLine, RiFileCopyLine, RiLoader4Line, RiSave3Line, RiSendPlaneLine, RiStarLine } from "react-icons/ri"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import { TEMPLATES, type MailContext } from "./mail"

export type DeskDraft = { to: string; subject: string; body: string; by?: string; at?: string }
export type DeskSend = { kind: string; to: string; subject: string; status: string; at: string; by: string; via: string }
export type Desk = {
  verdict: { action: string; why: string; by: string; at: string } | null
  special: { ask: string; why: string; by: string; at: string } | null
  drafts: Record<string, DeskDraft>
  sends: DeskSend[]
}

export const EMPTY_DESK: Desk = { verdict: null, special: null, drafts: {}, sends: [] }

const VERDICT: Record<string, { label: string; tone: string }> = {
  approve: { label: "UP desk: approve", tone: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
  clarify: { label: "UP desk: ask for a fix", tone: "bg-orange-500/15 text-orange-700 border-orange-500/30" },
  ask: { label: "UP desk: ask for a fix", tone: "bg-orange-500/15 text-orange-700 border-orange-500/30" },
  reject: { label: "UP desk: reject", tone: "bg-red-500/15 text-red-700 border-red-500/30" },
  cant_deliver: { label: "UP desk: can't deliver", tone: "bg-red-500/15 text-red-700 border-red-500/30" },
  hold: { label: "UP desk: needs you", tone: "bg-amber-500/15 text-amber-700 border-amber-500/30" },
}

const KIND_LABEL: Record<string, string> = {
  approved: "Approved", clarify: "Ask for a fix", rejected: "Rejected", special: "Special case",
  paid: "Paid order", nudge: "Payment nudge", holding: "Holding reply", pitch: "Pitch", other: "Reply",
}

const BAD_TLD = /\.(con|comi|cmo|ocm|coom)$/i
const OK_EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i

function token(): string {
  if (typeof window === "undefined") return ""
  return localStorage.getItem("accessToken") ?? ""
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

export async function deskPost(path: "" | "send", payload: unknown) {
  const response = await fetch(`/work-with-us/api/admin/desk${path ? `/${path}` : ""}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  const json = await response.json().catch(() => null)
  return { ok: response.ok, status: response.status, json }
}

/** One reply: editable until sent, then locked for good. */
function Composer({
  refId, kind, draft, sent, fresh, onChange,
}: {
  refId: string
  kind: string
  draft: DeskDraft
  sent: DeskSend | undefined
  /** Started from a template here and not saved yet. */
  fresh?: boolean
  onChange: () => void
}) {
  const [to, setTo] = useState(draft.to)
  const [subject, setSubject] = useState(draft.subject)
  const [body, setBody] = useState(draft.body)
  const [busy, setBusy] = useState<"save" | "send" | null>(null)
  useEffect(() => { setTo(draft.to); setSubject(draft.subject); setBody(draft.body) }, [draft.to, draft.subject, draft.body])

  const locked = Boolean(sent)
  const dirty = Boolean(fresh) || to !== draft.to || subject !== draft.subject || body !== draft.body
  const badTo = !OK_EMAIL.test(to.trim()) || BAD_TLD.test(to.trim())
  const left = /\[[A-Z /]{4,}\]/.test(body)

  const save = async () => {
    setBusy("save")
    const r = await deskPost("", { items: [{ ref: refId, drafts: [{ kind, to, subject, body }] }] })
    setBusy(null)
    const problem = r.json?.results?.[0]?.problems?.[0] ?? r.json?.error
    if (!r.ok || r.json?.results?.[0]?.outcome !== "saved") return toast.error(problem || "Could not save the draft")
    toast.success("Draft saved: every device sees it now")
    onChange()
  }

  const send = async () => {
    if (!window.confirm(`Send this email to ${to.trim()}?\n\nSubject: ${subject.trim()}\n\nIt can only be sent once.`)) return
    setBusy("send")
    const r = await deskPost("send", { ref: refId, kind, to: to.trim(), subject: subject.trim(), body })
    setBusy(null)
    const out = r.json ?? {}
    if (out.outcome === "sent") toast.success(`Sent to ${out.to}`)
    else if (out.outcome === "already_sent") toast.message(`Already sent${out.at ? ` ${when(out.at)}` : ""}${out.by ? ` by ${out.by}` : ""}. Not sent again.`)
    else toast.error(out.problem || out.error || "Not sent")
    onChange()
  }

  return (
    <div className={`rounded-xl border p-3 ${locked ? "border-emerald-500/30 bg-emerald-500/5" : "border-border/70 bg-background"}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium">{KIND_LABEL[kind] ?? kind}</span>
        {locked ? (
          <Badge variant="outline" className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30">
            Sent {when(sent!.at)} · {sent!.by}
          </Badge>
        ) : badTo ? (
          <Badge variant="outline" className="bg-red-500/15 text-red-700 border-red-500/30">Fix the address</Badge>
        ) : dirty ? (
          <Badge variant="outline" className="bg-amber-500/15 text-amber-700 border-amber-500/30">Edited, not saved</Badge>
        ) : (
          <Badge variant="outline">Not sent</Badge>
        )}
        {draft.by && !locked ? <span className="text-muted-foreground">draft by {draft.by}</span> : null}
      </div>
      <label className="block text-xs text-muted-foreground">To
        <input value={to} readOnly={locked} onChange={(e) => setTo(e.target.value)}
          className="mt-0.5 w-full rounded-lg border border-border bg-transparent px-2 py-1 text-sm text-foreground read-only:opacity-70" />
      </label>
      <label className="mt-2 block text-xs text-muted-foreground">Subject
        <input value={subject} readOnly={locked} onChange={(e) => setSubject(e.target.value)}
          className="mt-0.5 w-full rounded-lg border border-border bg-transparent px-2 py-1 text-sm text-foreground read-only:opacity-70" />
      </label>
      <label className="mt-2 block text-xs text-muted-foreground">Message
        <textarea value={body} readOnly={locked} onChange={(e) => setBody(e.target.value)} rows={8}
          className="mt-0.5 w-full rounded-lg border border-border bg-transparent px-2 py-1 font-mono text-[13px] text-foreground read-only:opacity-70" />
      </label>
      {left && !locked ? <p className="mt-1 text-xs text-red-600">Fill in the [BRACKETS] before sending.</p> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" disabled={locked || badTo || left || busy !== null} onClick={send}>
          {busy === "send" ? <RiLoader4Line className="mr-2 h-4 w-4 animate-spin" /> : locked ? <RiCheckLine className="mr-2 h-4 w-4" /> : <RiSendPlaneLine className="mr-2 h-4 w-4" />}
          {locked ? "Sent" : busy === "send" ? "Sending…" : "Send email"}
        </Button>
        {!locked && (
          <Button size="sm" variant="outline" disabled={!dirty || busy !== null} onClick={save}>
            <RiSave3Line className="mr-2 h-4 w-4" /> Save draft
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => { void navigator.clipboard.writeText(body); toast.success("Copied") }}>
          <RiFileCopyLine className="mr-2 h-4 w-4" /> Copy
        </Button>
      </div>
    </div>
  )
}

/** Verdict + special banner + drafts, and a picker to start a new reply from a template. */
export function DeskPanel({
  refId, email, desk, mail, onChange,
}: {
  refId: string
  email: string
  desk: Desk | null | undefined
  mail?: MailContext
  onChange: () => void
}) {
  const d = desk ?? EMPTY_DESK
  const [local, setLocal] = useState<Record<string, DeskDraft>>({})
  const drafts = useMemo(() => ({ ...local, ...d.drafts }), [local, d.drafts])
  const sentBy = useMemo(() => {
    const m = new Map<string, DeskSend>()
    for (const s of d.sends) if (s.status === "sent" || s.status === "sending") m.set(s.kind, s)
    return m
  }, [d.sends])
  // A reply that was sent but whose draft row is gone still shows, locked.
  const kinds = [...new Set([...Object.keys(drafts), ...sentBy.keys()])]

  const startFrom = (id: string) => {
    if (!id || !mail) return
    const t = TEMPLATES.find((x) => x.id === id)
    if (!t) return
    const kind = id === "clarification" ? "clarify" : id
    let subject = t.subject(mail)
    // The send lock matches address + subject, so the order ID keeps a repeat customer's next order sendable.
    if (!subject.includes(mail.orderRef)) subject = `${subject} (${mail.ref})`
    setLocal((cur) => ({ ...cur, [kind]: { to: email, subject, body: t.body(mail) } }))
  }

  return (
    <div className="mt-4 space-y-3">
      {(d.verdict || d.special) && (
        <div className="flex flex-wrap items-start gap-2 text-sm">
          {d.special && (
            <div className="w-full rounded-xl border border-violet-500/30 bg-violet-500/10 p-3">
              <p className="flex items-center gap-1 font-medium text-violet-700"><RiStarLine className="h-4 w-4" /> Special case: {d.special.ask}</p>
              {d.special.why ? <p className="mt-1 text-muted-foreground">{d.special.why}</p> : null}
            </div>
          )}
          {d.verdict && (
            <div className="w-full">
              <Badge variant="outline" className={VERDICT[d.verdict.action]?.tone ?? ""}>{VERDICT[d.verdict.action]?.label ?? d.verdict.action}</Badge>
              <span className="ml-2 text-muted-foreground">{d.verdict.why}</span>
              <span className="ml-2 text-xs text-muted-foreground">· {d.verdict.by}, {when(d.verdict.at)}</span>
            </div>
          )}
        </div>
      )}

      {kinds.map((kind) => {
        const sent = sentBy.get(kind)
        const draft = drafts[kind] ?? (sent ? { to: sent.to, subject: sent.subject, body: "(sent: text kept in the send log)" } : null)
        return draft ? <Composer key={kind} refId={refId} kind={kind} draft={draft} sent={sent} fresh={!d.drafts[kind] && !sent} onChange={onChange} /> : null
      })}

      {mail && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          New reply from a template:
          <select className="rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground" value=""
            onChange={(e) => startFrom(e.target.value)}>
            <option value="">Pick one…</option>
            {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}
