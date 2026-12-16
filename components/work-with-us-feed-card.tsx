"use client"

/**
 * "Work with us" inside the home feed: UP's own call to organizations, sitting in
 * a feed slot like any card so it never covers a listing. It fills sponsored
 * slots that have no paid promotion to show (app/home-client.tsx), so it takes
 * turns with promotions rather than adding to them.
 */

import Link from "next/link"
import { ArrowRight, Handshake } from "lucide-react"

import { workWithUsCopy, workWithUsPhoto } from "@/lib/work-with-us-media"

const KINDS = ["Opportunities", "Events", "Jobs", "Resources"]

export default function WorkWithUsFeedCard({ index = 0 }: { index?: number }) {
  const photo = workWithUsPhoto(index)
  // Offset from the story slides, so the feed and stories show different lines on the same day.
  const copy = workWithUsCopy(index + 3)
  return (
    <Link
      href="/work-with-us"
      className="group relative block w-full overflow-hidden rounded-up-xl bg-[#FF6A00] px-5 pb-5 pt-[186px] text-[#0B1233] sm:pt-[216px] shadow-[0_18px_40px_rgba(11,18,51,0.18)] transition-transform hover:-translate-y-0.5 motion-reduce:transition-none"
    >
      {/* The photo across the top: who a partner reaches. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.url}
        alt="Young African professionals at work"
        loading="lazy"
        className="absolute inset-x-0 top-0 h-[150px] w-full object-cover object-[center_20%] sm:h-[180px]"
      />
      <span className="absolute bottom-[calc(100%-150px)] right-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white/85 sm:bottom-[calc(100%-180px)]">
        {photo.credit}
      </span>
      <span aria-hidden className="absolute left-4 top-[126px] grid h-11 w-11 place-items-center rounded-full bg-[#0B1233] text-[#FF6A00] ring-4 ring-[#FF6A00] sm:top-[156px]">
        <Handshake className="h-6 w-6" strokeWidth={2.25} />
      </span>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0B1233]/75">Work with us</p>
      <h3 className="mt-1.5 max-w-[95%] font-display text-[19px] font-extrabold leading-snug sm:text-[21px]">
        {copy.title}
      </h3>
      <p className="mt-1.5 max-w-[90%] text-[14px] font-medium leading-snug text-[#0B1233]/80">
        {copy.body}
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
