import Link from "next/link"
import type { ReactNode } from "react"

import CookieSettings from "@/components/privacy/cookie-settings"
import { CONTACT_EMAIL, mailtoHref } from "@/lib/contact"

export const metadata = {
  title: { absolute: "Cookie Policy | UP" },
  description: "The cookies and browser storage UP uses, why, for how long, and how to change your choices.",
}

const LAST_UPDATED = "December 5, 2026"

type Row = { name: string; who: string; why: string; kept: string }

const NECESSARY: Row[] = [
  { name: "accessToken, refreshToken, up_rt", who: "UP", why: "Keep you signed in.", kept: "Until you sign out (sign-in cookie up to 30 days)" },
  { name: "glowup-locale, glowup-country", who: "UP", why: "Remember your language and chosen country.", kept: "Up to 1 year" },
  { name: "up_consent", who: "UP", why: "Remember the choices you make on this page.", kept: "Until you change them" },
  { name: "up_known", who: "UP", why: "Remember that this browser has an account, so we say “Welcome back” instead of “Sign up”. Holds only “1”.", kept: "400 days" },
  { name: "Dismissed prompts and tutorials (glowup-*, up-*)", who: "UP", why: "Not show you the same notice or guide again.", kept: "Until you clear your browser storage" },
]

const STATS: Row[] = [
  { name: "up_vid (and a copy in browser storage)", who: "UP", why: "A random visitor id, so a visit of several pages counts as one visitor. Not your name or email.", kept: "400 days" },
  { name: "up_new", who: "UP", why: "Marks a first visit.", kept: "Until you close the browser" },
  { name: "up_ref", who: "UP", why: "The share link that brought you to UP, so the person who shared it can see it worked.", kept: "30 days" },
  { name: "up_traffic, up_traffic_prev", who: "UP", why: "The current visit (a session ends after 30 idle minutes).", kept: "Rewritten each visit" },
  { name: "up_out, up_survey", who: "UP", why: "Whether you came back from an apply link, and when we last asked a one-question survey (no more than once every two days).", kept: "Days" },
]

const ANALYTICS: Row[] = [
  { name: "ph_* (browser storage)", who: "PostHog", why: "Product analytics and session recordings on a few key pages, with what you type hidden.", kept: "Until you withdraw, or 1 year" },
  { name: "_clck, _clsk, CLID", who: "Microsoft Clarity (only if we turn it on)", why: "Session recordings and heatmaps on a few key pages.", kept: "Up to 1 year" },
]

function Table({ rows }: { rows: Row[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/40 text-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Name</th>
            <th className="px-3 py-2 font-medium">Set by</th>
            <th className="px-3 py-2 font-medium">Why</th>
            <th className="px-3 py-2 font-medium">Kept</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-t border-border align-top">
              <td className="px-3 py-2 font-medium text-foreground">{r.name}</td>
              <td className="px-3 py-2 whitespace-nowrap">{r.who}</td>
              <td className="px-3 py-2">{r.why}</td>
              <td className="px-3 py-2">{r.kept}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

export default function CookiePolicyPage() {
  return (
    <div className="min-h-screen w-full max-w-4xl mx-auto px-4 py-10 lg:py-16">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">Cookie Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
      </div>

      <div className="space-y-6 text-sm leading-relaxed text-muted-foreground">
        <p>
          This policy explains the cookies and browser storage UP (&quot;we&quot;, &quot;us&quot;) uses, why, and how
          to change your choices. Our{" "}
          <Link href="/privacy-policy" className="text-primary hover:underline">
            Privacy Policy
          </Link>{" "}
          explains everything else about your data.
        </p>

        <CookieSettings />

        <Section title="1. What are cookies?">
          <p>
            Cookies are small files a website stores in your browser. Browser storage (localStorage and
            sessionStorage) does the same job without being sent to the website on every request. We treat both the
            same way here.
          </p>
        </Section>

        <Section title="2. Strictly necessary">
          <p>Needed for UP to work. They cannot be turned off here.</p>
          <Table rows={NECESSARY} />
        </Section>

        <Section title="3. UP's own usage statistics">
          <p>
            We count pages viewed, taps, searches, scrolling, time on page, page speed and clicks on apply links, on our
            own servers, to see what works and fix what does not. This uses only first-party cookies, holds no name or
            email, stores no IP address and uses no fingerprinting. We rely on our legitimate interest in running and
            improving UP; you can turn it off above at any time.
          </p>
          <Table rows={STATS} />
        </Section>

        <Section title="4. Product analytics and session recordings (only with your OK)">
          <p>
            With your consent, PostHog records how some pages are used (the feed, listings, sign-up and paying) so we
            can see where people get stuck. Everything you type is hidden in recordings, and parts of the page that
            show your name or photo are blocked. If you sign in, PostHog links your visits to your account number, never
            your name or email. Nothing loads until you say yes, and saying no or withdrawing later stops it straight
            away.
          </p>
          <Table rows={ANALYTICS} />
        </Section>

        <Section title="5. Advertising">
          <p>UP does not use advertising or cross-site tracking cookies, and does not sell your data.</p>
        </Section>

        <Section title="6. Global Privacy Control">
          <p>
            If your browser sends a Global Privacy Control signal, we treat it as a no to product analytics and session
            recordings and do not show the cookie notice. You can still turn them on above if you want to.
          </p>
        </Section>

        <Section title="7. How long we keep tracking data">
          <p>
            Usage statistics and other tracking records are deleted after 400 days at most. You can delete yours at any
            time with the button above, or by emailing us. Closing your account deletes them too.
          </p>
        </Section>

        <Section title="8. Contact us">
          <p>
            Questions about cookies? Email{" "}
            <a href={mailtoHref()} className="text-primary hover:underline">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </Section>

        <div className="pt-4 border-t border-border mt-8 flex items-center justify-between text-xs">
          <Link href="/" className="text-primary hover:underline whitespace-nowrap">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  )
}
