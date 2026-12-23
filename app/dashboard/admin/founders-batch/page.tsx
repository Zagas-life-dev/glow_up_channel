"use client"

/** Admin: UP Founders Batch 2027 applications and payments. Nothing to approve. */

import { useCallback, useEffect, useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { RiInboxLine } from "react-icons/ri"
import { toast } from "sonner"

import { AdminShell } from "@/components/admin/admin-shell"
import { AdminCard, AdminEmpty, AdminSkeletonRows, AdminTabs } from "@/components/admin/ui"
import {
  BUSINESS_CATEGORIES,
  getFoundersApplications,
  PROGRAMME_AREAS,
  type AdminApplication,
  type ApplicationStatus,
} from "@/lib/founders-batch"

const TABS: { value: ApplicationStatus; label: string }[] = [
  { value: "paid", label: "Paid" },
  { value: "applied", label: "Applied, not paid" },
]

export default function AdminFoundersBatchPage() {
  const [status, setStatus] = useState<ApplicationStatus>("paid")
  const [rows, setRows] = useState<AdminApplication[]>([])
  const [counts, setCounts] = useState<Record<ApplicationStatus, number> | null>(null)
  const [loading, setLoading] = useState(true)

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

  return (
    <AdminShell
      description={`UP Founders Batch 2027. ${counts?.paid ?? 0} of 50 spaces paid. Businesses apply and pay ₦322,500 (VAT included) themselves.`}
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
            </AdminCard>
          ))
        )}
      </div>
    </AdminShell>
  )
}
