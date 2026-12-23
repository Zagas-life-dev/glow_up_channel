"use client"

/** Admin: UP Founders Batch 2027 applications. Selecting one opens its payment. */

import { useCallback, useEffect, useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { RiCheckLine, RiCloseLine, RiInboxLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AdminCard, AdminEmpty, AdminSkeletonRows, AdminTabs } from "@/components/admin/ui"
import { Button } from "@/components/ui/button"
import {
  BUSINESS_CATEGORIES,
  getFoundersApplications,
  PROGRAMME_AREAS,
  reviewFoundersApplication,
  type AdminApplication,
  type ApplicationStatus,
} from "@/lib/founders-batch"

const TABS: { value: ApplicationStatus; label: string }[] = [
  { value: "applied", label: "Waiting" },
  { value: "selected", label: "Selected, not paid" },
  { value: "paid", label: "Paid" },
  { value: "declined", label: "Declined" },
]

export default function AdminFoundersBatchPage() {
  const [status, setStatus] = useState<ApplicationStatus>("applied")
  const [rows, setRows] = useState<AdminApplication[]>([])
  const [counts, setCounts] = useState<Record<ApplicationStatus, number> | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getFoundersApplications(status)
      setRows(data.applications)
      setCounts(data.counts)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => {
    void load()
  }, [load])

  const decide = async (id: string, decision: "selected" | "declined") => {
    setBusy(id)
    try {
      await reviewFoundersApplication(id, decision)
      toast.success(decision === "selected" ? "Selected. They have been told, and payment is open." : "Declined. Their dashboard now says so.")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(null)
      void load()
    }
  }

  const held = counts ? counts.selected + counts.paid : 0

  return (
    <AdminShell
      description={`UP Founders Batch 2027. ${held} of 50 spaces held, ${counts?.paid ?? 0} paid. Selecting a business opens its ₦300,000 payment.`}
      onRefresh={load}
      refreshing={loading}
    >
      <div className="space-y-5">
        <AdminTabs value={status} onChange={setStatus} options={TABS.map((t) => ({ ...t, count: counts?.[t.value] }))} />
        {loading && rows.length === 0 ? (
          <AdminSkeletonRows rows={4} />
        ) : rows.length === 0 ? (
          <AdminEmpty icon={RiInboxLine} title="Nothing here" />
        ) : (
          rows.map((r) => (
            <AdminCard key={r._id} className="p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold text-foreground">{r.business.name}</h2>
                <span className="text-[12px] text-muted-foreground">{formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</span>
              </div>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {[BUSINESS_CATEGORIES.find((c) => c.value === r.business.category)?.label, r.business.location, r.business.contactName, r.business.phone, r.email].filter(Boolean).join(" · ")}
              </p>
              {r.business.website ? (
                <a href={r.business.website} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-[13px] underline">
                  {r.business.website}
                </a>
              ) : null}
              <p className="mt-2 whitespace-pre-line text-sm text-foreground">{r.business.about}</p>
              <p className="mt-2 text-[13px] text-muted-foreground">
                Wants: {PROGRAMME_AREAS.filter((a) => r.business.goals.includes(a.value)).map((a) => a.label).join(", ")}
              </p>
              {r.reference ? <p className="mt-2 text-[13px] font-medium">Paid ₦{(r.amountNgn ?? 0).toLocaleString()} · {r.reference}</p> : null}
              {r.extraPayments.length ? (
                <p className="mt-1 text-[13px] font-semibold text-destructive">Charged twice, refund: {r.extraPayments.join(", ")}</p>
              ) : null}
              {r.status !== "paid" ? (
                <div className="mt-3 flex gap-2">
                  {r.status !== "selected" ? (
                    <Button type="button" disabled={busy === r._id} onClick={() => decide(r._id, "selected")} className="h-10">
                      <RiCheckLine className="mr-1.5 h-4 w-4" aria-hidden /> Select
                    </Button>
                  ) : null}
                  {r.status !== "declined" ? (
                    <Button type="button" variant="outline" disabled={busy === r._id} onClick={() => decide(r._id, "declined")} className="h-10">
                      <RiCloseLine className="mr-1.5 h-4 w-4" aria-hidden /> Decline
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </AdminCard>
          ))
        )}
      </div>
    </AdminShell>
  )
}
