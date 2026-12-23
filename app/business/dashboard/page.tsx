"use client"

/**
 * The business dashboard until it opens on 15 January 2027: a "coming" screen with
 * the state of the application, and the payment once the business is selected.
 * Paystack returns here with ?reference=.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { RiCheckLine, RiLoader4Line } from "react-icons/ri"
import { toast } from "sonner"

import { PageShell } from "@/components/layout/page-shell"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import {
  BUSINESS_CATEGORIES,
  confirmFoundersPayment,
  getMyApplication,
  startFoundersPayment,
  type ApplicationStatus,
  type FoundersApplication,
} from "@/lib/founders-batch"
import { authHref } from "@/lib/pending-intent"
import { cn } from "@/lib/utils"

const STATE: Record<ApplicationStatus, { title: string; body: string }> = {
  applied: { title: "Application received", body: "We are reviewing it. You will get a notification on UP when you are selected, and payment opens here." },
  selected: { title: "You have been selected", body: "Complete your one-time payment by 31 January 2027 to secure your place." },
  paid: { title: "Your place is confirmed", body: "Payment received. Welcome to the UP Founders Batch 2027." },
  declined: { title: "Not selected this time", body: "Thank you for applying. We could not offer your business a place in this batch, and nothing was charged." },
}

const STEPS = ["Applied", "Selected", "Paid"]
const DONE: Record<ApplicationStatus, number> = { applied: 1, selected: 2, paid: 3, declined: 1 }

export default function BusinessDashboardPage() {
  const router = useRouter()
  const { isAuthenticated, isLoading } = useAuth()
  const [app, setApp] = useState<FoundersApplication | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [paying, setPaying] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    const reference = new URLSearchParams(window.location.search).get("reference")
    if (reference) {
      try {
        if (!(await confirmFoundersPayment(reference))) toast.error("That payment did not go through. You can try again.")
      } catch (err) {
        toast.error((err as Error).message)
      }
      window.history.replaceState({}, "", "/business/dashboard")
    }
    try {
      const mine = await getMyApplication()
      if (mine) setApp(mine)
      else router.replace("/business")
    } catch (err) {
      setError((err as Error).message)
    }
  }, [router])

  useEffect(() => {
    if (isLoading) return
    if (isAuthenticated) void load()
    // Keeps ?reference= so a signed-out return from Paystack still confirms.
    else router.replace(authHref("/login", { returnTo: `/business/dashboard${window.location.search}` }))
  }, [isAuthenticated, isLoading, load, router])

  const pay = async () => {
    setPaying(true)
    try {
      window.location.assign((await startFoundersPayment()).authorizationUrl)
    } catch (err) {
      toast.error((err as Error).message)
      setPaying(false)
      void load()
    }
  }

  if (!app) {
    return (
      <PageShell className="font-sans">
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center" role="status">
          {error ? (
            <>
              <p className="font-semibold">{error}</p>
              <Button onClick={() => void load()}>Try again</Button>
            </>
          ) : (
            <RiLoader4Line className="h-7 w-7 animate-spin text-muted-foreground" aria-label="Loading your dashboard" />
          )}
        </div>
      </PageShell>
    )
  }

  const b = app.business
  const rows: [string, string][] = [
    ["Business", b.name],
    ["Type", BUSINESS_CATEGORIES.find((c) => c.value === b.category)?.label ?? b.category],
    ["Based in", b.location],
    ["Contact", `${b.contactName}, ${b.phone}`],
    ...(b.website ? [["Website", b.website] as [string, string]] : []),
    ...(app.status === "paid" && app.reference ? [["Payment", `₦${(app.amountNgn ?? 0).toLocaleString()} · ${app.reference}`] as [string, string]] : []),
  ]

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-2xl space-y-5 py-6 sm:py-10">
        {app.status !== "declined" ? (
          <header className="rounded-up-2xl bg-up-navy p-7 text-center text-up-on-navy dark:bg-up-lead sm:p-12">
            <p className="text-sm font-semibold text-up-on-navy-muted">{b.name}</p>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-5xl">Coming 15 January 2027</h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-up-on-navy-muted">
              Your UP business dashboard opens here. Your details are saved, so there is nothing to set up again.
            </p>
          </header>
        ) : null}

        <section className="rounded-up-2xl border border-border bg-card p-5 sm:p-7">
          <h2 className="font-display text-xl font-bold">{STATE[app.status].title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{STATE[app.status].body}</p>
          {app.status !== "declined" ? (
            <ol className="mt-5 grid grid-cols-3 gap-2">
              {STEPS.map((s, i) => {
                const done = i < DONE[app.status]
                return (
                  <li key={s} className={cn("border-t-4 pt-2 text-sm font-semibold", done ? "border-up-orange text-foreground" : "border-border text-muted-foreground")}>
                    <span className="inline-flex items-center gap-1">
                      {done ? <RiCheckLine className="h-4 w-4" aria-hidden /> : null}
                      {s}
                      <span className="sr-only">{done ? "done" : "not yet"}</span>
                    </span>
                  </li>
                )
              })}
            </ol>
          ) : null}
          {app.status === "selected" ? (
            <>
              <Button size="lg" onClick={pay} disabled={paying} className="mt-6 h-14 w-full rounded-full text-[15px] font-bold">
                {paying ? "Opening Paystack" : "Pay ₦300,000"}
              </Button>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                One payment for 12 months. Full refund within 7 days if no promotion has run.
              </p>
            </>
          ) : null}
        </section>

        <section className="rounded-up-2xl border border-border bg-card px-5 py-2 sm:px-7">
          <dl className="divide-y divide-border">
            {rows.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:gap-4">
                <dt className="w-28 shrink-0 text-sm text-muted-foreground">{k}</dt>
                <dd className="min-w-0 break-words text-sm font-medium text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <p className="text-center text-sm text-muted-foreground">
          Something to change or ask?{" "}
          <Link href="/feedback" className="font-semibold text-foreground underline underline-offset-4">
            Talk to UP
          </Link>
        </p>
      </div>
    </PageShell>
  )
}
