"use client"

/**
 * The signed-out front door.
 *
 * Chosen by Kachi on 31 Dec 2026 from docs/landing-page-ideas.html: the hero of idea 1
 * (say what you want, over real flyers), then idea 2's rows of what is open. Everything
 * a visitor sees first is real: listings, how many people saw them, how many close
 * today, and the member count. It is worked out in lib/landing/build.ts.
 *
 *   hero.tsx        the sentence, the live member count, the flyers
 *   live-rows.tsx   what closes today, the four feeds, the climbing flyers
 *   parts.tsx       the pieces they share
 *   landing.css     the movement
 *
 * The words are the UP Master Copy Library v1.0. The hero line and the line under it are
 * fixed. House style is that this page carries no em dashes. On navy, small text reads
 * orange and headings read paper. The colours are fixed brand values: this page does not
 * follow the app's light and dark switch.
 */

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { RiArrowDownSLine, RiShakeHandsLine } from 'react-icons/ri'
import { usePage } from '@/contexts/page-context'
import { cn } from '@/lib/utils'
// Shared with the server-rendered FAQPage JSON-LD in `app/page.tsx`.
import { FAQS } from '@/lib/seo/faq'
import { UpLogo } from '@/components/up/up-logo'
import { Hero } from '@/components/landing/hero'
import { Climbing, ClosingTicker, FeedRows } from '@/components/landing/live-rows'
import { CountUp, Go, H2, MemberCount, WRAP, useMembers } from '@/components/landing/parts'
import WorkWithUsFab from '@/components/landing/work-with-us-fab'
import { SeasonalLights, SeasonalLogoTopper } from '@/components/seasonal/seasonal-decor'
import type { LandingData } from '@/lib/landing/build'
import { useIsKnownVisitor } from '@/lib/visitor-state'
import './landing.css'

/**
 * Figures, counted in the database and the Cloudinary archive on 31 Dec 2026, rounded
 * down. "Seen" is card impressions since tracking began on 2 Dec. The upskilled figure is
 * from the SVCG pitch deck. The member count is live and is not in this list.
 */
const STATS = [
  { figure: 220_000, label: 'Times a listing was seen on UP since 2 December' },
  { figure: 120_000, label: 'Times someone opened one' },
  { figure: 13_000, label: 'Taps through to apply' },
  { figure: 1_200, label: 'Young people trained in new skills' },
] as const

/** What organizations got, from the SVCG pitch deck (December 2026). */
const RESULTS = [
  {
    name: 'MicroTech Africa',
    what: 'Two scholarship bootcamps',
    figures: [
      { figure: 4_500, suffix: '+', label: 'leads' },
      { figure: 5_500, suffix: '+', label: 'students in the free class' },
    ],
  },
  {
    name: 'Petfil Global',
    what: 'The Business Push grant',
    figures: [
      { figure: 167, suffix: '', label: 'applications through UP' },
      { figure: 15, suffix: '+', label: 'Nigerian states reached' },
    ],
  },
] as const

/**
 * Every organization UP works with: name and mark only. Each logo is the one its owner
 * publishes. One without a file in `public/partners` shows a monogram; add the file and
 * set `logo` to replace it. The last three come from the SVCG pitch deck.
 */
const PARTNERS = [
  { name: 'Nile University', logo: '/partners/nile-university.svg', monogram: null, href: 'https://nileuniversity.edu.ng' },
  { name: 'MicroTech Africa', logo: null, monogram: 'MT', href: null },
  { name: 'Wema Bank', logo: '/partners/wema-bank.svg', monogram: null, href: 'https://www.wemabank.com' },
  { name: 'Lagos State Ministry of Science and Technology', logo: '/partners/lagos-state.png', monogram: null, href: 'https://lagosstate.gov.ng' },
  { name: 'World Trade Center Abuja', logo: '/partners/world-trade-center.png', monogram: null, href: 'https://www.wtcabuja.com' },
  { name: 'Zedcrest', logo: '/partners/zedcrest.svg', monogram: null, href: 'https://zedcrest.com' },
  { name: 'AESDI', logo: null, monogram: 'AE', href: null },
  { name: 'Petfil Global', logo: null, monogram: 'PG', href: null },
  { name: 'Afreximbank', logo: '/partners/afreximbank.png', monogram: null, href: 'https://www.afreximbank.com' },
] as const

/* ────────────────────────────── §1 Website copy ───────────────────────────── */

const NAV_LINKS = [
  { label: 'Opportunities', href: '/opportunities' },
  { label: 'Jobs', href: '/jobs' },
  { label: 'Events', href: '/events' },
  { label: 'Resources', href: '/resources' },
] as const

/** §1.2 Why UP exists, whole. It sits in a drawer: the page leads with what is open. */
const MANIFESTO = [
  'Talent is everywhere. Access isn’t.',
  "Africa is home to one of the world's youngest and fastest-growing populations. As the global workforce evolves, African talent will play an increasingly important role in shaping the future of work.",
  'But potential alone isn’t enough.',
  'Young Africans need access to opportunity, a map for where to go, and the support to get there.',
  'That’s why UP exists.',
  "We bring together the opportunities, events, jobs, resources and guidance that help young Africans discover what's possible, navigate what's next, and prepare for the world they're stepping into.",
  'From scholarships and grants to internships and jobs. From conferences and webinars to courses, guides and practical resources.',
  'UP is building the access layer for the next generation of African talent.',
  "Because access changes what's possible. A map gives you direction. Support helps you keep moving.",
  'And when you have all three, the only way is UP.',
] as const

/** §1.4 The three ways an organization can work with UP. */
const PARTNER_TRACKS = [
  {
    title: 'For Corporate Sponsors',
    body: 'Align your brand with real ambition. Through integrated resource hubs and sponsored placements, your organization becomes part of the toolkit young Africans use to actually get ahead, not an ad they scroll past.',
  },
  {
    title: 'For University Career Hubs',
    body: 'Give your students a continuously updated, high-intent opportunity engine at zero cost to your institution, and gain real visibility into what they are engaging with, backed by verified data most career offices have never had access to. Nile University already trusts UP with their students. Your institution can be next.',
  },
  {
    title: 'For Strategic & Distribution Partners',
    body: 'Stop buying scattered placements and start owning a relationship. As a strategic partner, you get integrated, continuous, verified access to the demographic every serious organization on the continent is trying to reach. It is the same access Wema Bank, World Trade Center Abuja, Zedcrest, and the Lagos State Ministry of Science and Technology have already claimed.',
  },
] as const


/** The direct answer engines quote when asked what UP is. */
const WHAT_IS_UP =
  'UP is a platform that helps young Africans aged 18 to 35 and older discover and access scholarships, jobs, internships, grants, events, and free learning resources in one place. Operated by Outsidee Solutions Ltd., UP serves more than 19,000 members, matching each opportunity to the individual based on their skills, interests, and goals.'

/** §1.7 footer navigation, mapped into the artboards' three columns. */
const FOOTER_COLUMNS: ReadonlyArray<{
  label: string
  links: ReadonlyArray<{ label: string; href: string }>
}> = [
  {
    label: 'Platform',
    links: [
      { label: 'For You', href: '/signup' },
      { label: 'Opportunities', href: '/opportunities' },
      { label: 'Jobs', href: '/jobs' },
      { label: 'Events', href: '/events' },
      { label: 'Resources', href: '/resources' },
      { label: 'Playlists', href: '/playlists' },
    ],
  },
  {
    label: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Strategic Partnerships', href: '/work-with-us' },
      { label: 'Partners', href: '#partners' },
      { label: 'Contact', href: '/contact' },
    ],
  },
]

/** A drawer. The ones that share a `name` open one at a time. */
function Drawer({ title, name, dark = false, children }: { title: string; name: string; dark?: boolean; children: React.ReactNode }) {
  return (
    <details name={name} className={cn('group border-b', dark ? 'border-[#2B3152]' : 'border-[#E7E4DC]')}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-[18px] text-[16.5px] font-bold leading-[1.35] transition-colors hover:text-[#FF6A00] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FF6A00] lg:py-[22px] lg:text-[18px] [&::-webkit-details-marker]:hidden">
        {title}
        <RiArrowDownSLine className="h-6 w-6 shrink-0 transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <div className={cn('grid gap-3 pb-5 pr-8 text-[15.5px] leading-[1.6]', dark ? 'text-[#C9CAD2]' : 'text-[#5B5847]')}>{children}</div>
    </details>
  )
}

/** Lets sections rise as they are scrolled to. Without it, or before it runs, everything is simply there. */
function useRise(root: React.RefObject<HTMLElement | null>, ready: boolean) {
  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === 'undefined') return
    const below = [...root.current.querySelectorAll('[data-rise]')].filter((el) => el.getBoundingClientRect().top > window.innerHeight)
    const watch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.remove('low')
          watch.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -6% 0px' },
    )
    for (const el of below) {
      el.classList.add('low')
      watch.observe(el)
    }
    return () => {
      watch.disconnect()
      for (const el of below) el.classList.remove('low')
    }
  }, [root, ready])
}

/** Older than this and the counts are asked for again: "closes today" must mean today. */
const STALE_MS = 60 * 60 * 1000

export default function LandingPage({ data: sent = null }: { data?: LandingData | null }) {
  const { setHideNavbar, setHideFooter } = usePage()
  const knownVisitor = useIsKnownVisitor()
  const [data, setData] = useState(sent)
  const [still, setStill] = useState(false)
  const members = useMembers(data?.members ?? null, still)
  const root = useRef<HTMLDivElement>(null)
  useRise(root, data !== null)

  // A front door carries its own header and footer. The in-app sidebar and
  // bottom tab bar are for people who are already inside.
  useEffect(() => {
    setHideNavbar(true)
    setHideFooter(true)
    return () => {
      setHideNavbar(false)
      setHideFooter(false)
    }
  }, [setHideNavbar, setHideFooter])

  useEffect(() => {
    if (sent && Date.now() - sent.at < STALE_MS) return
    let live = true
    fetch('/api/landing')
      .then((response) => (response.ok ? (response.json() as Promise<LandingData>) : null))
      .then((fresh) => {
        if (live && fresh) setData(fresh)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [sent])

  const flyers = data ? [...data.soon.cards, ...data.feeds.flatMap((row) => row.cards)].filter((card) => card.pictures[0]?.kind === 'flyer') : []

  return (
    <div
      ref={root}
      data-still={still ? '' : undefined}
      // Its header carries the seasonal hat + lights; the mobile corner ornament would sit on the buttons.
      data-no-season-corner=""
      className="font-up-body min-h-screen bg-[#FBFAF7] text-[#0B1233]"
    >
      <header className="sticky top-0 z-30 w-full bg-[#0B1233] text-[#FBFAF7]">
        <div className={cn(WRAP, 'flex h-16 items-center gap-3.5 lg:h-[76px] lg:gap-7')}>
          <Link href="/" className="relative flex shrink-0 items-center">
            <UpLogo tone="orange" height={34} className="h-[28px] w-auto lg:h-[34px]" />
            {/* Santa hat / witch hat / bunny ears in season (components/seasonal/). */}
            <SeasonalLogoTopper />
          </Link>
          <nav className="mx-auto hidden items-center gap-7 lg:flex">
            {NAV_LINKS.map((link) => (
              <Link key={link.label} href={link.href} className="text-[15px] font-semibold transition-colors hover:text-[#FF6A00]">
                {link.label}
              </Link>
            ))}
          </nav>
          <Link
            href="/work-with-us"
            className="ml-auto inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] border-[#4A5070] px-3.5 text-[14px] font-bold transition-colors hover:border-[#FF6A00] lg:ml-0 lg:h-11 lg:px-[18px] lg:text-[15px]"
          >
            <RiShakeHandsLine className="h-[18px] w-[18px] text-[#FF6A00]" aria-hidden />
            Work with us
          </Link>
          <Link href="/login" className="inline-flex h-11 items-center whitespace-nowrap text-[14px] font-bold transition-colors hover:text-[#FF6A00] lg:text-[15px]">
            {/* Has an account on this browser: back in. */}
            {knownVisitor ? 'Log in' : 'Sign in'}
          </Link>
        </div>
        <SeasonalLights count={14} className="z-[1]" />
      </header>

      <Hero data={data} members={members} still={still} onStill={() => setStill((was) => !was)} />
      {data ? <ClosingTicker soon={data.soon} /> : null}
      {data ? <FeedRows data={data} still={still} /> : null}

      {/* ── Figures ── */}
      <section className="border-t border-[#E7E4DC] py-10 lg:py-16">
        <dl className={cn(WRAP, 'my-0 grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-4 lg:gap-10')}>
          {STATS.map((stat) => (
            <div key={stat.label} data-rise="" className="flex flex-col-reverse justify-end">
              <dt className="mt-1.5 text-[14.5px] leading-[1.4] text-[#5B5847] lg:text-[16px]">{stat.label}</dt>
              <dd className="font-up-display m-0 text-[25px] font-bold leading-[1.1] lg:text-[40px]">
                <CountUp to={stat.figure} suffix="+" />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── §1.5 Partners ── */}
      <section id="partners" className="pb-16 pt-8 lg:pb-28 lg:pt-14">
        <div className={cn(WRAP, 'lg:grid lg:grid-cols-[1fr_1.35fr] lg:gap-[70px]')}>
          <h2 className={H2} data-rise="">
            Trusted by organizations building Africa&rsquo;s next generation
          </h2>
          <ul className="m-0 mt-7 grid list-none grid-cols-3 gap-2 p-0 lg:mt-0 lg:gap-4">
            {PARTNERS.map((partner) => {
              const inside = (
                <>
                  <span className="grid h-11 place-items-center lg:h-16">
                    {partner.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={partner.logo} alt="" loading="lazy" className="max-h-11 max-w-[86px] object-contain lg:max-h-16 lg:max-w-[130px]" />
                    ) : (
                      <span className="font-up-display grid h-11 w-11 place-items-center rounded-[13px] bg-[#0B1233] text-[15px] font-extrabold text-[#FF6A00] lg:h-14 lg:w-14 lg:text-[18px]">{partner.monogram}</span>
                    )}
                  </span>
                  <span className="mt-2.5 block text-[12px] font-semibold leading-[1.3] lg:mt-3.5 lg:text-[14px]">{partner.name}</span>
                </>
              )
              const tile = 'block h-full rounded-[16px] border border-[#E7E4DC] bg-white px-2 pb-3 pt-4 text-center lg:rounded-[20px] lg:px-4 lg:pb-4 lg:pt-6'
              return (
                <li key={partner.name} data-rise="">
                  {partner.href ? (
                    <a href={partner.href} target="_blank" rel="noreferrer" className={cn(tile, 'transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-[#0B1233]')}>
                      {inside}
                    </a>
                  ) : (
                    <div className={tile}>{inside}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      {/*
        §1.6 Testimonials are not shown: only real words from people who said yes to being
        quoted here go live. The deck has some; none is cleared for the site yet.
      */}

      {/* ── §1.4 Work with us ── */}
      <section data-wwu-fab-hide="" className="bg-[#0B1233] py-14 text-[#FBFAF7] lg:py-24">
        <div className={cn(WRAP, 'lg:grid lg:grid-cols-2 lg:gap-x-[70px]')}>
          <div>
            <h2 className={H2} data-rise="">
              The Bridge to Africa&rsquo;s Most Driven Generation
            </h2>
            <p className="m-0 mt-4 text-[16px] leading-[1.6] text-[#C9CAD2] lg:text-[18px]">
              Put your opportunity in front of 19,000+ members, and see how many people saw it, saved it and acted on it.
            </p>
            <Go href="/work-with-us" className="mt-6 w-full lg:w-auto">
              Work with us
            </Go>
          </div>
          <div className="mt-8 lg:mt-[-14px]">
            {PARTNER_TRACKS.map((track) => (
              <Drawer key={track.title} title={track.title} name="tracks" dark>
                <p className="m-0">{track.body}</p>
              </Drawer>
            ))}
          </div>
          <div className="mt-9 grid gap-3 md:grid-cols-2 lg:col-span-2 lg:mt-16 lg:gap-5">
            {RESULTS.map((result) => (
              <div key={result.name} data-rise="" className="rounded-[22px] bg-[#1A2146] p-5 lg:p-8">
                <h3 className="font-up-display m-0 text-[18px] font-bold lg:text-[22px]">{result.name}</h3>
                <p className="m-0 mt-1 text-[15px] text-[#FF6A00] lg:text-[16px]">{result.what}</p>
                <dl className="m-0 mt-5 grid grid-cols-2 gap-4">
                  {result.figures.map((row) => (
                    <div key={row.label} className="flex flex-col-reverse justify-end">
                      <dt className="mt-1 text-[14px] leading-[1.4] text-[#C9CAD2] lg:text-[15px]">{row.label}</dt>
                      <dd className="font-up-display m-0 text-[28px] font-bold leading-[1.1] text-[#D6FF3F] lg:text-[42px]">
                        <CountUp to={row.figure} suffix={row.suffix} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── §7 What is UP + FAQ ── */}
      <section className="py-14 lg:py-24">
        <div className={cn(WRAP, 'lg:grid lg:grid-cols-[1fr_1.25fr] lg:gap-[70px]')}>
          <div>
            <h2 className={H2} data-rise="">
              What is UP?
            </h2>
            <p className="m-0 mt-4 text-[16px] leading-[1.6] text-[#5B5847]">{WHAT_IS_UP}</p>
          </div>
          <div className="mt-6 lg:mt-[-14px]">
            <Drawer title="Why does UP exist?" name="faq">
              {MANIFESTO.map((line) => (
                <p key={line} className="m-0">
                  {line}
                </p>
              ))}
            </Drawer>
            {/* The first question is answered by the paragraph beside them. */}
            {FAQS.slice(1).map((faq) => (
              <Drawer key={faq.q} title={faq.q} name="faq">
                <p className="m-0">{faq.a}</p>
              </Drawer>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing ── */}
      <section data-wwu-fab-hide="" className="relative isolate overflow-hidden bg-[#FF6A00] text-[#0B1233]">
        {flyers.length >= 6 ? (
          <>
            <Climbing cards={flyers.slice(0, 5)} className="left-[4%] hidden lg:block" />
            <Climbing cards={flyers.slice(5, 10).length >= 3 ? flyers.slice(5, 10) : flyers.slice(0, 5).reverse()} down className="right-[4%] hidden lg:block" />
          </>
        ) : null}
        <div className="mx-auto flex max-w-[760px] flex-col items-center px-5 py-16 text-center lg:py-32">
          <MemberCount members={members} className="font-up-display text-[52px] font-extrabold leading-none tracking-[-0.02em] lg:text-[104px]" />
          <p className="m-0 mt-2 text-[17px] font-bold lg:text-[20px]">members and counting. You next?</p>
          <h2 className="font-up-display m-0 mt-8 text-[31px] font-extrabold leading-[1.1] lg:mt-10 lg:text-[50px]">
            Get Access. <span className="whitespace-nowrap">Get UP.</span>
          </h2>
          <Go href="/signup" dark className="mt-7 w-full sm:w-auto">
            Create your free account
          </Go>
        </div>
      </section>

      {/* ── §1.7 Footer ── */}
      <footer data-wwu-fab-hide="" className="w-full bg-[#0B1233] text-[#FBFAF7]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-6 pb-8 pt-12 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:px-10 lg:pb-10 lg:pt-[72px]">
          <div>
            <UpLogo tone="orange" height={30} className="h-[26px] w-auto lg:h-[30px]" />
            <p className="mt-3 text-[14px] leading-[1.6] text-[#A3A5B1] lg:mt-3.5 lg:max-w-[240px]">
              Your growth hub for opportunities, jobs, events and resources, made for ambitious
              young Africans.
            </p>
            <p className="font-up-display mt-4 text-[16px] font-bold text-[#FBFAF7]">
              Get access. Get UP.
            </p>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.label} className="flex flex-col gap-2.5 lg:gap-3">
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#FF6A00] lg:text-[13px]">
                {column.label}
              </span>
              {column.links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-[14px] text-[#C9CAD2] transition-opacity hover:opacity-85"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}

          <div className="flex flex-col gap-2.5 lg:gap-3">
            <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#FF6A00] lg:text-[13px]">
              Contact
            </span>
            <a
              href="mailto:outsidee.exp@gmail.com"
              className="text-[14px] text-[#C9CAD2] transition-opacity hover:opacity-85"
            >
              outsidee.exp@gmail.com
            </a>
          </div>
        </div>

        <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
          <div className="grid gap-6 border-t border-white/10 pt-8 text-[14px] leading-[1.6] text-[#A3A5B1] sm:grid-cols-2">
            <p className="m-0">
              We take your data seriously. Read how UP collects, uses, and protects your
              information in our{' '}
              <Link href="/privacy-policy" className="underline hover:text-[#FBFAF7]">
                Privacy Policy
              </Link>
              .
            </p>
            <p className="m-0">
              By using UP, you agree to our{' '}
              <Link href="/terms-of-service" className="underline hover:text-[#FBFAF7]">
                Terms of Service
              </Link>
              , the ground rules that keep this platform safe, fair, and built for the community
              it serves.
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-[1200px] px-6 py-6 text-[12px] text-[#FF6A00] lg:px-10 lg:text-[13px]">
          UP is a product of Outsidee Solutions Ltd. © 2026 Outsidee Solutions Ltd. All rights
          reserved.
        </div>
      </footer>

      {/* Floating "Work with us" pill; hides over the sections marked data-wwu-fab-hide. */}
      <WorkWithUsFab />
    </div>
  )
}
