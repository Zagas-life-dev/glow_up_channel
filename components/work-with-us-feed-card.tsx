"use client"

/**
 * "Work with us" inside the home feed: UP's own call to organizations, sitting in
 * a feed slot like any card so it never covers a listing. It fills sponsored
 * slots that have no paid promotion to show (app/home-client.tsx), so it takes
 * turns with promotions rather than adding to them.
 */

import Link from "next/link"
import { ArrowRight, Handshake } from "lucide-react"

const KINDS = ["Opportunities", "Events", "Jobs", "Resources"]

export default function WorkWithUsFeedCard() {
  return (
    <Link
      href="/work-with-us"
      className="group relative block w-full overflow-hidden rounded-up-xl bg-[#FF6A00] px-5 py-5 text-[#0B1233] shadow-[0_18px_40px_rgba(11,18,51,0.18)] transition-transform hover:-translate-y-0.5 motion-reduce:transition-none"
    >
      <span aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-[110px] w-[150px] rotate-[8deg] rounded-up-xl bg-[#0B1233]" />
      <span aria-hidden className="pointer-events-none absolute -right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-[#FF6A00]">
        <Handshake className="h-6 w-6" strokeWidth={2.25} />
      </span>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0B1233]/75">Work with us</p>
      <h3 className="mt-1.5 max-w-[80%] font-display text-[19px] font-extrabold leading-snug sm:text-[21px]">
        Are you an organization? List it on UP.
      </h3>
      <p className="mt-1.5 max-w-[90%] text-[14px] font-medium leading-snug text-[#0B1233]/80">
        Put your opportunity, event, job or resource in front of 10,000+ ambitious young Africans.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <span key={k} className="rounded-full bg-[#0B1233]/10 px-2.5 py-1 text-[11.5px] font-semibold">
            {k}
          </span>
        ))}
      </div>
      <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0B1233] px-4 py-2.5 text-[14px] font-bold text-[#FBFAF7]">
        Work with us
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </span>
    </Link>
  )
}
