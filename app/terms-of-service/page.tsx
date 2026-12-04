import Link from "next/link"
import type { ReactNode } from "react"
import { CONTACT_EMAIL, mailtoHref } from "@/lib/contact"

export const metadata = {
  title: { absolute: "Terms of Service | UP" },
  description: "The terms that apply when you use UP, operated by Outsidee Solutions Ltd.",
}

const LAST_UPDATED = "December 4, 2026"
const EFFECTIVE = "December 4, 2026"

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
    <a href={mailtoHref()} className="text-primary hover:underline">
      {CONTACT_EMAIL}
    </a>
  )
}

function PolicyLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-primary hover:underline">
      {children}
    </Link>
  )
}

const SECTIONS: { id: string; title: string }[] = [
  { id: "agreement", title: "1. Agreement to these terms" },
  { id: "service", title: "2. What UP is (and is not)" },
  { id: "eligibility", title: "3. Who can use UP" },
  { id: "accounts", title: "4. Your account" },
  { id: "acceptable-use", title: "5. Acceptable use" },
  { id: "listings", title: "6. Listings and opportunities" },
  { id: "your-content", title: "7. Content you post" },
  { id: "publishers", title: "8. Publishers and organisations" },
  { id: "paid-services", title: "9. Paid services and orders" },
  { id: "creators", title: "10. Creator and earnings programmes" },
  { id: "promotions", title: "11. Promotions, gifts and campaigns" },
  { id: "messages", title: "12. Emails and notifications" },
  { id: "ip", title: "13. Our intellectual property" },
  { id: "copyright", title: "14. Reporting content and copyright" },
  { id: "third-parties", title: "15. Third-party sites and services" },
  { id: "disclaimers", title: "16. Disclaimers" },
  { id: "liability", title: "17. Limitation of liability" },
  { id: "indemnity", title: "18. Indemnity" },
  { id: "termination", title: "19. Suspension and termination" },
  { id: "changes", title: "20. Changes to UP and these terms" },
  { id: "law", title: "21. Governing law and disputes" },
  { id: "general", title: "22. General" },
  { id: "contact", title: "23. Contact" },
]

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen w-full max-w-4xl mx-auto px-4 py-10 lg:py-16">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">Terms of Service</h1>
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
              UP helps you find jobs, opportunities and events. We list them; we are not the
              employer, school, funder or organiser behind them.
            </li>
            <li>
              Check every opportunity yourself before you apply or share personal details.{" "}
              <Term>A real opportunity never asks you to pay to apply.</Term>
            </li>
            <li>
              Be honest, respectful and lawful. No scams, spam, fake listings or scraping.
            </li>
            <li>
              You own what you post, and you give us permission to show it on UP and to promote
              UP with it.
            </li>
            <li>
              UP is provided &quot;as is&quot;. Our liability is limited as far as the law allows,
              and Nigerian law governs these terms.
            </li>
          </ul>
          <p className="text-xs">
            This summary is here to help. The full terms below are what apply.
          </p>
        </div>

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
        <Section id="agreement" title="1. Agreement to these terms">
          <p>
            These Terms of Service (&quot;Terms&quot;) are a legal agreement between you and{" "}
            <Term>Outsidee Solutions Ltd.</Term>, a company registered in Nigeria, which operates
            UP (&quot;UP&quot;, &quot;we&quot;, &quot;us&quot; or &quot;our&quot;). They apply to
            the UP website, web app, emails, notifications and related services (together, the
            &quot;Service&quot;).
          </p>
          <p>
            By creating an account, or by using the Service, you agree to these Terms and confirm
            you have read our <PolicyLink href="/privacy-policy">Privacy Policy</PolicyLink> and{" "}
            <PolicyLink href="/cookie-policy">Cookie Policy</PolicyLink>. If you use UP for an
            organisation, you confirm you are authorised to accept these Terms for it, and
            &quot;you&quot; includes that organisation. If you do not agree, do not use the
            Service.
          </p>
          <p>
            Some features have extra terms shown when you use them (for example, a paid order or
            a creator programme). Those extra terms form part of these Terms. If they conflict,
            the extra terms win for that feature.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="service" title="2. What UP is (and is not)">
          <p>
            UP is a discovery platform. It collects, organises and shows jobs, internships,
            scholarships, grants, fellowships, events and similar opportunities
            (&quot;Listings&quot;), and offers tools such as saved items, playlists, Stories, an
            application tracker, reminders and personalised recommendations.
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>We are not a party to any opportunity.</Term> We are not an employer,
              recruitment agency, school, funder or event organiser, and we do not act for any of
              them.
            </li>
            <li>
              <Term>We do not guarantee outcomes.</Term> Using UP does not guarantee an interview,
              offer, place, award or any other result.
            </li>
            <li>
              <Term>Ranking is automatic.</Term> The order of Listings is decided by automated
              systems using relevance, location, freshness, your activity and, for clearly
              labelled promoted Listings, paid or granted promotion. It is not an endorsement.
            </li>
            <li>
              <Term>Automated tools can make mistakes.</Term> Some Listing details (such as
              tags, locations or deadlines) are extracted or summarised by automated tools,
              including AI. Always check the original source.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="eligibility" title="3. Who can use UP">
          <ul className="list-disc pl-5 space-y-1.5">
            <li>You must be at least 13 years old.</li>
            <li>
              If you are under 18 (or under the age of majority where you live), you may only use
              UP with the permission of a parent or guardian, who accepts these Terms for you and
              is responsible for your use.
            </li>
            <li>
              You may not use UP if we have previously banned you, or if the law where you live
              does not allow it.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="accounts" title="4. Your account">
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Give accurate, current information and keep it up to date. One person, one account,
              unless we agree otherwise.
            </li>
            <li>
              You can sign in with Google or with a code sent to your email. Keep your email and
              Google account secure. You are responsible for everything done through your
              account.
            </li>
            <li>
              Tell us straight away at <Email /> if you think someone else has used your account.
            </li>
            <li>
              You can close your account at any time from Settings. Some information may be kept
              afterwards as described in our{" "}
              <PolicyLink href="/privacy-policy">Privacy Policy</PolicyLink>.
            </li>
            <li>
              Accounts may have different roles (for example member, publisher, monitor or
              admin). Each role can only do what we allow it to do, and we may change roles to
              keep the Service safe.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="acceptable-use" title="5. Acceptable use">
          <p>When you use UP, you must not:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Post false, misleading or fraudulent Listings, including fake jobs, fake
              scholarships, pyramid schemes, or anything that asks applicants to pay a fee to apply
              or be considered.
            </li>
            <li>
              Collect money, bank details, passwords, ID documents or other sensitive information
              from users under false pretences.
            </li>
            <li>
              Post content that is illegal, hateful, harassing, sexually explicit, violent,
              defamatory, or that infringes anyone&apos;s privacy or intellectual property.
            </li>
            <li>Impersonate any person or organisation, or misrepresent your connection to one.</li>
            <li>Send spam or unsolicited advertising to users.</li>
            <li>
              Scrape, crawl, copy or harvest Listings or user data by automated means, or build a
              competing database from UP, without our written permission.
            </li>
            <li>
              Interfere with the Service: probe or break its security, overload it, upload
              malware, or get around rate limits, access controls or moderation.
            </li>
            <li>
              Inflate views, clicks, saves, likes, earnings or other metrics with bots, fake
              accounts or any artificial method.
            </li>
            <li>Use UP for any unlawful purpose or to help anyone else break these rules.</li>
          </ul>
          <p>
            We may investigate breaches, remove content, limit features, suspend or close accounts,
            withhold earnings tied to the breach, and report matters to the authorities.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="listings" title="6. Listings and opportunities">
          <p>
            Listings come from organisations, publishers, our team and public sources. We review
            Listings and remove ones we find to be closed, duplicated or unsuitable, but{" "}
            <Term>we cannot check every Listing and do not guarantee</Term> that any Listing is
            accurate, complete, current, lawful, safe or still open, or that the organisation
            behind it is genuine.
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Always confirm details (deadlines, eligibility, pay, location) on the
              organisation&apos;s official site before acting.
            </li>
            <li>
              Applications usually happen on third-party sites. Your dealings with any employer,
              school, funder or organiser are solely between you and them.
            </li>
            <li>
              Never pay a fee to apply, and never share your bank PIN, passwords or one-time codes.
              Report suspicious Listings to <Email />.
            </li>
            <li>
              We may edit, re-tag, hide, move or remove any Listing at any time, with or without
              notice.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="your-content" title="7. Content you post">
          <p>
            &quot;Your Content&quot; means anything you submit to UP: Listings, playlists, profile
            details, images, documents, comments and feedback. You keep ownership of Your Content.
          </p>
          <p>
            You give us a worldwide, non-exclusive, royalty-free, transferable and sub-licensable
            licence to host, store, copy, adapt (for example, resize, translate, tag or
            reformat), publish, display and distribute Your Content to operate, improve and
            promote the Service, including in emails, notifications, social media and marketing.
            This licence lasts while Your Content is on UP and for a reasonable time afterwards to
            remove it from active systems and backups. It continues for content others have saved
            or shared, and for promotional material already made.
          </p>
          <p>You confirm that:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>you own Your Content or have every right needed to give us this licence;</li>
            <li>Your Content is accurate and does not break these Terms or any law; and</li>
            <li>
              if Your Content includes other people&apos;s personal data, you have the right to
              share it with us for that purpose.
            </li>
          </ul>
          <p>
            If you send us ideas or feedback, we may use them freely without paying or crediting
            you.
          </p>
          <p>
            We may review, refuse, hold for moderation, edit, hide or remove any content, but we
            have no duty to monitor it. Content is the responsibility of the person who posted it.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="publishers" title="8. Publishers and organisations">
          <p>If you post Listings or represent an organisation on UP, you also agree that:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              every Listing is genuine, lawful, accurately describes the opportunity, and stays up
              to date; you will close or correct it promptly when it changes;
            </li>
            <li>
              you comply with all laws that apply to your opportunity, including employment,
              anti-discrimination, consumer, advertising and data protection laws;
            </li>
            <li>
              you will handle any applicant or attendee data you receive lawfully and only for the
              purpose it was given, under your own privacy policy; and
            </li>
            <li>
              you will not charge applicants a fee to apply or be considered, unless it is a
              lawful, clearly disclosed fee for a genuine paid event or programme.
            </li>
          </ul>
          <p>
            Statistics we show you (such as seen, clicks and saves) are estimates provided for
            information only and may change as we correct or improve them.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="paid-services" title="9. Paid services and orders">
          <p>
            Some services, such as Work with us packages, may be paid. For any paid service:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              The price, what is included and any extra terms are shown before you order. Prices
              include or exclude taxes as stated at the time.
            </li>
            <li>
              Orders are subject to our review. We may decline any order, for example if the
              Listing breaks these Terms. If we decline before delivering, we refund what you paid
              for it.
            </li>
            <li>
              We do not promise a particular number of views, clicks, applicants or other
              results.
            </li>
            <li>
              Once a service has started or been delivered, payments are non-refundable except
              where stated at checkout, where we fail to deliver what was agreed, or where the law
              requires a refund.
            </li>
            <li>
              Payments are handled by third-party payment providers under their own terms. We do
              not store your full card details.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="creators" title="10. Creator and earnings programmes">
          <p>
            If we invite you to a creator, referral or earnings programme, the programme rules
            shown to you apply as well as these Terms. In addition:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Earnings are calculated by our systems under the programme rules. Our records are
              final unless you show us a clear error within 30 days.
            </li>
            <li>
              We may delay, adjust, withhold or reverse earnings that come from invalid activity,
              fraud, artificial traffic or a breach of these Terms, and close the account
              involved.
            </li>
            <li>
              You must give accurate payout details. We are not responsible for payments lost
              because of wrong details you gave. Payout thresholds and timings are as stated in
              the programme.
            </li>
            <li>
              You are responsible for any taxes on your earnings. Taking part does not make you
              our employee, agent or partner.
            </li>
            <li>
              We may change, pause or end a programme at any time. Earnings validly earned before
              the change will still be paid under the rules that applied when they were earned.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="promotions" title="11. Promotions, gifts and campaigns">
          <p>
            We sometimes run promoted placements, seasonal campaigns, advent calendars, gifts,
            giveaways and similar features. These are offered at our discretion, have no cash
            value unless we say so, cannot be transferred or sold, and may be changed, limited or
            withdrawn at any time. Any specific rules shown with a campaign also apply. We may
            disqualify anyone who abuses a campaign.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="messages" title="12. Emails and notifications">
          <p>
            By creating an account you agree to receive service messages, such as sign-in codes,
            security notices and changes to these Terms. Other emails and push notifications can
            be turned off in Settings, through the unsubscribe link, or in your browser. Message
            and data charges from your provider may apply.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="ip" title="13. Our intellectual property">
          <p>
            The Service, including its software, design, look and feel, the UP name, logos and
            mascot, text, graphics and the way Listings are selected and arranged, is owned by or
            licensed to Outsidee Solutions Ltd. and protected by intellectual property laws.
          </p>
          <p>
            We give you a personal, limited, non-exclusive, non-transferable and revocable licence
            to use the Service for its intended purpose under these Terms. You may share links to
            UP pages. You may not otherwise copy, modify, distribute, sell, reverse engineer or
            create derivative works from any part of the Service, or use our name or brand,
            without our prior written consent.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="copyright" title="14. Reporting content and copyright">
          <p>
            If you believe content on UP is unlawful, a scam, or infringes your copyright or other
            rights, email <Email /> with: the link to the content, what the problem is, your
            contact details, and (for intellectual property claims) proof that you own or act for
            the owner of the rights, plus a statement that your notice is accurate and made in good
            faith. We will review it and act where appropriate. We may close the accounts of
            people who repeatedly infringe others&apos; rights.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="third-parties" title="15. Third-party sites and services">
          <p>
            UP links to and works with third-party websites and services, including application
            portals, sign-in providers, payment providers and, from time to time, advertisers. We
            do not control them and are not responsible for their content, availability, products,
            privacy practices or terms. Your use of them is at your own risk and under their own
            terms.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="disclaimers" title="16. Disclaimers">
          <p className="uppercase text-xs tracking-wide">
            To the fullest extent allowed by law, the Service and all Listings and content are
            provided &quot;as is&quot; and &quot;as available&quot;, without warranties of any
            kind, whether express, implied or statutory, including warranties of merchantability,
            fitness for a particular purpose, title, non-infringement, accuracy and availability.
          </p>
          <p>
            We do not promise that the Service will be uninterrupted, timely, secure or error-free,
            that defects will be fixed, or that any Listing, recommendation or AI-generated
            information is correct. Information on UP is general information, not career, legal,
            financial, immigration or other professional advice. You use the Service and act on
            any Listing at your own risk.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="liability" title="17. Limitation of liability">
          <p>To the fullest extent allowed by law:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Outsidee Solutions Ltd. and its directors, staff, partners and suppliers are not
              liable for any indirect, incidental, special, consequential, exemplary or punitive
              damages, or for any loss of profits, income, opportunity, data, goodwill or
              reputation, however caused, even if we were told it might happen.
            </li>
            <li>
              We are not liable for the acts, omissions, Listings, content or conduct of any
              employer, organisation, publisher, advertiser, other user or third party, including
              any fraud, scam, rejection, loss of an opportunity or harm arising from an
              opportunity found on UP.
            </li>
            <li>
              Our total liability for all claims relating to the Service is limited to the greater
              of (a) the amount you paid us in the 12 months before the event giving rise to the
              claim, or (b) ₦50,000 (fifty thousand naira).
            </li>
          </ul>
          <p>
            Nothing in these Terms limits liability that cannot be limited by law, such as
            liability for death or personal injury caused by negligence, for fraud, or your rights
            as a consumer under laws that cannot be excluded by contract.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="indemnity" title="18. Indemnity">
          <p>
            To the extent allowed by law, you agree to defend, indemnify and hold harmless
            Outsidee Solutions Ltd. and its directors, staff and partners from any claims, losses,
            liabilities, damages, costs and expenses (including reasonable legal fees) arising
            from: Your Content; Listings you post; your use or misuse of the Service; your breach
            of these Terms or of any law; or your violation of anyone else&apos;s rights.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="termination" title="19. Suspension and termination">
          <p>
            You can stop using UP and close your account at any time. We may suspend, limit or
            close your account, or remove your content, at any time if we reasonably believe you
            have broken these Terms, created risk or possible legal exposure for us or other users,
            or if we are required to by law. Where reasonable, we will tell you why and give you a
            chance to respond, unless doing so would create a risk or break the law.
          </p>
          <p>
            We may also stop offering all or part of the Service. Sections that by their nature
            should survive termination (including content licences already granted, paid amounts
            owed, disclaimers, limitation of liability, indemnity and governing law) continue after
            your account ends.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="changes" title="20. Changes to UP and these terms">
          <p>
            We are always improving UP, and may add, change or remove features at any time. We may
            also update these Terms. We will change the &quot;Last updated&quot; date above and,
            for significant changes, tell you in advance by email or a notice in the Service.
            Changes apply from the date stated and do not apply to disputes that arose before
            then. If you keep using UP after changes take effect, you accept them. If you do not
            agree, stop using UP and close your account.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="law" title="21. Governing law and disputes">
          <p>
            These Terms and any dispute about them or the Service are governed by the laws of the
            Federal Republic of Nigeria.
          </p>
          <p>
            If you have a dispute with us, please contact <Email /> first. We will try to resolve
            it informally within 30 days. If it is not resolved, either of us may refer it to the
            courts of Nigeria, which will have exclusive jurisdiction, except that we may seek
            urgent relief (for example to protect our intellectual property or the security of the
            Service) in any court with jurisdiction.
          </p>
          <p>
            If you are a consumer living outside Nigeria, you keep any mandatory protections of the
            law where you live and may bring claims in your local courts where that law allows.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="general" title="22. General">
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <Term>Entire agreement:</Term> these Terms, together with the Privacy Policy, Cookie
              Policy and any feature terms, are the whole agreement between you and us about the
              Service.
            </li>
            <li>
              <Term>Severability:</Term> if any part is found unenforceable, the rest stays in
              force, and that part applies to the fullest extent allowed.
            </li>
            <li>
              <Term>No waiver:</Term> if we do not enforce a right straight away, we have not given
              it up.
            </li>
            <li>
              <Term>Assignment:</Term> you may not transfer your rights under these Terms without
              our consent. We may transfer ours, for example in a merger, acquisition or sale of
              assets.
            </li>
            <li>
              <Term>Events beyond our control:</Term> we are not liable for delays or failures
              caused by events outside our reasonable control, such as outages of internet,
              hosting or payment providers, power failures, natural disasters, strikes or
              government action.
            </li>
            <li>
              <Term>Language:</Term> if we translate these Terms, the English version applies if
              there is any conflict.
            </li>
            <li>
              <Term>Notices:</Term> we may send notices to the email on your account or show them
              in the Service. Send notices to us at <Email />.
            </li>
          </ul>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section id="contact" title="23. Contact">
          <p>Questions about these Terms? Contact us:</p>
          <p className="text-foreground">
            Outsidee Solutions Ltd. (operator of UP)
            <br />
            Email: <Email />
          </p>
        </Section>

        <div className="pt-4 border-t border-border mt-8 flex items-center justify-between text-xs">
          <PolicyLink href="/privacy-policy">Privacy Policy</PolicyLink>
          <Link href="/" className="text-primary hover:underline whitespace-nowrap">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  )
}
