import Link from "next/link"
import type { ReactNode } from "react"
import CookieSettings from "@/components/privacy/cookie-settings"
import { SUPPORT_EMAIL, mailtoHref } from "@/lib/contact"

export const metadata = {
  title: { absolute: "Privacy Policy | UP" },
  description:
    "How UP collects, uses, shares and protects your personal data, and the rights you have over it.",
}

const LAST_UPDATED = "December 5, 2026"
const EFFECTIVE = "December 5, 2026"

/* ------------------------------------------------------------------------- */
/* Small building blocks so every section reads the same                      */
/* ------------------------------------------------------------------------- */

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="space-y-3 scroll-mt-24">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

function Term({ children }: { children: ReactNode }) {
  return <span className="font-medium text-foreground">{children}</span>
}

function Email() {
  return (
    <a href={mailtoHref(SUPPORT_EMAIL)} className="text-primary hover:underline">
      {SUPPORT_EMAIL}
    </a>
  )
}

const SECTIONS: { id: string; title: string }[] = [
  { id: "who-we-are", title: "1. Who we are" },
  { id: "what-we-collect", title: "2. Information we collect" },
  { id: "how-we-use", title: "3. How we use it, and our legal bases" },
  { id: "location", title: "4. Location" },
  { id: "personalisation", title: "5. Personalisation, ranking and AI" },
  { id: "messages", title: "6. Emails and push notifications" },
  { id: "sharing", title: "7. Who we share it with" },
  { id: "cookies", title: "8. Cookies and local storage" },
  { id: "transfers", title: "9. International transfers" },
  { id: "retention", title: "10. How long we keep it" },
  { id: "security", title: "11. Security and breaches" },
  { id: "rights", title: "12. Your rights" },
  { id: "children", title: "13. Children and young people" },
  { id: "third-parties", title: "14. Listings and third-party sites" },
  { id: "creators", title: "15. Creators, publishers and payouts" },
  { id: "changes", title: "16. Changes to this policy" },
  { id: "contact", title: "17. Contact and complaints" },
]

const RETENTION: { what: string; how: string }[] = [
  {
    what: "Account and profile",
    how: "While your account is open. Deleted within 30 days of you closing it, except anything we must keep by law.",
  },
  {
    what: "Saves, playlists and tracker entries",
    how: "While your account is open. Items whose listing has expired are hidden and archived, then deleted with your account.",
  },
  {
    what: "Activity data (views, clicks, searches)",
    how: "Up to 400 days, then deleted automatically. Sooner if you delete it yourself (cookie settings) or close your account; after that, kept only as totals that cannot identify you.",
  },
  {
    what: "Product analytics and session recordings (PostHog, Clarity)",
    how: "Only with your consent. Up to 1 year at the provider, and deleted when you ask us to delete your tracking data.",
  },
  {
    what: "Location readings",
    how: "Your latest country, state and city stay on your account until you change them or close the account. Precise coordinates are not kept longer than needed to work out that place.",
  },
  {
    what: "Push subscriptions and message logs",
    how: "Until you unsubscribe or the subscription stops working, and message logs for up to 12 months.",
  },
  {
    what: "Sign-in codes and password reset codes",
    how: "Minutes. They expire after a short time and are then deleted.",
  },
  {
    what: "Payout, payment and tax records",
    how: "Up to 6 years after the transaction, because tax and accounting law requires it.",
  },
  {
    what: "Support messages and legal records",
    how: "As long as needed to answer you, and longer only where we must keep them to deal with a dispute or a legal claim.",
  },
]

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen w-full max-w-4xl mx-auto px-4 py-10 lg:py-16">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">
          Last updated: {LAST_UPDATED} · Effective: {EFFECTIVE}
        </p>
      </div>

      <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
        {/* ---------------------------------------------------------------- */}
        {/* Plain-language summary                                            */}
        {/* ---------------------------------------------------------------- */}
        <div className="rounded-xl border border-border bg-muted/40 p-5 space-y-3">
          <h2 className="text-base font-semibold text-foreground">The short version</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Recordings of how pages are used (PostHog, and Microsoft Clarity if we turn it on) run{" "}
              <Term>only if you say yes</Term> in the cookie notice. Our own usage counts can be turned off in{" "}
              <Link href="/cookie-policy#settings" className="text-primary hover:underline">
                cookie settings
              </Link>
              , where you can also delete them.
            </li>
            <li>
              We collect what we need to show you jobs, opportunities and events that fit you:
              your account details, the profile you fill in, your approximate location and how
              you use UP.
            </li>
            <li>
              <Term>We do not sell your personal data</Term>, and we do not share it for
              cross-site advertising.
            </li>
            <li>
              We use trusted service providers (hosting, email, file storage, sign-in) who may
              only use your data to run UP for us.
            </li>
            <li>
              Precise location is optional. We only ask for it with your permission, and you can
              set your country by hand instead.
            </li>
            <li>
              You can see, correct, download or delete your data at any time. Delete your account
              from Settings, or email <Email />.
            </li>
          </ul>
          <p className="text-xs">
            This summary is here to help. The full policy below is what applies.
          </p>
        </div>

        <p>
          This Privacy Policy explains how UP (&quot;UP&quot;, &quot;we&quot;, &quot;us&quot;
          or &quot;our&quot;) collects, uses, shares and protects personal data when you use our
          website, web app, emails, notifications and related services (together, the
          &quot;Service&quot;). It applies to visitors, registered members, creators and
          organisations who publish on UP. It should be read together with our{" "}
          <Link href="/terms-of-service" className="text-primary hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/cookie-policy" className="text-primary hover:underline">
            Cookie Policy
          </Link>
          .
        </p>

        {/* Table of contents */}
        <nav aria-label="Contents" className="rounded-xl border border-border p-5">
          <p className="font-medium text-foreground mb-2">Contents</p>
          <ol className="grid gap-1 sm:grid-cols-2">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-primary hover:underline">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* ---------------------------------------------------------------- */}
        <Section id="who-we-are" title="1. Who we are">
          <p>
            UP is operated by <Term>Outsidee Solutions Ltd.</Term>, a company registered in
            Nigeria. Outsidee Solutions Ltd. is the data controller for the personal data
            described in this policy, which means we decide why and how it is processed.
          </p>
          <p>
            We process personal data in line with the Nigeria Data Protection Act 2023 and the
            regulations and guidance of the Nigeria Data Protection Commission (NDPC). Where you
            use UP from the European Economic Area or the United Kingdom, the EU and UK General
            Data Protection Regulation (GDPR) also apply, and where you live in a US state with a
            consumer privacy law (such as California), that law applies to you as well.
          </p>
          <p>
            For any privacy question or request, including for our Data Protection Officer,
            contact <Email />.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="what-we-collect" title="2. Information we collect">
          <p className="font-medium text-foreground">Information you give us</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>Account details:</Term> name, email address, and, if you set one, a password
              (stored only as a secure one-way hash). If you sign in with Google, we receive your
              name, email address, profile picture and a Google account identifier. We never see
              your Google password.
            </li>
            <li>
              <Term>Profile details:</Term> date of birth, phone number, country, state and city,
              career stage, education level, field of study, institution, industries and
              interests, skills, aspirations, bio, headline, profile photo, website and social
              links, and how you heard about UP. Most of these are optional; filling them in makes
              your feed more relevant.
            </li>
            <li>
              <Term>Things you save or create:</Term> saved listings, playlists, likes,
              application tracker entries and notes, event registrations, gifts and similar
              activity.
            </li>
            <li>
              <Term>Content you publish:</Term> listings, playlists, images, documents and other
              material you upload, and the details you give when you post a listing or place a
              Work with us order.
            </li>
            <li>
              <Term>Creator and payout details:</Term> if you join a creator or earnings
              programme, the bank name, account name and account number we need to pay you.
            </li>
            <li>
              <Term>Messages to us:</Term> support requests, feedback and survey answers.
            </li>
          </ul>

          <p className="font-medium text-foreground pt-2">Information we collect automatically</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>Usage data:</Term> listings you see (for at least two seconds) and click,
              searches, pages viewed, how far you scroll and how long you stay, taps, apply links
              you follow and whether you come back, page speed, Stories viewed, features used, and
              the time and date of that activity. These are tied to a random visitor id kept in a
              first-party cookie (and to your account when you are signed in), and to the share
              link that brought you, if any.
            </li>
            <li>
              <Term>Session recordings (only with your consent):</Term> on a few key pages (the
              feed, listings, sign-up and paying), how the page was used: scrolling, taps and what
              was on screen. Everything you type is hidden and parts of the page showing your name
              or photo are blocked.
            </li>
            <li>
              <Term>Device and technical data:</Term> IP address, browser and device type,
              operating system, language, time zone, and log data such as errors and request
              times.
            </li>
            <li>
              <Term>Approximate location:</Term> your country and city, worked out from your IP
              address by our hosting network. See section 4.
            </li>
            <li>
              <Term>Notification data:</Term> if you allow push notifications, a push
              subscription token from your browser, and whether messages were delivered and
              opened.
            </li>
          </ul>

          <p className="font-medium text-foreground pt-2">Information from others</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Google, when you choose to sign in with Google.</li>
            <li>
              Organisations and other members, when they mention you in content they submit (for
              example, as a contact person on a listing).
            </li>
            <li>Public sources, for the listings themselves (which are about organisations and opportunities, not about you).</li>
          </ul>
          <p>
            We do not ask for sensitive data such as health, religion, ethnicity, political views
            or biometric data. Please do not include it in your profile or uploads.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="how-we-use" title="3. How we use it, and our legal bases">
          <p>We only use personal data where the law gives us a basis to do so:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>To provide the Service (contract):</Term> create and secure your account,
              sign you in, show your feed, save your lists, run the tracker, publish your
              content, process orders and pay creators.
            </li>
            <li>
              <Term>To personalise and improve UP (legitimate interests):</Term> rank listings by
              relevance and location, count how UP is used on our own servers (you can turn this
              off in cookie settings), measure which features work, fix bugs, and produce
              aggregated statistics for us and for organisations that publish on UP. Those
              statistics never name you.
            </li>
            <li>
              <Term>To keep UP safe (legitimate interests and legal obligation):</Term> prevent
              spam, fraud and abuse, enforce our Terms, and protect our users and systems.
            </li>
            <li>
              <Term>With your consent:</Term> precise location, push notifications, product
              analytics and session recordings (PostHog, Microsoft Clarity), and marketing emails
              where the law requires consent. You can withdraw consent at any time; that
              does not affect anything we did before.
            </li>
            <li>
              <Term>To meet legal obligations:</Term> keep tax and accounting records, respond to
              lawful requests, and handle your privacy requests.
            </li>
          </ul>
          <p>
            Where we rely on legitimate interests, we have weighed them against your rights. You
            can object at any time (see section 12).
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="location" title="4. Location">
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>Approximate location:</Term> our hosting network reads the country and city
              linked to your IP address so we can show listings for where you are. This reading
              does not require permission and is not precise.
            </li>
            <li>
              <Term>Precise location:</Term> we only ask your browser for it after explaining why,
              and only if you choose &quot;Allow location&quot;. We use it to work out your
              state and city, and save that place to your account when you are signed in.
            </li>
            <li>
              <Term>Your choice wins:</Term> you can pick a country yourself in Settings, choose
              &quot;Anywhere&quot;, or turn off location in your browser at any time.
            </li>
            <li>
              Location readings also feed anonymous, aggregated statistics such as how many
              visitors come from a given state.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="personalisation" title="5. Personalisation, ranking and AI">
          <p>
            UP automatically orders the listings you see using your profile, location, language
            and activity. This decides what appears first; it does not decide anything that has
            a legal or similarly significant effect on you, such as whether you get a job. We do
            not make those decisions, and the organisations behind each listing make their own.
          </p>
          <p>
            We use automated tools, including AI models, to tag and organise listings (for
            example, by sector, location and deadline). These tools work on the text of listings,
            not on your personal profile. We do not use your personal data to train
            general-purpose AI models.
          </p>
          <p>
            Promoted listings are clearly labelled. Organisations cannot see who you are because
            you viewed their promoted listing.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="messages" title="6. Emails and push notifications">
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>Service emails:</Term> sign-in codes, security alerts, order updates and
              changes to our terms and policies. You cannot opt out of these while you have an account,
              because the Service depends on them.
            </li>
            <li>
              <Term>Updates and recommendations:</Term> emails about new opportunities, saved
              items about to close, and similar. Every one has an unsubscribe link, and you can
              change your preferences in Settings. We record whether these emails are opened and
              whether their links to UP are used, to see which emails are useful.
            </li>
            <li>
              <Term>Push notifications:</Term> only if you allow them in your browser. We limit
              how many we send each day. Turn them off in Settings or in your browser at any time.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="sharing" title="7. Who we share it with">
          <p>
            <Term>We do not sell personal data</Term>, and we do not &quot;share&quot; it for
            cross-context behavioural advertising as those terms are used in US state privacy
            laws. We share personal data only as follows:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>Service providers</Term> who process data on our behalf under written
              contracts and may not use it for their own purposes. These include providers of
              cloud hosting and content delivery (such as Google Cloud, Vercel and Cloudflare),
              database hosting (MongoDB Atlas), email delivery (such as Resend and Amazon Web
              Services), image and file storage (Cloudinary), sign-in (Google), payments
              (Paystack), product analytics and session recordings with your consent (PostHog,
              hosted in the EU, and Microsoft Clarity if we turn it on), and browser push services
              run by your browser&apos;s maker.
            </li>
            <li>
              <Term>Organisations you deal with:</Term> when you register for an event or respond
              to a listing through UP, we pass the details needed for that to the organiser. Their
              own privacy policy then applies to what they do with it.
            </li>
            <li>
              <Term>Other users and the public:</Term> content you publish (listings, public
              playlists, your public profile) is visible to others. Keep your profile private in
              Settings if you prefer.
            </li>
            <li>
              <Term>Aggregated statistics:</Term> we may share figures such as the number of views
              a listing received, or the share of visitors from a country. These cannot identify
              you.
            </li>
            <li>
              <Term>Legal and safety reasons:</Term> where we believe in good faith that the law,
              a court order or a regulator requires it, or that it is needed to protect the
              rights, property or safety of UP, our users or the public.
            </li>
            <li>
              <Term>Business changes:</Term> if Outsidee Solutions Ltd. is involved in a merger,
              acquisition, financing or sale of assets, personal data may transfer to the new
              owner, who must keep protecting it under this policy or tell you of any change.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="cookies" title="8. Cookies and local storage">
          <p>
            <Term>Strictly necessary</Term> cookies and browser storage keep you signed in and
            remember your language, country and the notices you have dismissed. They are always
            on.
          </p>
          <p>
            <Term>UP&apos;s own usage statistics</Term> use a random visitor id in a first-party
            cookie (up_vid, 400 days) and the share link you arrived by (up_ref, 30 days). They go
            only to our own servers, store no IP address and use no fingerprinting. On by default
            under legitimate interests; you can turn them off below.
          </p>
          <p>
            <Term>Product analytics and session recordings</Term> (PostHog, and Microsoft Clarity if
            we turn it on) load only after you say yes in the cookie notice, and stop as soon as you
            withdraw. We honour Global Privacy Control as a no. We do not use advertising or
            cross-site tracking cookies. The full list is in our{" "}
            <Link href="/cookie-policy" className="text-primary hover:underline">
              Cookie Policy
            </Link>
            .
          </p>
          <CookieSettings />
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="transfers" title="9. International transfers">
          <p>
            Some of our service providers store or process data outside Nigeria, for example in
            the United States or the European Union. When we transfer personal data abroad, we
            rely on a lawful transfer basis under the Nigeria Data Protection Act and, where
            relevant, the GDPR, such as adequacy decisions, standard contractual clauses or
            equivalent safeguards, and we choose providers with recognised security practices.
            Contact us for more detail on the safeguards used.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="retention" title="10. How long we keep it">
          <p>
            We keep personal data only as long as we need it for the purposes above. Typical
            periods are:
          </p>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/40 text-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Data</th>
                  <th className="px-4 py-2 font-medium">How long</th>
                </tr>
              </thead>
              <tbody>
                {RETENTION.map((row) => (
                  <tr key={row.what} className="border-t border-border align-top">
                    <td className="px-4 py-2 font-medium text-foreground whitespace-nowrap">
                      {row.what}
                    </td>
                    <td className="px-4 py-2">{row.how}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            When the period ends, we delete the data or make it anonymous. Content you published
            may stay visible where others have saved or shared it, but it will no longer be linked
            to your account.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="security" title="11. Security and breaches">
          <p>
            We protect personal data with technical and organisational measures, including
            encryption in transit (HTTPS), hashed passwords, short-lived sign-in codes, access
            controls that limit staff access to what their role needs, rate limiting and input
            sanitisation, and monitoring of our systems.
          </p>
          <p>
            No system is perfectly secure, and we cannot guarantee that data will never be
            accessed without permission. You help by keeping your email account secure and
            telling us straight away if you think your UP account has been misused.
          </p>
          <p>
            If a personal data breach is likely to put your rights at risk, we will notify the
            Nigeria Data Protection Commission (and any other regulator that must be told) within
            72 hours of becoming aware of it, and tell you without undue delay where the law
            requires, with what happened and what you can do.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="rights" title="12. Your rights">
          <p>
            Depending on where you live, you have some or all of these rights over your personal
            data:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>Access</Term> a copy of the personal data we hold about you.
            </li>
            <li>
              <Term>Correct</Term> data that is wrong or incomplete. Most of it you can edit in
              Settings.
            </li>
            <li>
              <Term>Delete</Term> your data. Close your account from Settings, delete your
              tracking data straight away with the button in{" "}
              <Link href="/cookie-policy#settings" className="text-primary hover:underline">
                cookie settings
              </Link>
              , or ask us.
            </li>
            <li>
              <Term>Portability:</Term> receive your data in a common, machine-readable format.
            </li>
            <li>
              <Term>Object</Term> to processing based on legitimate interests, and to direct
              marketing at any time.
            </li>
            <li>
              <Term>Restrict</Term> how we use your data while a concern is being resolved.
            </li>
            <li>
              <Term>Withdraw consent</Term> for anything we do based on consent.
            </li>
            <li>
              <Term>Not be subject</Term> to decisions based solely on automated processing that
              have legal or similarly significant effects. UP does not make such decisions.
            </li>
            <li>
              <Term>Non-discrimination:</Term> we will not treat you differently for using any of
              these rights.
            </li>
          </ul>
          <p>
            To use a right, email <Email /> from the address on your account. We may ask for
            information to confirm it is you before acting. We reply within 30 days. If a request
            is complex, we may extend this where the law allows and will tell you why. Requests
            are free unless they are clearly unfounded or excessive. You may also use an
            authorised agent where your local law allows.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="children" title="13. Children and young people">
          <p>
            UP is for people aged 13 and over. We do not knowingly collect personal data from
            children under 13. If you are under 18 (or under the age of digital consent where you
            live), you may only use UP with the permission of a parent or guardian, who agrees to
            this policy on your behalf.
          </p>
          <p>
            If you believe a child has given us personal data without the right permission,
            contact <Email /> and we will delete it.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="third-parties" title="14. Listings and third-party sites">
          <p>
            Most listings on UP lead to websites, forms and application portals run by employers,
            schools, funders and event organisers. When you follow those links or apply, you leave
            UP, and that organisation&apos;s own privacy policy and terms apply. We do not control
            and are not responsible for how third parties collect or use your data.
          </p>
          <p>
            Be careful before sharing personal or financial details with any third party. A
            genuine opportunity will never ask you to pay to apply or to share your bank PIN or
            passwords. Report a suspicious listing to <Email />.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="creators" title="15. Creators, publishers and payouts">
          <p>
            If you publish listings or playlists, or join a creator or earnings programme, we use
            your account details and bank details to manage your content, calculate earnings,
            prevent fraud and pay you. Bank details are used only for payouts, are visible only to
            staff who handle payments, and are kept as long as tax and accounting law requires.
          </p>
          <p>
            If you submit personal data about someone else (for example, a contact person on a
            listing), you confirm that you have the right to share it with us for that purpose.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="changes" title="16. Changes to this policy">
          <p>
            We may update this policy as UP or the law changes. We will change the &quot;Last
            updated&quot; date above. If a change is significant, we will tell you in advance
            by email or a notice in the Service, and ask for your consent where the law requires
            it.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="contact" title="17. Contact and complaints">
          <p>For privacy questions, requests or complaints, contact us first:</p>
          <p className="text-foreground">
            Outsidee Solutions Ltd. (operator of UP)
            <br />
            Attention: Data Protection Officer
            <br />
            Email: <Email />
          </p>
          <p>
            If you are not happy with our answer, you can complain to a data protection
            authority. In Nigeria, that is the Nigeria Data Protection Commission (ndpc.gov.ng).
            In the UK, it is the Information Commissioner&apos;s Office (ico.org.uk). In the EU,
            it is the authority in the country where you live or work.
          </p>
        </Section>

        <div className="pt-4 border-t border-border mt-8 flex items-center justify-end text-xs">
          <Link href="/" className="text-primary hover:underline whitespace-nowrap">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  )
}
