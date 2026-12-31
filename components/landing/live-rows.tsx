"use client"

/** What closes today, running past; then the four feeds, each with its flyers turning over. */

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { RiArrowRightLine, RiTimeLine } from "react-icons/ri"
import { CardPicture, CountUp, H2, Seen, WRAP, nf } from "@/components/landing/parts"
import type { LandingCard, LandingData } from "@/lib/landing/build"
import { trackCard } from "@/lib/traffic"
import { cn } from "@/lib/utils"

export function ClosingTicker({ soon }: { soon: LandingData["soon"] }) {
  if (soon.cards.length < 4) return null
  const run = (copy: boolean) => (
    <ul className="m-0 flex list-none items-center p-0" aria-hidden={copy || undefined} inert={copy}>
      {soon.cards.map((card) => (
        <li key={card.id} className="pr-9">
          <Link
            href={card.href}
            onClick={(event) => trackCard("click", card.type, card.id, event.currentTarget)}
            className="flex h-14 items-center gap-2.5 whitespace-nowrap text-[15px] font-bold text-[#0B1233] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#0B1233]"
          >
            {card.title.length > 52 ? `${card.title.slice(0, 50).trim()}…` : card.title}
            <Seen n={card.seen} />
          </Link>
        </li>
      ))}
    </ul>
  )
  return (
    <section aria-label={`Closing ${soon.when}`} className="up-run-box flex items-stretch overflow-hidden bg-[#FF6A00]">
      <p className="z-[1] m-0 flex shrink-0 items-center gap-2 bg-[#0B1233] px-4 text-[14px] font-extrabold text-[#FBFAF7] lg:px-7 lg:text-[16px]">
        <RiTimeLine className="h-5 w-5 text-[#FF6A00]" aria-hidden />
        <span>
          {nf(soon.count)} close <span className="whitespace-nowrap">{soon.when}</span>
        </span>
      </p>
      <div className="min-w-0 flex-1 overflow-hidden pl-6">
        <div className="up-run flex w-max" style={{ animationDuration: `${soon.cards.length * 6}s` }}>
          {run(false)}
          {run(true)}
        </div>
      </div>
    </section>
  )
}

const SLOTS = 4
const TURN_MS = 2600

/** A hand of flyers. Every few seconds the front one goes up and away, and comes back in at the end. */
function Flyers({ cards, wait, still }: { cards: LandingCard[]; wait: number; still: boolean }) {
  const [turn, setTurn] = useState(0)
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (still || cards.length < 3) return
    let every: ReturnType<typeof setInterval> | undefined
    // The rows take turns, so the section ripples and never jumps all at once.
    const first = setTimeout(() => {
      every = setInterval(() => {
        const at = box.current?.getBoundingClientRect()
        if (!document.hidden && at && at.bottom > 0 && at.top < window.innerHeight) setTurn((n) => n + 1)
      }, TURN_MS)
    }, wait)
    return () => {
      clearTimeout(first)
      clearInterval(every)
    }
  }, [still, wait, cards.length])

  return (
    <span ref={box} aria-hidden className="relative block h-[74px] w-[124px] shrink-0 lg:h-[112px] lg:w-[300px]">
      {cards.map((card, i) => {
        // Slot 0 is the front, on the right. The last slot is out of sight, above.
        const slot = (((i - turn) % cards.length) + cards.length) % cards.length
        const gone = slot === cards.length - 1 && turn > 0
        const shown = slot < SLOTS && !gone
        return (
          <span
            key={card.id}
            className={cn(
              "absolute right-0 top-0 h-full w-[56px] overflow-hidden rounded-[13px] border-[3px] border-[#FBFAF7] bg-[#0B1233] bg-clip-padding transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] [--gap:-32px] lg:w-[92px] lg:rounded-[18px] lg:[--gap:-62px] lg:group-hover:[--gap:-70px]",
              slot === 3 && "max-lg:opacity-0",
            )}
            style={{
              zIndex: gone ? 9 : 8 - slot,
              opacity: shown ? undefined : 0,
              transform: gone ? "translateY(-105%) rotate(8deg)" : `translateX(calc(var(--gap) * ${slot})) rotate(${slot * -2.5}deg)`,
            }}
          >
            <CardPicture pictures={card.pictures} />
          </span>
        )
      })}
    </span>
  )
}

const ROW = {
  opportunities: ["Opportunities", "scholarships, grants and fellowships"],
  jobs: ["Jobs", "roles, from first internship up"],
  events: ["Events", "conferences, workshops and meetups"],
  resources: ["Resources", "guides, courses and templates"],
} as const

export function FeedRows({ data, still }: { data: LandingData; still: boolean }) {
  return (
    <section className="py-14 lg:py-24">
      <div className={WRAP}>
        <h2 className={H2} data-rise="">
          <CountUp to={data.open} /> things open right now
        </h2>
        <ul className="m-0 mt-6 list-none border-b border-[#E7E4DC] p-0 lg:mt-10">
          {data.feeds.map(({ feed, count, cards }, i) => {
            const [name, what] = ROW[feed]
            return (
              <li key={feed} data-rise="" className="border-t border-[#E7E4DC]">
                <Link
                  href={`/${feed}`}
                  className="group relative isolate grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#FF6A00] lg:grid-cols-[1fr_1fr_auto_40px] lg:gap-x-8 lg:py-6"
                >
                  {/* The row fills with lime from the bottom up. */}
                  <span aria-hidden className="absolute inset-y-0 -inset-x-5 -z-10 origin-bottom scale-y-0 bg-[#D6FF3F] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-y-100 lg:rounded-[22px]" />
                  <span className="min-w-0 lg:contents">
                    <h3 className="font-up-display m-0 text-[21px] font-bold leading-[1.25] transition-transform duration-300 ease-out lg:text-[34px] lg:group-hover:translate-x-2">{name}</h3>
                    <span className="mt-1 block text-[15px] leading-[1.45] text-[#5B5847] group-hover:text-[#0B1233] lg:mt-0 lg:text-[17px]">
                      <b className="font-bold text-[#0B1233]"><CountUp to={count} /></b> {what}
                    </span>
                  </span>
                  <Flyers cards={cards} wait={i * 650} still={still} />
                  <RiArrowRightLine className="hidden h-8 w-8 transition-transform duration-300 ease-out group-hover:translate-x-1.5 lg:block" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/** A column of flyers climbing beside the last call to join. */
export function Climbing({ cards, down = false, className }: { cards: LandingCard[]; down?: boolean; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-y-0 w-[170px] overflow-hidden", className)}>
      <div className={cn("up-climb", down && "down")} style={{ animationDuration: `${cards.length * 7}s` }}>
        {[...cards, ...cards].map((card, i) => (
          <span key={i} className="relative mb-4 block aspect-[4/5] w-full overflow-hidden rounded-[18px] bg-[#0B1233]">
            <CardPicture pictures={card.pictures} />
          </span>
        ))}
      </div>
    </div>
  )
}
