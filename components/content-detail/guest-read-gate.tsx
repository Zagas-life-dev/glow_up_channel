"use client"

/**
 * Listing pages are for members: a signed-out visitor sees the title, the hero and
 * the first lines of the listing, then a sign-up wall (owner decision, 4 Dec 2026).
 *
 * The full text stays in the page — it is server-rendered, and the wall only clips
 * it once the browser knows nobody is signed in — so search engines still read the
 * listing and a signed-in reader never sees the wall flash. Applying was already
 * behind sign-in (components/guest-apply-button.tsx).
 */

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"
import { RiCheckLine, RiLockLine } from "react-icons/ri"

import { useAuth } from "@/lib/auth-context"
import { authHref, savePendingIntent } from "@/lib/pending-intent"
import { useIsKnownVisitor } from "@/lib/visitor-state"
import { recordGuestApplyEvent } from "@/lib/guest-apply-test"

export type GateKind = "job" | "opportunity" | "event"

const WORD: Record<GateKind, string> = { job: "job", opportunity: "opportunity", event: "event" }

export function GuestReadGate({ kind, id, children }: { kind: GateKind; id: string; children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const pathname = usePathname()
  const known = useIsKnownVisitor()

  // Until auth has resolved, show everything: that is also what the server renders.
  if (isLoading || isAuthenticated) return <>{children}</>

  const returnTo = pathname || undefined
  const signup = authHref("/signup", { returnTo })
  const login = authHref("/login", { returnTo })
  const remember = () => {
    recordGuestApplyEvent("signup_start", kind, id, "wall")
    savePendingIntent({ returnTo, kind, id, source: "read_wall" })
  }

  return (
    <div className="space-y-6">
      <div aria-hidden className="pointer-events-none relative max-h-[380px] select-none overflow-hidden">
        {children}
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-page lg:to-card" />
      </div>

      <section
        data-read-wall
        className="rounded-up-xl bg-up-navy p-6 text-up-on-navy shadow-up-pop"
        aria-labelledby="read-wall-title"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-up-orange text-up-navy">
          <RiLockLine className="h-5 w-5" aria-hidden />
        </span>
        <h2 id="read-wall-title" className="mt-4 font-display text-[22px] font-bold leading-tight">
          {known ? `Welcome back. Log in to read the full ${WORD[kind]}` : `Sign up free to read the full ${WORD[kind]}`}
        </h2>
        <ul className="mt-3 space-y-1.5 text-[14px] text-up-on-navy">
          {["Full details, requirements and deadline", "Apply in one tap", "Reminders before it closes"].map((line) => (
            <li key={line} className="flex items-center gap-2">
              <RiCheckLine className="h-4 w-4 shrink-0 text-up-orange" aria-hidden />
              {line}
            </li>
          ))}
        </ul>
        <Link
          href={known ? login : signup}
          onClick={remember}
          className="mt-5 flex h-[52px] w-full items-center justify-center rounded-full bg-up-orange font-display text-base font-bold text-up-navy transition-transform active:scale-[0.98]"
        >
          {known ? "Log in" : "Sign up free"}
        </Link>
        <p className="mt-3 text-center text-[13px] text-up-on-navy-muted">
          {known ? "New to UP?" : "Already on UP?"}{" "}
          <Link href={known ? signup : login} onClick={remember} className="font-semibold text-up-on-navy underline underline-offset-2">
            {known ? "Sign up" : "Sign in"}
          </Link>
        </p>
      </section>
    </div>
  )
}
