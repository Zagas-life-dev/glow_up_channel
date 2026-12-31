"use client"

/**
 * The first screen: "Show me [scholarships] for [students] [in Nigeria]" over real flyers.
 *
 * Until someone touches it, the sentence plays through a few examples by itself. The
 * first tap hands it over for good. Counts come with the page (lib/landing/words.ts);
 * only the cards of a sentence it has not played are fetched.
 */

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { RiArrowDownSLine, RiPauseLine, RiPlayLine } from "react-icons/ri"
import { Go, MemberCount, Poster, WRAP, nf, useMembers } from "@/components/landing/parts"
import type { LandingCard, LandingData } from "@/lib/landing/build"
import { BLANKS, fill, indexOf, optionsFor, type Pick3 } from "@/lib/landing/words"
import { cn } from "@/lib/utils"

const NEXT_MS = 5200
const ASK = ["What are you after?", "Who is it for?", "Where?"]

function HeroCards({ data, pick }: { data: LandingData; pick: Pick3 }) {
  const key = pick.join(".")
  const ready = data.demo.find((row) => row.pick.join(".") === key)?.cards
  const [fetched, setFetched] = useState<Record<string, LandingCard[] | "failed">>({})
  const got = ready ?? fetched[key]
  // The last cards stay, dimmed, while the next ones load.
  const last = useRef<{ key: string; cards: LandingCard[] } | null>(null)
  if (Array.isArray(got)) last.current = { key, cards: got }

  useEffect(() => {
    if (got) return
    let live = true
    fetch(`/api/landing?words=${key}`)
      .then((response) => (response.ok ? (response.json() as Promise<{ cards: LandingCard[] }>) : Promise.reject(new Error(String(response.status)))))
      .then(({ cards }) => live && setFetched((was) => ({ ...was, [key]: cards })))
      .catch(() => live && setFetched((was) => ({ ...was, [key]: "failed" })))
    return () => {
      live = false
    }
  }, [key, got])

  if (got === "failed" || !last.current) {
    return (
      <p className={cn(WRAP, "mt-8 text-[15.5px] text-[#FBFAF7]")}>
        These did not load.{" "}
        <Link href="/opportunities" className="font-bold underline underline-offset-4">
          See everything open
        </Link>
      </p>
    )
  }
  return (
    <ul
      key={last.current.key}
      aria-label="Open now"
      className={cn(
        "m-0 mt-7 flex list-none snap-x scroll-pl-5 gap-3 overflow-x-auto px-5 pb-1 pt-2 transition-opacity [scrollbar-width:none] lg:mx-auto lg:mt-8 lg:grid lg:max-w-[1200px] lg:grid-cols-5 lg:gap-[18px] lg:overflow-visible lg:px-10 [&::-webkit-scrollbar]:hidden",
        last.current.key !== key && "opacity-45",
        "lg:[&>li:nth-child(n+6)]:hidden",
      )}
    >
      {last.current.cards.map((card, i) => (
        <Poster key={card.id} card={card} at={i} eager={i < 5} />
      ))}
    </ul>
  )
}

export function Hero({
  data,
  members,
  still,
  onStill,
}: {
  data: LandingData | null
  members: ReturnType<typeof useMembers>
  still: boolean
  onStill: () => void
}) {
  const [pick, setPick] = useState<Pick3>(data?.demo[0]?.pick ?? [1, 1, 1])
  const [open, setOpen] = useState<number | null>(null)
  const [touched, setTouched] = useState(false)
  const box = useRef<HTMLElement>(null)
  const demo = data?.demo
  const playing = Boolean(demo && demo.length > 1) && !touched && !still

  useEffect(() => {
    if (!playing || !demo) return
    const next = setInterval(() => {
      // Only while it is on screen and being looked at.
      if (document.hidden || (box.current?.getBoundingClientRect().bottom ?? 0) < 200) return
      setPick((was) => demo[(demo.findIndex((row) => row.pick === was) + 1) % demo.length].pick)
    }, NEXT_MS)
    return () => clearInterval(next)
  }, [playing, demo])

  const total = data ? data.counts[indexOf(pick)] : 0
  const closing = data ? data.closing[indexOf(pick)] : 0
  const options = data && open !== null ? optionsFor(data.counts, pick, open) : []
  const choose = (blank: number, option: number) => {
    if (!data) return
    setPick(fill(data.counts, pick, blank, option))
    setOpen(null)
    document.getElementById(`landing-blank-${blank}`)?.focus()
  }

  return (
    // Touching anything in it stops the examples: nothing changes under a finger.
    <section
      ref={box}
      data-wwu-fab-hide=""
      onPointerDown={(event) => !(event.target as Element).closest("[data-pause]") && setTouched(true)}
      onFocusCapture={(event) => event.target.matches(":focus-visible") && !event.target.closest("[data-pause]") && setTouched(true)}
      onKeyDown={(event) => event.key === "Escape" && setOpen(null)}
      className="overflow-hidden bg-[#0B1233] pb-10 pt-5 text-[#FBFAF7] lg:pb-16 lg:pt-10"
    >
      <div className={WRAP}>
        <div className="lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-end lg:gap-[60px]">
          <h1 className="font-up-display m-0 text-[min(39px,11vw)] font-bold leading-[1.1] tracking-[-0.01em] lg:text-[68px] lg:leading-[1.05]">
            {["Get access.", "Get UP."].map((line, i) => (
              <span key={line} className="up-mask block pb-[0.06em]">
                <span className="up-word" style={{ animationDelay: `${i * 130}ms` }}>
                  {line}
                </span>{" "}
              </span>
            ))}
          </h1>
          <div>
            <p className="m-0 mt-3 text-[16px] leading-[1.5] text-[#C9CAD2] [text-wrap:pretty] lg:mt-0 lg:text-[19px]">
              Real opportunities, resources and support for young Africans preparing to lead the future of global work.
            </p>
            <p className="m-0 mt-3.5 flex flex-wrap items-center gap-x-2.5 text-[15px] font-semibold text-[#FF6A00] lg:mt-5 lg:text-[17px]">
              <span className="relative h-2.5 w-2.5 shrink-0" aria-hidden>
                <span className="up-ping absolute inset-0 rounded-full bg-[#D6FF3F]" />
                <span className="absolute inset-0 rounded-full bg-[#D6FF3F]" />
              </span>
              <MemberCount members={members} className="font-up-display text-[24px] font-extrabold text-[#D6FF3F] lg:text-[34px]" />
              members and counting
            </p>
          </div>
        </div>

        {data ? (
          <div className="mt-5 border-t border-[#2B3152] pt-5 lg:mt-9 lg:pt-8">
            <p className="font-up-display m-0 text-[clamp(16px,5.5vw,24px)] font-bold leading-[1.6] lg:text-[min(35px,2.75vw)] lg:leading-[1.5]">
              {BLANKS.map((words, blank) => (
                <span key={blank} className="block lg:inline">
                  {["Show me ", "for ", ""][blank]}
                  <button
                    type="button"
                    id={`landing-blank-${blank}`}
                    aria-expanded={open === blank}
                    aria-controls="landing-words"
                    aria-label={`${ASK[blank]} Now: ${words[pick[blank]]}`}
                    onClick={() => {
                      setTouched(true)
                      setOpen(open === blank ? null : blank)
                    }}
                    className={cn(
                      "inline-flex items-center gap-1 whitespace-nowrap border-b-[3px] leading-[1.22] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6FF3F]",
                      open === blank ? "border-[#D6FF3F] text-[#D6FF3F]" : "border-[#FF6A00] text-[#FF6A00] hover:border-[#FBFAF7] hover:text-[#FBFAF7]",
                    )}
                  >
                    <span className="up-mask">
                      <span key={words[pick[blank]]} className="up-word" style={{ animationDuration: "0.5s", animationDelay: `${blank * 70}ms` }}>
                        {words[pick[blank]]}
                      </span>
                    </span>
                    <RiArrowDownSLine className={cn("h-[0.8em] w-[0.8em] shrink-0 transition-transform duration-200", open === blank && "rotate-180")} aria-hidden />
                  </button>{" "}
                </span>
              ))}
            </p>
            <div id="landing-words" role="group" aria-label={open === null ? undefined : ASK[open]}>
              {open !== null ? (
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0 pb-1 pt-4">
                  {options.map(({ option, label, count }, i) => {
                    const on = pick[open] === option
                    return (
                      <li key={option} className="up-card" style={{ animationDelay: `${i * 25}ms`, animationDuration: "0.35s" }}>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => choose(open, option)}
                          className={cn(
                            "flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[15px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6FF3F]",
                            on ? "bg-[#D6FF3F] text-[#0B1233]" : "bg-[#232A49] hover:bg-[#343C60]",
                          )}
                        >
                          {label}
                          <span className={cn("text-[14px] tabular-nums", !on && "text-[#FF8A3A]")}>{nf(count)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3.5 lg:mt-7">
              <Go href="/signup" className="w-full lg:w-auto">
                {total > 2 ? (
                  <span>
                    Get access to all{" "}
                    <span key={total} className="up-mask">
                      <span className="up-word tabular-nums">{nf(total)}</span>
                    </span>
                  </span>
                ) : total === 2 ? (
                  "Get access to both"
                ) : (
                  "Get access to it"
                )}
              </Go>
              <p className="m-0 flex-1 text-[15px] font-semibold text-[#FF6A00] [text-wrap:balance] lg:text-[17px]" aria-live={touched ? "polite" : "off"}>
                <b className="text-[#FBFAF7]">{nf(total)} open now</b>
                {closing ? `, ${nf(closing)} close${closing === 1 ? "s" : ""} today` : ""}. Free to join.
              </p>
              <button
                type="button"
                data-pause=""
                onClick={onStill}
                aria-label={still ? "Play the movement on this page" : "Pause the movement on this page"}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#232A49] text-[#FBFAF7] transition-colors hover:bg-[#343C60] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6FF3F]"
              >
                {still ? <RiPlayLine className="h-5 w-5" aria-hidden /> : <RiPauseLine className="h-5 w-5" aria-hidden />}
              </button>
            </div>
          </div>
        ) : (
          <Go href="/signup" className="mt-7 w-full lg:w-auto">Get Access</Go>
        )}
      </div>
      {data ? <HeroCards data={data} pick={pick} /> : null}
    </section>
  )
}
