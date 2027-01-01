"use client"

import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { RiArrowLeftLine, RiCheckboxCircleFill, RiGift2Fill, RiKey2Fill, RiLockFill } from "react-icons/ri"
import { ADVENT_ICONS } from "./advent-icons"
import { useSeason } from "@/components/seasonal/season-context"
import { PopupSnow } from "./popup-snow"
import { HolidayFlyby } from "./holiday-flyby"
import { UpMascot } from "./up-mascot"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useAuth } from "@/lib/auth-context"
import { fetchAdventCalendar, markGiftOpened } from "@/lib/gifts/api"
import { mockAdventCalendar } from "@/lib/gifts/advent-mock"
import { openGiftPopup } from "@/lib/gifts/popup-bus"
import { claimInterruption } from "@/lib/interruptions"
import { authHref, savePendingIntent } from "@/lib/pending-intent"
import { giftHref } from "@/lib/gifts/routes"
import type { AdventCalendar, AdventDoor } from "@/lib/gifts/types"
import { cn } from "@/lib/utils"
import { sizedImage } from "@/lib/images/cloudinary"

/**
 * The advent calendar (14-25 December), built on the gift system.
 *
 * A gift box peeks over the right edge of the screen. Tapping it opens the
 * calendar: twelve doors, one per day. A door opens on its date (00:00 Lagos,
 * enforced by the backend, not here); past doors can be caught up until 31
 * January, after which unopened gifts are gone and opened ones stay in the
 * reader's Gifts for good. Guests see the box and the doors, and opening one
 * asks them to sign up. Admins can open every door to check the days.
 *
 * While doors are opening (14-25 Dec) the calendar is the day's first pop-up:
 * it opens by itself on the reader's first visit each day, ahead of the other
 * automatic pop-ups. Tapping an open door hands that day's gift to the gift
 * popup (confetti, the dressed mascot, Santa's sleigh); guests get a sign-up
 * card instead.
 *
 * `?advent=N` (from the push and the emails) opens door N's gift on load;
 * `?advent=preview` shows the box outside its dates for this tab;
 * `?adventMock=1` (local development only) swaps in a sample calendar set to
 * 16 December, so the whole flow can be tried before real gifts exist.
 */

const HIDDEN_ON = ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/onboarding"]
const PREVIEW_KEY = "up-advent-preview"
const MOCK_KEY = "up-advent-mock"
const AUTO_KEY = "up-advent-auto"
const DAY_MS = 24 * 60 * 60 * 1000

/** Local development only: is the sample calendar on for this tab? */
function wantsMock(): boolean {
  if (process.env.NODE_ENV !== "development") return false
  try {
    const flag = new URLSearchParams(window.location.search).get("adventMock")
    if (flag === "1") sessionStorage.setItem(MOCK_KEY, "1")
    if (flag === "0") sessionStorage.removeItem(MOCK_KEY)
    return sessionStorage.getItem(MOCK_KEY) === "1"
  } catch {
    return false
  }
}

type Panel = { kind: "grid" } | { kind: "door"; door: AdventDoor }

export default function AdventGiftBox() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()
  const { isAuthenticated, isLoading } = useAuth()

  const [calendar, setCalendar] = useState<AdventCalendar | null>(null)
  const [open, setOpen] = useState(false)
  const [panel, setPanel] = useState<Panel>({ kind: "grid" })
  const [preview, setPreview] = useState(false)

  // Reload whenever the session changes: a guest who signs in gets their gifts.
  useEffect(() => {
    if (isLoading) return
    let cancelled = false
    if (wantsMock()) {
      setCalendar(mockAdventCalendar())
      return
    }
    fetchAdventCalendar().then((cal) => {
      if (!cancelled) setCalendar(cal)
    })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isLoading])

  // ?advent=N opens on that door's day; ?advent=preview pins the box for the tab.
  const adventParam = searchParams?.get("advent") ?? null
  useEffect(() => {
    // "show" (admin preview frames): show the box on this page only, never stored.
    if (adventParam === "show") return setPreview(true)
    try {
      if (adventParam === "preview") sessionStorage.setItem(PREVIEW_KEY, "1")
      if (adventParam === "auto") sessionStorage.removeItem(PREVIEW_KEY)
      setPreview(sessionStorage.getItem(PREVIEW_KEY) === "1")
    } catch {
      /* storage blocked */
    }
  }, [adventParam])
  useEffect(() => {
    // Only a door number acts; "preview" just pins the box. A door the reader
    // may open goes straight to its gift popup; otherwise the calendar opens
    // (on the sign-up card for a guest).
    if (!adventParam || !calendar || !/^\d+$/.test(adventParam)) return
    const n = parseInt(adventParam, 10)
    const door = calendar.days.find((d) => d.day === n)
    if (door?.canOpen && door.gift) {
      revealGift(door)
      return
    }
    setOpen(true)
    setPanel(door && !calendar.signedIn && door.unlocked ? { kind: "door", door } : { kind: "grid" })
    // revealGift only reads stable setters; adding it would re-run on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adventParam, calendar])

  // The day's first pop-up: open by itself once per day while doors are
  // opening (a door opened today, 14-25 Dec). The mock opens every load.
  const autoOpened = useRef(false)
  useEffect(() => {
    if (!calendar || autoOpened.current || HIDDEN_ON.some((p) => pathname?.startsWith(p))) return
    if (adventParam && /^\d+$/.test(adventParam)) return
    const now = Date.parse(calendar.now)
    const doorToday = calendar.days.some((d) => {
      const t = Date.parse(d.unlockAt)
      return now >= t && now < t + DAY_MS
    })
    if (!doorToday) return
    const mock = wantsMock()
    const today = calendar.now.slice(0, 10)
    try {
      if (!mock && localStorage.getItem(AUTO_KEY) === today) return
    } catch {
      /* storage blocked: still open once for this page */
    }
    autoOpened.current = true
    if (!claimInterruption("advent")) return
    // A beat after the page settles, so it lands as a moment, not a flash.
    const t = window.setTimeout(() => {
      setOpen(true)
      try {
        if (!mock) localStorage.setItem(AUTO_KEY, today)
      } catch {
        /* fine */
      }
    }, 900)
    return () => window.clearTimeout(t)
  }, [calendar, adventParam, pathname])

  const inSeason = useMemo(() => {
    if (!calendar) return false
    const now = Date.parse(calendar.now)
    return now >= Date.parse(calendar.startsAt) && now < Date.parse(calendar.closesAt)
  }, [calendar])

  const waiting = calendar?.days.filter((d) => d.canOpen && !d.opened).length ?? 0
  const openedCount = calendar?.days.filter((d) => d.opened).length ?? 0

  /** Hand an open door's gift to the gift popup, and count it as opened. */
  const revealGift = useCallback((door: AdventDoor) => {
    if (!door.gift) return
    const gift = door.gift
    if (!door.opened && !door.adminPreview) {
      if (!gift._id.startsWith("preview-")) markGiftOpened(gift._id)
      setCalendar((cal) =>
        cal ? { ...cal, days: cal.days.map((d) => (d.day === door.day ? { ...d, opened: true } : d)) } : cal,
      )
    }
    setOpen(false)
    setPanel({ kind: "grid" })
    // Let the calendar slide away first, then the celebration.
    window.setTimeout(() => openGiftPopup(gift), 220)
  }, [])

  const onOpenDoor = useCallback(
    (door: AdventDoor) => {
      // Signed in and open: straight to the gift popup.
      if (door.canOpen && door.gift) return revealGift(door)
      // A guest on an open door: the sign-up card.
      setPanel({ kind: "door", door })
    },
    [revealGift],
  )

  const close = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setPanel({ kind: "grid" })
      if (adventParam && adventParam !== "preview") {
        // Drop ?advent=N so a refresh does not reopen it.
        const params = new URLSearchParams(searchParams?.toString())
        params.delete("advent")
        const qs = params.toString()
        router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false })
      }
    }
  }

  if (!calendar || HIDDEN_ON.some((p) => pathname?.startsWith(p))) return null
  const visible = inSeason || preview || (calendar.isAdmin && !calendar.closed) || open
  if (!visible) return null

  return (
    <>
      <PeekingBox waiting={waiting} onClick={() => setOpen(true)} />

      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="max-w-[580px] gap-0 overflow-y-auto overflow-x-hidden border-0 bg-[#B3121B] bg-[radial-gradient(rgba(255,255,255,0.07)_1.5px,transparent_1.6px)] bg-[length:18px_18px] p-0 pt-0 text-white sm:max-w-[580px] sm:p-0 [&>button]:z-10 [&>button]:bg-white/15 [&>button]:text-white [&>div:first-child]:bg-white/40">
          {/* Snow falling behind the doors, and Santa flying past now and then */}
          <PopupSnow always />
          {/* Flies in the garland strip, above the title, so it never covers it. */}
          <HolidayFlyby season="christmas" className="-top-4" />
          {/* Gold stitched ribbon along the top edge */}
          <div aria-hidden className="h-1.5 w-full bg-[repeating-linear-gradient(90deg,#FFC93C_0_14px,transparent_14px_22px)]" />
          <CalendarHeader calendar={calendar} openedCount={openedCount} />
          <div className="px-3.5 pb-5 sm:px-6 sm:pb-6">
            {panel.kind === "grid" ? (
              <DoorGrid calendar={calendar} onOpenDoor={onOpenDoor} onAdminLink={() => setOpen(false)} />
            ) : (
              <DoorReveal
                door={calendar.days.find((d) => d.day === panel.door.day) ?? panel.door}
                signedIn={calendar.signedIn}
                onBack={() => setPanel({ kind: "grid" })}
                onGo={(id) => {
                  setOpen(false)
                  router.push(giftHref(id))
                }}
              />
            )}

            {/* The UP mascot, in its Santa hat, with today's nudge */}
            <div className="relative mt-4 flex items-end gap-2">
              <UpMascot season="christmas" className="relative z-[1] -mb-1 h-28 w-auto shrink-0 sm:h-32" />
              <div className="relative mb-4 flex flex-1 items-center gap-2.5 rounded-[18px] bg-[#FFF6E5] px-4 py-3 text-[#3A0A0D] shadow-[0_4px_0_#8E0E15]">
                <span aria-hidden className="absolute -left-2 bottom-4 h-4 w-4 rotate-45 bg-[#FFF6E5]" />
                <RiKey2Fill className="relative h-5 w-5 shrink-0 text-[#E8A010]" aria-hidden />
                <p className="relative text-[13px] font-bold leading-snug">
                  {calendar.signedIn
                    ? waiting > 0
                      ? `${waiting} door${waiting === 1 ? " is" : "s are"} waiting for you! Come back every day for a new one.`
                      : "Visit daily and open a new door every day."
                    : "Sign up and open a new door every day!"}
                </p>
              </div>
            </div>
            <p className="mt-3 text-center text-[12px] leading-relaxed text-white/75">
              Missed one? Past doors stay open until 31 January. After that, unopened gifts disappear. The ones you
              open are yours to keep.
            </p>
            {calendar.isAdmin && (
              <p className="mt-2 text-center text-[12px] font-semibold text-[#FFC93C]">
                Admin view: you can open every door.{" "}
                <Link href="/dashboard/admin/gifts" className="underline underline-offset-2" onClick={() => setOpen(false)}>
                  Set the doors in Gifts
                </Link>
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The door whose day it is today (the one that gets the "Today's gift" ribbon). */
function isTodaysDoor(door: AdventDoor, nowMs: number) {
  const t = Date.parse(door.unlockAt)
  return nowMs >= t && nowMs < t + DAY_MS
}

/** The present, two-thirds hidden past the right edge; it slides out a little on hover. */
/** Red and gold until Christmas; midnight blue, gold and the new year from 1 January. */
const BOX_LOOK = {
  christmas: { glow: "#FFC93C", bow: "#FFC93C", bowShade: "#F0A818", knot: "#FFD966", lid: "#E2312D", box: "#C41A22", ribbon: "#FFC93C", spark: "#FFF6D6", shadow: "drop-shadow-[0_10px_18px_rgba(120,0,10,0.45)]" },
  newyear: { glow: "#F5C04A", bow: "#F5C04A", bowShade: "#C98F1D", knot: "#FFE39A", lid: "#2A3BA0", box: "#1B2670", ribbon: "#F5C04A", spark: "#FFFFFF", shadow: "drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)]" },
} as const

function PeekingBox({ waiting, onClick }: { waiting: number; onClick: () => void }) {
  const { season } = useSeason()
  // By the month, not the theme: the theme ends on 3 January, the gifts on the 31st,
  // and the box must not go back to Christmas red in between.
  const newYear = season === "newyear" || new Date().getMonth() === 0
  const look = newYear ? BOX_LOOK.newyear : BOX_LOOK.christmas
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={waiting > 0 ? `Open your advent calendar, ${waiting} door${waiting === 1 ? "" : "s"} waiting` : "Open your advent calendar"}
      data-testid="advent-gift-box"
      className="stays-put group fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-[44] -translate-x-[34%] outline-none transition-[transform,top] duration-300 ease-out hover:-translate-x-[14%] focus-visible:-translate-x-[14%] lg:bottom-6 max-lg:[html:has([data-action-bar])_&]:bottom-auto max-lg:[html:has([data-action-bar])_&]:top-[calc(5.5rem+env(safe-area-inset-top,0px))] [html[data-reels]_&]:bottom-auto [html[data-reels]_&]:top-[calc(6rem+env(safe-area-inset-top,0px))] [html[data-reels][data-feed-bar=open]_&]:top-[calc(14rem+env(safe-area-inset-top,0px))]"
      // On the reels it hangs just under the feed header, clear of every slide's text.
      // On a listing page it hangs by the picture, off the pinned Apply button.
      // Left side: the right has a reel's like, save and share, and the Work with us pill.
      style={{ left: "var(--app-content-left, 0px)" }}
      data-look={newYear ? "newyear" : "christmas"}
    >
      <span className={cn("block", waiting > 0 ? "animate-[up-box-nudge_4s_ease-in-out_infinite]" : "")}>
        <svg viewBox="0 0 80 84" className={cn("h-[84px] w-[80px] lg:h-[100px] lg:w-[96px]", look.shadow)} aria-hidden>
          {/* Glow */}
          <circle cx="40" cy="50" r="34" fill={look.glow} opacity="0.28" className="animate-[up-twinkle_2.6s_ease-in-out_infinite]" />
          {/* Bow */}
          <path d="M40 24 C28 6 10 12 18 23 C23 29 35 27 40 24 Z" fill={look.bow} />
          <path d="M40 24 C52 6 70 12 62 23 C57 29 45 27 40 24 Z" fill={look.bowShade} />
          <circle cx="40" cy="24" r="5" fill={look.knot} />
          {/* Lid */}
          <rect x="6" y="26" width="68" height="15" rx="4" fill={look.lid} />
          <rect x="6" y="26" width="68" height="4" rx="2" fill="rgba(255,255,255,0.25)" />
          {/* Box */}
          <rect x="10" y="40" width="60" height="38" rx="4" fill={look.box} />
          {/* Gold ribbon */}
          <rect x="35" y="26" width="10" height="52" fill={look.ribbon} />
          <rect x="10" y="52" width="60" height="7" fill={look.ribbon} opacity="0.9" />
          {/* Polka dots */}
          <circle cx="20" cy="68" r="2.4" fill="#FFFFFF" opacity="0.5" />
          <circle cx="58" cy="46" r="2.4" fill="#FFFFFF" opacity="0.5" />
          <circle cx="60" cy="70" r="2.4" fill="#FFFFFF" opacity="0.5" />
          {/* Sparkles */}
          <path d="M70 6 l2 4.4 4.4 2 -4.4 2 -2 4.4 -2 -4.4 -4.4 -2 4.4 -2z" fill={look.spark} className="animate-[up-twinkle_2s_ease-in-out_infinite]" />
          <path d="M8 12 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4z" fill={look.spark} className="animate-[up-twinkle_2.8s_ease-in-out_infinite]" />
          {newYear && (
            <>
              {/* Fireworks over the bow, and the year on a gold plate (kept to the half that shows) */}
              <g strokeWidth="1.8" strokeLinecap="round" className="animate-[up-twinkle_2.2s_ease-in-out_infinite]">
                <path d="M58 1 v4 M50 4 l2.6 2.8 M66 4 l-2.6 2.8 M47 11 h4 M69 11 h-4" stroke="#FF6A00" />
                <path d="M30 0 v3.4 M24 2.4 l2.2 2.4 M36 2.4 l-2.2 2.4" stroke="#D6FF3F" />
              </g>
              <rect x="30" y="58" width="38" height="16" rx="4" fill="#F5C04A" />
              <text x="49" y="70" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#0A0F2C">
                {new Date().getFullYear()}
              </text>
            </>
          )}
        </svg>
      </span>
      {waiting > 0 && (
        <span className="absolute -right-1 top-3 grid h-6 min-w-6 place-items-center rounded-full bg-[#16A34A] px-1.5 text-[12px] font-extrabold text-white ring-2 ring-white">
          {waiting}
        </span>
      )}
    </button>
  )
}

function CalendarHeader({ calendar, openedCount }: { calendar: AdventCalendar; openedCount: number }) {
  return (
    <div className="relative px-5 pb-4 pt-2 text-center sm:px-6">
      {/* Pine garland with baubles, and a gold bow in the middle */}
      <svg aria-hidden viewBox="0 0 400 54" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-12 w-full">
        <path d="M0 6 Q50 34 100 10 T200 10 T300 10 T400 6 L400 0 L0 0 Z" fill="#14532D" />
        <path d="M0 4 Q50 30 100 8 T200 8 T300 8 T400 4" stroke="#1F7A4D" strokeWidth="8" fill="none" strokeDasharray="2 5" strokeLinecap="round" />
        {[30, 75, 125, 170, 230, 275, 325, 370].map((x, i) => (
          <g key={x}>
            <line x1={x} y1={i % 2 ? 16 : 22} x2={x} y2={i % 2 ? 26 : 34} stroke="#FFC93C" strokeWidth="1" />
            <circle cx={x} cy={i % 2 ? 31 : 40} r="6" fill={["#FFC93C", "#FFFFFF", "#E2312D", "#FFC93C"][i % 4]} stroke="rgba(0,0,0,0.15)" />
          </g>
        ))}
      </svg>
      <svg aria-hidden viewBox="0 0 120 70" className="relative mx-auto mb-3 h-14 w-24">
        <path d="M60 30 C40 0 6 6 18 26 C26 38 50 36 60 30 Z" fill="#FFC93C" />
        <path d="M60 30 C80 0 114 6 102 26 C94 38 70 36 60 30 Z" fill="#F0A818" />
        <path d="M54 32 L40 66 L50 60 L56 68 L60 34 Z M66 32 L80 66 L70 60 L64 68 L60 34 Z" fill="#E8A010" />
        <circle cx="60" cy="31" r="8" fill="#FFD966" />
      </svg>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#FFC93C]">12 days to Christmas</p>
      <DialogTitle className="mt-0.5 font-display text-[30px] font-extrabold leading-tight text-white [text-shadow:0_3px_0_#7A0A10] sm:text-[34px]">
        Advent calendar
      </DialogTitle>
      <DialogDescription className="mt-1 text-[13px] text-white/85">
        {calendar.signedIn ? "A new gift on UP every day, 14 to 25 December" : "A new gift every day, 14 to 25 December. Sign up to open them."}
      </DialogDescription>
      {calendar.signedIn && (
        <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#FFC93C] px-3 py-1 text-[12px] font-extrabold text-[#7A0A10]">
          <RiGift2Fill className="h-3.5 w-3.5" aria-hidden /> {openedCount} of 12 opened
        </span>
      )}
    </div>
  )
}

function DoorGrid({
  calendar,
  onOpenDoor,
  onAdminLink,
}: {
  calendar: AdventCalendar
  onOpenDoor: (door: AdventDoor) => void
  onAdminLink: () => void
}) {
  // `n` counts taps, so tapping the same locked door again replays the hint
  // instead of leaving the screen exactly as it was ("Door N, locked" was
  // reported as doing nothing for this).
  const [hint, setHintState] = useState<{ text: string; admin?: boolean; n: number } | null>(null)
  const setHint = (next: { text: string; admin?: boolean } | null) =>
    setHintState((prev) => (next ? { ...next, n: (prev?.n ?? 0) + 1 } : prev && { ...prev, text: "" }))
  const nowMs = Date.parse(calendar.now)
  return (
    <div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-3.5">
        {calendar.days.map((door) => (
          <DoorTile
            key={door.day}
            door={door}
            signedIn={calendar.signedIn}
            isAdmin={calendar.isAdmin}
            today={isTodaysDoor(door, nowMs)}
            onClick={() => {
              setHint(null)
              if (door.canOpen) return onOpenDoor(door)
              if (calendar.isAdmin && !door.hasGift) return setHint({ text: `Door ${door.day} has no gift yet.`, admin: true })
              if (door.expired) return setHint({ text: `Door ${door.day} closed on 31 January.` })
              if (!door.unlocked) return setHint({ text: `Door ${door.day} opens on ${door.date} December.` })
              if (!calendar.signedIn) return onOpenDoor(door)
              return setHint({ text: `Door ${door.day}'s gift is on its way. Check back soon.` })
            }}
          />
        ))}
      </div>
      <p role="status" aria-live="polite" className="mt-3 min-h-[1.25rem] text-center text-[13px] font-bold text-[#FFC93C]">
        {hint?.text && (
          <span key={hint.n} className="inline-block duration-300 animate-in fade-in-0 zoom-in-95">
            {hint.text}
          </span>
        )}
        {hint?.text && hint.admin && (
          <>
            {" "}
            <Link href="/dashboard/admin/gifts" className="underline underline-offset-2" onClick={onAdminLink}>
              Add it in Gifts
            </Link>
          </>
        )}
      </p>
    </div>
  )
}

function DatePill({ date, tone = "light" }: { date: number; tone?: "light" | "dark" }) {
  return (
    <span
      className={cn(
        "absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums",
        tone === "light" ? "bg-white/25 text-white" : "bg-white text-[#14532D]",
      )}
    >
      {date}/12
    </span>
  )
}

function DoorTile({
  door,
  signedIn,
  isAdmin,
  today,
  onClick,
}: {
  door: AdventDoor
  signedIn: boolean
  isAdmin: boolean
  today: boolean
  onClick: () => void
}) {
  const Icon = ADVENT_ICONS[(door.day - 1) % ADVENT_ICONS.length]
  const ready = (door.canOpen && !door.opened && !door.adminPreview) || (!signedIn && door.unlocked)
  const showGift = (door.opened || door.adminPreview) && door.gift
  const emptyForAdmin = isAdmin && !door.hasGift
  const label = `Door ${door.day}, ${door.date} December${door.opened ? ", opened" : ready ? ", ready to open" : ", locked"}`

  const base =
    "relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-[18px] text-center outline-none transition-transform duration-200 focus-visible:ring-4 focus-visible:ring-[#FFC93C] active:scale-95"

  // Opened (or an admin peeking): the gift itself, on a calm slate tile.
  if (showGift) {
    return (
      <button type="button" onClick={onClick} aria-label={label} className={cn(base, "bg-[#7891A6] shadow-[0_4px_0_#566E82]")}>
        <span className="absolute left-1/2 top-[9%] grid h-[38%] w-[56%] -translate-x-1/2 place-items-center overflow-hidden rounded-[10px] bg-white/90">
          {door.gift!.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={sizedImage(door.gift!.image, 120)} alt="" className="h-full w-full object-cover" />
          ) : (
            <Icon className="h-[70%] w-[70%] text-[#B3121B]" />
          )}
        </span>
        <span className="absolute inset-x-1.5 top-[51%] line-clamp-2 text-[10px] font-bold leading-tight text-white">{door.gift!.title}</span>
        {door.adminPreview ? (
          <span className="absolute right-1.5 top-1.5 rounded-full bg-[#FFC93C] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#7A0A10]">Preview</span>
        ) : (
          <RiCheckboxCircleFill className="absolute right-1.5 top-1.5 h-5 w-5 text-[#7CFFB2]" aria-hidden />
        )}
        <DatePill date={door.date} />
      </button>
    )
  }

  // Ready to open: gold (or green with the ribbon when it is today's door).
  if (ready) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={cn(
          base,
          "animate-[up-door-wiggle_3.5s_ease-in-out_infinite] hover:-translate-y-0.5",
          today
            ? "bg-[#16A34A] shadow-[0_0_0_3px_#FFFFFF,0_6px_0_#0E6B30,0_0_26px_rgba(124,255,178,0.6)]"
            : "bg-[linear-gradient(160deg,#FFE08A,#F5A623)] shadow-[0_5px_0_#C77D0A,0_0_22px_rgba(255,201,60,0.55)]",
        )}
      >
        <span aria-hidden className="absolute inset-0 animate-[up-door-shine_2.8s_ease-in-out_infinite] bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.55)_50%,transparent_70%)] bg-[length:250%_100%]" />
        <Icon className={cn("relative mb-3 h-[48%] w-[48%]", today ? "text-white" : "text-[#B3121B]")} />
        {today ? (
          <span className="absolute inset-x-0 top-[58%] -translate-y-1/2 bg-[#0E6B30] py-1 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-[0_2px_0_rgba(0,0,0,0.2)] [clip-path:polygon(0_0,100%_0,94%_50%,100%_100%,0_100%,6%_50%)]">
            Today&apos;s gift
          </span>
        ) : (
          <span className="absolute top-[60%] -translate-y-1/2 rounded-full bg-[#B3121B] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">Open me</span>
        )}
        <DatePill date={door.date} tone={today ? "dark" : "light"} />
      </button>
    )
  }

  // Locked (or missed, or an empty door an admin still has to fill).
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={emptyForAdmin ? `Door ${door.day}, no gift set yet` : label}
      className={cn(
        base,
        emptyForAdmin ? "border-2 border-dashed border-[#FFC93C] bg-[#8E0E15]" : "bg-[#D7262F] shadow-[0_5px_0_#8E0E15]",
        door.expired && "opacity-50 grayscale",
      )}
    >
      {!emptyForAdmin && <span aria-hidden className="absolute inset-1.5 rounded-[14px] border-2 border-dotted border-white/30" />}
      <Icon className={cn("mb-6 h-[46%] w-[46%]", emptyForAdmin ? "text-white/25" : "text-white/90")} />
      {emptyForAdmin ? (
        <span className="absolute top-[56%] -translate-y-1/2 rounded-full bg-[#FFC93C] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#7A0A10]">+ Set gift</span>
      ) : door.expired ? (
        <span className="absolute top-[56%] -translate-y-1/2 text-[11px] font-extrabold uppercase text-white">Missed</span>
      ) : (
        <span className="absolute right-[18%] top-[46%] grid h-7 w-7 place-items-center rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.3)] ring-2 ring-[#D7262F]">
          <RiLockFill className="h-3.5 w-3.5 text-[#B3121B]" aria-hidden />
        </span>
      )}
      <DatePill date={door.date} />
    </button>
  )
}

function DoorReveal({
  door,
  signedIn,
  onBack,
  onGo,
}: {
  door: AdventDoor
  signedIn: boolean
  onBack: () => void
  onGo: (giftId: string) => void
}) {
  const gift = door.gift
  const Icon = ADVENT_ICONS[(door.day - 1) % ADVENT_ICONS.length]
  return (
    <div className="animate-[up-door-open_0.6s_cubic-bezier(.2,.9,.3,1.25)] [perspective:900px]">
      <button
        type="button"
        onClick={onBack}
        className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-bold text-white hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC93C]"
      >
        <RiArrowLeftLine className="h-4 w-4" aria-hidden /> All doors
      </button>

      <div className="overflow-hidden rounded-[22px] bg-[#FFF6E5] text-[#3A0A0D] shadow-[0_8px_0_#8E0E15]">
        <div className="relative grid h-44 place-items-center overflow-hidden bg-[linear-gradient(160deg,#FFE08A,#F5A623)]">
          {/* Confetti */}
          {Array.from({ length: 16 }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="absolute block h-2 w-1 animate-[up-confetti_1.6s_ease-out_both] rounded-sm"
              style={{
                left: `${(i * 53) % 100}%`,
                top: `${(i * 29) % 60}%`,
                background: ["#B3121B", "#16A34A", "#FFFFFF", "#0B1233"][i % 4],
                transform: `rotate(${i * 37}deg)`,
                animationDelay: `${(i % 6) * 0.06}s`,
              }}
            />
          ))}
          {gift?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={gift.image} alt="" className="relative h-[78%] max-w-[80%] rounded-[14px] object-cover shadow-[0_8px_20px_rgba(0,0,0,0.25)]" />
          ) : (
            <Icon className="relative h-24 w-24 text-[#B3121B]" />
          )}
          <span className="absolute left-3 top-3 rounded-full bg-[#B3121B] px-3 py-1 text-[11px] font-extrabold text-white">
            Door {door.day} · {door.date}/12
          </span>
        </div>
        <div className="p-5">
          {signedIn && gift ? (
            <>
              <h3 className="font-display text-[20px] font-extrabold leading-snug">{gift.title}</h3>
              <p className="mt-1.5 line-clamp-3 text-[14px] leading-relaxed text-[#3A0A0D]/75">{gift.description}</p>
              {door.adminPreview && (
                <p className="mt-2 text-[12px] font-bold text-[#B3121B]">Admin preview. Members can open this on {door.date} December.</p>
              )}
              <button
                type="button"
                onClick={() => onGo(gift._id)}
                className="mt-4 w-full rounded-full bg-[#B3121B] py-3.5 text-[15px] font-extrabold text-white shadow-[0_4px_0_#7A0A10] transition-transform active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFC93C]"
              >
                Open my gift
              </button>
            </>
          ) : (
            <>
              <h3 className="font-display text-[20px] font-extrabold leading-snug">Door {door.day} is open</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#3A0A0D]/75">
                Sign up free to open today&apos;s gift and every door until Christmas Day.
              </p>
              <Link
                href={authHref("/signup", { returnTo: `/?advent=${door.day}`, source: "advent" })}
                onClick={() => savePendingIntent({ returnTo: `/?advent=${door.day}`, source: "advent" })}
                className="mt-4 block w-full rounded-full bg-[#B3121B] py-3.5 text-center text-[15px] font-extrabold text-white shadow-[0_4px_0_#7A0A10] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFC93C]"
              >
                Sign up to open it
              </Link>
              <Link
                href={authHref("/login", { returnTo: `/?advent=${door.day}`, source: "advent" })}
                onClick={() => savePendingIntent({ returnTo: `/?advent=${door.day}`, source: "advent" })}
                className="mt-2.5 block text-center text-[13px] font-bold text-[#B3121B] underline underline-offset-2"
              >
                I have an account
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
