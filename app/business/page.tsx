"use client"

/**
 * UP Founders Batch 2027: the offer, then the business profile that is the
 * application. Sending it goes to Paystack, which returns to /business/dashboard.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { RiArrowRightLine, RiLoader4Line } from "react-icons/ri"
import { toast } from "sonner"

import { PageShell } from "@/components/layout/page-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/lib/auth-context"
import {
  applyToFounders,
  BUSINESS_CATEGORIES,
  getMyApplication,
  getOffer,
  PROGRAMME_AREAS,
  startFoundersPayment,
  type BusinessProfile,
} from "@/lib/founders-batch"
import { authHref, savePendingIntent } from "@/lib/pending-intent"
import { cn } from "@/lib/utils"

const EMPTY: BusinessProfile = { name: "", category: "", about: "", website: "", location: "", contactName: "", phone: "", goals: [] }

const STEPS = [
  "Create your business account.",
  "Complete your business profile below. That is your application.",
  "Complete your one-time payment of ₦300,000 plus 7.5% VAT (₦322,500 in total).",
]

const chip = (on: boolean) =>
  cn(
    "min-h-11 rounded-full border-[1.5px] px-4 text-sm font-semibold transition-colors",
    on ? "border-up-solid bg-up-solid text-up-on-solid" : "border-input bg-card text-muted-foreground hover:text-foreground",
  )

export default function BusinessPage() {
  const router = useRouter()
  const { user, isAuthenticated, isLoading } = useAuth()
  const [form, setForm] = useState<BusinessProfile>(EMPTY)
  const [checking, setChecking] = useState(true)
  const [sending, setSending] = useState(false)
  const [closed, setClosed] = useState<string | null>(null)

  useEffect(() => {
    getOffer()
      .then((o) => {
        if (!o.open) setClosed(o.full ? "All 50 spaces are filled." : "Applications closed on 31 January 2027.")
      })
      .catch(() => {}) // The server checks again when the form is sent.
  }, [])

  useEffect(() => {
    if (isLoading) return
    if (!isAuthenticated) {
      setChecking(false)
      return
    }
    let live = true
    getMyApplication()
      .then((app) => {
        if (!live) return
        if (app) router.replace("/business/dashboard")
        else setChecking(false)
      })
      .catch(() => live && setChecking(false))
    return () => {
      live = false
    }
  }, [isAuthenticated, isLoading, router])

  const set = <K extends keyof BusinessProfile>(key: K, value: BusinessProfile[K]) => setForm((f) => ({ ...f, [key]: value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.category) return void toast.error("Choose the type of business.")
    if (!form.goals.length) return void toast.error("Choose at least one thing you want from the programme.")
    setSending(true)
    try {
      await applyToFounders(form)
      // Straight on to Paystack. If it cannot open, the dashboard has the same button.
      const url = await startFoundersPayment().then((p) => p.authorizationUrl).catch(() => null)
      if (url) window.location.assign(url)
      else router.push("/business/dashboard")
    } catch (err) {
      toast.error((err as Error).message)
      setSending(false)
    }
  }

  const remember = () => savePendingIntent({ returnTo: "/business", source: "founders_batch" })

  return (
    <PageShell className="font-sans">
      <div className="mx-auto max-w-2xl space-y-8 py-6 sm:py-10">
        <header className="rounded-up-2xl bg-up-navy p-6 text-up-on-navy dark:bg-up-lead sm:p-9">
          <span className="inline-flex rounded-full bg-up-lime px-3 py-1 text-xs font-bold text-[#0B1233]">Applications close 31 January 2027</span>
          <h1 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">UP Founders Batch 2027</h1>
          <p className="mt-2 text-lg">50 companies. 12 months. One ecosystem built for growth.</p>
          <p className="mt-4 text-sm leading-relaxed text-up-on-navy-muted">
            A partner to help you get in front of the right people, connect with young talent and access opportunities to grow
            throughout the year.
          </p>
          <p className="mt-5 text-2xl font-bold">
            ₦300,000 <span className="text-sm font-medium text-up-on-navy-muted">+ 7.5% VAT. One-time payment.</span>
          </p>
        </header>

        <section>
          <h2 className="font-display text-xl font-bold">What you get</h2>
          <dl className="mt-3 divide-y divide-border rounded-up-2xl border border-border bg-card px-5">
            {PROGRAMME_AREAS.map((a) => (
              <div key={a.value} className="py-4">
                <dt className="font-semibold text-foreground">{a.label}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{a.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold">How to secure your place</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-foreground">
            {STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>

        <section id="apply" className="rounded-up-2xl border border-border bg-card p-5 sm:p-7">
          {isLoading || checking ? (
            <div className="flex justify-center py-10" role="status" aria-label="Loading">
              <RiLoader4Line className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
            </div>
          ) : closed ? (
            <p className="text-center font-semibold">{closed}</p>
          ) : !isAuthenticated ? (
            <div className="text-center">
              <h2 className="font-display text-xl font-bold">Create your business account</h2>
              <p className="mt-1 text-sm text-muted-foreground">Free to create. You come straight back here to apply.</p>
              <Button asChild size="lg" className="mt-5 h-14 w-full rounded-full text-[15px] font-bold">
                <Link href={authHref("/signup", { returnTo: "/business" })} onClick={remember}>
                  Create account <RiArrowRightLine className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Link
                href={authHref("/login", { returnTo: "/business" })}
                onClick={remember}
                className="mt-4 inline-block text-sm font-semibold underline underline-offset-4"
              >
                I already have an account
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold">Your business profile</h2>
                <p className="mt-1 text-sm text-muted-foreground">Applying as {user?.email}. Payment is the next step.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Business name</Label>
                <Input id="name" required minLength={2} maxLength={120} autoComplete="organization" value={form.name} onChange={(e) => set("name", e.target.value)} />
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Type of business</legend>
                <div className="flex flex-wrap gap-2">
                  {BUSINESS_CATEGORIES.map((c) => (
                    <button key={c.value} type="button" aria-pressed={form.category === c.value} onClick={() => set("category", c.value)} className={chip(form.category === c.value)}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-2">
                <Label htmlFor="about">What does your business do, and who is it for?</Label>
                <Textarea id="about" required minLength={20} maxLength={1000} rows={4} value={form.about} onChange={(e) => set("about", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website or social page (optional)</Label>
                <Input id="website" maxLength={300} inputMode="url" placeholder="yourbusiness.com" value={form.website ?? ""} onChange={(e) => set("website", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Where are you based?</Label>
                <Input id="location" required maxLength={120} placeholder="Lagos, Nigeria" value={form.location} onChange={(e) => set("location", e.target.value)} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="contact">Contact name</Label>
                  <Input id="contact" required maxLength={100} autoComplete="name" value={form.contactName} onChange={(e) => set("contactName", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone or WhatsApp</Label>
                  <Input id="phone" type="tel" required maxLength={30} autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                </div>
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">What do you want most from the programme?</legend>
                <div className="flex flex-wrap gap-2">
                  {PROGRAMME_AREAS.map((a) => {
                    const on = form.goals.includes(a.value)
                    return (
                      <button
                        key={a.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set("goals", on ? form.goals.filter((g) => g !== a.value) : [...form.goals, a.value])}
                        className={chip(on)}
                      >
                        {a.label}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
              <Button type="submit" size="lg" disabled={sending} className="h-14 w-full rounded-full text-[15px] font-bold">
                {sending ? "Opening Paystack" : "Apply and pay ₦322,500"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                ₦300,000 + ₦22,500 VAT (7.5%). Full refund within 7 days if no promotion has run.
              </p>
            </form>
          )}
        </section>
      </div>
    </PageShell>
  )
}
