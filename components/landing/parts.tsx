"use client"

/** Small pieces shared by the landing page's sections. */

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { RiArrowRightLine, RiBookmarkLine, RiEyeLine, RiHeartLine } from "react-icons/ri"
import type { LandingCard } from "@/lib/landing/build"
import { countNow, newClimb, roundedMembers, type Climb } from "@/lib/landing/member-count"
import { useListingImpression } from "@/lib/listing-impressions"
import type { Picture } from "@/lib/listing-pictures"
import { trackCard } from "@/lib/traffic"
import { cn } from "@/lib/utils"

export const nf = (n: number) => n.toLocaleString("en-US")
export const WRAP = "mx-auto w-full max-w-[1200px] px-5 lg:px-10"
export const H2 = "font-up-display m-0 text-[25px] font-bold leading-[1.22] [text-wrap:balance] lg:text-[38px] lg:leading-[1.15]"

export function Go({ href, children, dark = false, className }: { href: string; children: React.ReactNode; dark?: boolean; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full px-7 text-[16.5px] font-extrabold transition-[background-color,transform] duration-200 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
        dark
          ? "bg-[#0B1233] text-[#FBFAF7] hover:bg-[#1A2350] focus-visible:outline-[#0B1233]"
          : "bg-[#FF6A00] text-[#0B1233] hover:bg-[#FF7F26] focus-visible:outline-[#FBFAF7]",
        className,
      )}
    >
      {children}
      <RiArrowRightLine className="up-nudge h-5 w-5 shrink-0" aria-hidden />
    </Link>
  )
}

/** A listing's picture. One that fails to load gives way to the next. */
export function CardPicture({ pictures, eager = false }: { pictures: Picture[]; eager?: boolean }) {
  const [failed, setFailed] = useState(0)
  // A flyer far from the frame's shape is shown whole over a blurred copy, never cropped through its words.
  const [whole, setWhole] = useState(false)
  const img = useRef<HTMLImageElement>(null)
  const picture = pictures[Math.min(failed, pictures.length - 1)]
  const fit = (el: HTMLImageElement) => {
    if (picture.kind === "logo") {
      // Google answers with a tiny globe when a site has no icon of its own.
      if (picture.unchecked && el.naturalWidth < 64) setFailed((n) => n + 1)
      return
    }
    const shape = el.naturalWidth / el.naturalHeight / 0.8
    setWhole(picture.kind === "flyer" && (shape > 1.45 || shape < 0.62))
  }
  // The server sent the picture, so it can load or fail before React is listening.
  useEffect(() => {
    const el = img.current
    if (!el?.complete) return
    if (el.naturalWidth === 0) setFailed((n) => n + 1)
    else fit(el)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picture?.src])

  if (!picture || failed >= pictures.length) return null
  const logo = picture.kind === "logo"
  return (
    <span className="absolute inset-0 grid place-items-center" style={{ background: logo ? picture.tile : undefined }}>
      {whole ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-55 blur-md" />
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={img}
        key={picture.src}
        src={picture.src}
        alt=""
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed((n) => n + 1)}
        onLoad={(event) => fit(event.currentTarget)}
        className={cn(
          "transition-transform duration-500 ease-out group-hover:scale-[1.04]",
          logo ? cn("max-h-[42%] w-[64%] object-contain", picture.unchecked && "w-[44%] rounded-xl", picture.blend && "mix-blend-multiply") : "absolute inset-0 h-full w-full",
          !logo && (whole ? "object-contain" : "object-cover"),
        )}
      />
    </span>
  )
}

export function Seen({ n, className }: { n: number; className?: string }) {
  return (
    <span aria-label={`${nf(n)} seen`} className={cn("inline-flex items-center gap-[5px] rounded-full bg-[#D6FF3F] px-2.5 py-1.5 text-[13px] font-extrabold leading-none tabular-nums text-[#0B1233]", className)}>
      <RiEyeLine className="h-[14px] w-[14px]" aria-hidden />
      {nf(n)}
    </span>
  )
}

/** A listing on the dark hero: flyer, how long is left, and how many people saw, saved and liked it. */
export function Poster({ card, at, eager }: { card: LandingCard; at: number; eager: boolean }) {
  const ref = useListingImpression(card.type, card.id)
  return (
    <li ref={ref} data-feed-card={card.id} className="up-card w-[158px] shrink-0 snap-start lg:w-auto lg:min-w-0" style={{ animationDelay: `${at * 70}ms` }}>
      <Link
        href={card.href}
        onClick={(event) => trackCard("click", card.type, card.id, event.currentTarget)}
        className="group block rounded-[18px] transition-transform duration-300 ease-out hover:-translate-y-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF6A00]"
      >
        <span className="relative block aspect-[4/5] overflow-hidden rounded-[18px] bg-[#141C45]">
          <CardPicture pictures={card.pictures} eager={eager} />
          {/* Some logos sit on navy: the edge keeps their tile apart from the page. */}
          <span aria-hidden className="absolute inset-0 rounded-[18px] shadow-[inset_0_0_0_1.5px_rgba(251,250,247,0.16)]" />
          {card.tag ? (
            <span className={cn("absolute left-2 top-2 rounded-full px-2.5 py-1.5 text-[12px] font-bold leading-none", card.hot ? "bg-[#FF6A00] text-[#0B1233]" : "bg-[#0B1233] text-[#FBFAF7]")}>{card.tag}</span>
          ) : null}
          <Seen n={card.seen} className="absolute bottom-2 left-2" />
        </span>
        <span className="mt-2.5 line-clamp-2 text-[14.5px] font-bold leading-[1.35] text-[#FBFAF7] [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-[3px]">{card.title}</span>
        <span className="mt-1.5 flex gap-3 text-[13px] font-bold tabular-nums text-[#B9BBC6]">
          <span className="inline-flex items-center gap-1">
            <RiBookmarkLine className="h-[15px] w-[15px]" aria-hidden />
            {card.saves ? `${nf(card.saves)} saved` : "Be first to save"}
          </span>
          {card.likes ? (
            <span className="inline-flex items-center gap-1" aria-label={`${nf(card.likes)} likes`}>
              <RiHeartLine className="h-[15px] w-[15px]" aria-hidden />
              {nf(card.likes)}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  )
}

/** Counts up from nothing the first time it is scrolled to. */
export function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(to)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined" || el.getBoundingClientRect().top < window.innerHeight) return setShown(to)
    setShown(0)
    let frame = 0
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      const start = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 1400)
        setShown(Math.round(to * (1 - (1 - t) ** 4)))
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    })
    watch.observe(el)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [to])
  return (
    <span ref={ref}>
      <span aria-hidden className="tabular-nums">{nf(shown)}{suffix}</span>
      <span className="sr-only">{nf(to)}{suffix}</span>
    </span>
  )
}

const KEEP = "up-member-climb"
const ASK_AGAIN_MS = 5 * 60 * 1000

/** The real member total from the database, and the number to show this second. Pausing the page holds it. */
export function useMembers(fromServer: number | null, still: boolean): { total: number | null; shown: number | null } {
  const [total, setTotal] = useState(fromServer)
  const [climb, setClimb] = useState<Climb | null>(null)
  const [now, setNow] = useState(0)

  useEffect(() => {
    let live = true
    const ask = () =>
      fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL ?? ""}/api/feed/member-count`)
        .then((response) => (response.ok ? response.json() : null))
        .then((body: { data?: { members?: number } } | null) => {
          const members = body?.data?.members
          if (live && typeof members === "number" && members > 0) setTotal(members)
        })
        .catch(() => {})
    void ask()
    const again = setInterval(() => !document.hidden && void ask(), ASK_AGAIN_MS)
    return () => {
      live = false
      clearInterval(again)
    }
  }, [])

  useEffect(() => {
    if (total === null) return
    // One climb per visit: opening a listing and coming back carries on from where it was.
    let mine: Climb | null = null
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEEP) ?? "null") as Climb | null
      if (kept && Number.isFinite(kept.from) && Number.isFinite(kept.at) && kept.from <= total) mine = kept
      if (!mine) sessionStorage.setItem(KEEP, JSON.stringify((mine = newClimb(total, Date.now()))))
    } catch {
      mine ??= newClimb(total, Date.now())
    }
    setClimb(mine)
    setNow(Date.now())
    if (still) return
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [total, still])

  if (total === null) return { total, shown: null }
  return { total, shown: climb ? countNow(total, climb, now) : newClimb(total, 0).from }
}

/** The count, with each digit that changes rolling up. */
export function MemberCount({ members, className }: { members: { total: number | null; shown: number | null }; className?: string }) {
  const { total, shown } = members
  if (total === null || shown === null) return <span className={className}>19,000+</span>
  const text = nf(shown)
  const was = nf(Math.max(0, shown - 1)).padStart(text.length, " ")
  return (
    <span className={cn("inline-flex", className)}>
      <span aria-hidden className="inline-flex">
        {[...text].map((char, i) =>
          char === "," ? (
            <span key={`c${i}`} className="leading-[1.1em]">,</span>
          ) : (
            <span key={text.length - i} className="up-digit">
              {char !== was[i] ? <span key={`o${shown}`} className="out">{was[i]}</span> : null}
              <span key={`i${char}`} className={char !== was[i] ? "in" : undefined}>{char}</span>
            </span>
          ),
        )}
      </span>
      <span className="sr-only">{roundedMembers(total)}</span>
    </span>
  )
}
