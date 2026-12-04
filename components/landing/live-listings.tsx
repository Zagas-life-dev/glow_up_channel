"use client"

/**
 * Real listings on the landing page, right under the hero.
 *
 * Signed-out visitors land on `/` and used to see only marketing: the first
 * listing was two clicks away (a pillar, then a card), so most of them left
 * without opening one. This puts the guest "Closing soon" story rings and its
 * listings on screen at once, each one tap from its page, no sign-up asked.
 *
 * It reads the same stories store the hubs use (one request, shared), so it
 * costs nothing extra. Each card counts as "seen" like a feed card does. With no
 * story for the visitor's country (or while loading) the cards fall back to the
 * three hub links, so the section is never empty.
 */

import Link from "next/link"
import { useMemo } from "react"
import { StoriesRail, useStoriesKey } from "@/components/stories/stories-rail"
import { useStories } from "@/lib/stories/store"
import type { StoryItem } from "@/lib/stories/api"
import { useListingImpression } from "@/lib/listing-impressions"

const TYPE_LABEL: Record<StoryItem["type"], string> = {
  opportunity: "Opportunity",
  job: "Job",
  event: "Event",
}

const HUBS = [
  { label: "Opportunities", blurb: "Scholarships, fellowships, grants", href: "/opportunities" },
  { label: "Jobs", blurb: "Internships, graduate and remote roles", href: "/jobs" },
  { label: "Events", blurb: "Summits, workshops, meetups", href: "/events" },
] as const

/** Cards shown: one row of three on desktop, the rest scroll sideways on phones. */
const MAX_CARDS = 6

function ListingCard({ item }: { item: StoryItem }) {
  const ref = useListingImpression(item.type, item.id)
  return (
    <li ref={ref} className="w-[78%] shrink-0 snap-start sm:w-auto">
      <Link
        href={item.url}
        className="flex h-full flex-col gap-2 rounded-[18px] border border-[var(--line)] bg-[var(--card)] p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(11,18,51,0.10)]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[var(--accent-chip)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--eyebrow)]">
            {TYPE_LABEL[item.type]}
          </span>
          {item.closesLabel ? (
            <span className="text-[12px] font-semibold text-[var(--accent)]">{item.closesLabel}</span>
          ) : null}
        </div>
        <h3 className="font-up-display m-0 line-clamp-2 text-[16px] font-bold leading-[1.3] text-[var(--ink)]">
          {item.title}
        </h3>
        {item.org || item.place ? (
          <p className="m-0 line-clamp-1 text-[13px] text-[var(--muted)]">
            {[item.org, item.place].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        <span className="mt-auto pt-2 text-[14px] font-bold text-[var(--ink)]">
          View details <span aria-hidden="true">→</span>
        </span>
      </Link>
    </li>
  )
}

export default function LiveListings() {
  const key = useStoriesKey()
  const { data } = useStories(key)
  const items = useMemo(() => {
    const seen = new Set<string>()
    const out: StoryItem[] = []
    for (const story of data?.stories ?? []) {
      for (const item of story.items) {
        if (seen.has(item.id)) continue
        seen.add(item.id)
        out.push(item)
        if (out.length >= MAX_CARDS) return out
      }
    }
    return out
  }, [data?.stories])

  return (
    <section id="live" className="px-6 pb-12 pt-8 lg:px-10 lg:pb-[72px] lg:pt-12">
      <div className="mx-auto max-w-[1200px]">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="m-0 text-[12px] font-bold uppercase tracking-[0.06em] text-[var(--eyebrow)]">
              Live on UP now
            </p>
            <h2 className="font-up-display m-0 mt-1.5 text-[22px] font-bold leading-[1.2] text-[var(--ink)] lg:text-[28px]">
              Closing soon. Don&rsquo;t miss these.
            </h2>
          </div>
          <Link
            href="/opportunities"
            className="hidden shrink-0 text-[15px] font-semibold text-[var(--ink)] underline-offset-4 hover:underline sm:inline"
          >
            See everything <span aria-hidden="true">→</span>
          </Link>
        </div>

        <StoriesRail className="mt-5" />

        {items.length > 0 ? (
          <ul className="-mx-6 mt-5 flex snap-x gap-3 overflow-x-auto px-6 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden">
            {items.map((item) => (
              <ListingCard key={`${item.type}:${item.id}`} item={item} />
            ))}
          </ul>
        ) : (
          <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {HUBS.map((hub) => (
              <li key={hub.href}>
                <Link
                  href={hub.href}
                  className="flex h-full flex-col gap-1 rounded-[18px] border border-[var(--line)] bg-[var(--card)] p-5 transition-shadow hover:shadow-[0_12px_30px_rgba(11,18,51,0.10)]"
                >
                  <span className="font-up-display text-[17px] font-bold text-[var(--ink)]">
                    {hub.label} <span aria-hidden="true">→</span>
                  </span>
                  <span className="text-[13px] text-[var(--muted)]">{hub.blurb}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <Link
          href="/opportunities"
          className="mt-4 inline-block text-[15px] font-semibold text-[var(--ink)] underline underline-offset-4 sm:hidden"
        >
          See everything <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  )
}
