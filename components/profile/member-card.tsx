"use client"

/**
 * The top of a profile: one card with who this is and their numbers. It turns over, and
 * the back holds everything else they say about themselves.
 *
 * The front sets the size; a long back scrolls inside it, so turning never moves the page.
 */

import Link from "next/link"
import { useRef, useState, type ReactNode } from "react"
import { RiEditLine, RiLockLine, RiRefreshLine, RiShareLine, RiShieldLine } from "react-icons/ri"
import { ProfileAbout } from "@/components/profile/profile-about"
import { UpLogo } from "@/components/up/up-logo"
import { sizedImage } from "@/lib/images/cloudinary"
import { formatCount } from "@/lib/playlist-engagement"
import type { Progress } from "@/lib/progress"
import { lineOf, type ProfileData } from "@/lib/profile/view"
import { isFounderBatch } from "@/lib/roles"
import { cn } from "@/lib/utils"

/** Null while it is not known yet. */
export type CardNumber = { n: number | null; label: string }

const FACE = "flex flex-col overflow-hidden rounded-[28px] bg-up-lead p-[18px] text-[#FBFAF7] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09)] [-webkit-backface-visibility:hidden] [backface-visibility:hidden]"
const PILL = "inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-5 text-[14.5px] font-bold transition-transform active:scale-[0.97]"
const QUIET = cn(PILL, "bg-white/[0.13] hover:bg-white/[0.2]")
const LOUD = cn(PILL, "bg-up-orange text-[#0B1233]")

function Photo({ profile, name }: { profile: ProfileData; name: string }) {
  const [gone, setGone] = useState(false)
  return (
    <span className="relative block h-[104px] w-[104px] shrink-0">
      {/* data-private: the name stays out of tap reports and replays. */}
      <span data-private className="grid h-full w-full place-items-center overflow-hidden rounded-[26px] bg-[#D6FF3F] shadow-[0_0_0_4px_var(--up-lead)]">
        {profile.profileImage && !gone ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sizedImage(profile.profileImage, 104)} alt={name} referrerPolicy="no-referrer" onError={() => setGone(true)} className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden className="font-display text-[42px] font-bold text-[#0B1233]">
            {name.charAt(0).toUpperCase()}
          </span>
        )}
      </span>
      {profile.isPrivate ? (
        <span className="absolute -bottom-1.5 -right-1.5 grid h-8 w-8 place-items-center rounded-full bg-[#FBFAF7] text-[#0B1233]" title="Private profile">
          <RiLockLine className="h-4 w-4" aria-label="Private profile" />
        </span>
      ) : null}
    </span>
  )
}

export function MemberCard({
  profile,
  name,
  isOwner,
  numbers,
  level,
  subscribers,
  subscribe,
  onShare,
}: {
  profile: ProfileData
  name: string
  isOwner: boolean
  numbers: CardNumber[]
  level?: Progress["level"] | null
  /** On your own card, said under your name. */
  subscribers?: number
  subscribe?: ReactNode
  onShare?: () => void
}) {
  const [turned, setTurned] = useState(false)
  const toBack = useRef<HTMLButtonElement>(null)
  const toFront = useRef<HTMLButtonElement>(null)
  const turn = (next: boolean) => {
    setTurned(next)
    // The side that turned away can no longer be used, so the focus goes along.
    requestAnimationFrame(() => (next ? toFront : toBack).current?.focus({ preventScroll: true }))
  }
  const line = lineOf(profile)
  const admin = profile.role === "admin" || profile.role === "super_admin"

  return (
    <section aria-label={isOwner ? "Your card" : `${name}'s card`} className="h-full [perspective:1300px]">
      <div className={cn("relative h-full transition-transform duration-500 ease-out [transform-style:preserve-3d]", turned && "[transform:rotateY(180deg)]")}>
        <div
          className={cn(FACE, "relative h-full min-h-[392px] cursor-pointer")}
          inert={turned}
          // Anywhere on the card turns it; the button below does the same for a keyboard.
          onClick={(event) => !(event.target as HTMLElement).closest("a,button,[role=menu]") && turn(true)}
        >
          <span aria-hidden className="pointer-events-none absolute -top-[34px] right-[62px] h-[70px] w-[84px] rotate-[7deg] rounded-[20px] bg-up-lime" />
          <span aria-hidden className="pointer-events-none absolute -right-[34px] -top-[44px] h-[120px] w-[170px] -rotate-[8deg] rounded-[20px] bg-up-orange" />
          <UpLogo tone="navy" height={24} alt="" className="absolute right-5 top-[17px] w-[41px]" />

          <div className="relative">
            <Photo profile={profile} name={name} />
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <h1 data-private className="font-display text-[23px] font-bold leading-[1.15] [overflow-wrap:anywhere]">
              {name}
            </h1>
            {isFounderBatch(profile.role) ? <span className="rounded-full bg-[#D6FF3F] px-2.5 py-1 text-[12px] font-bold leading-none text-[#0B1233]">Founder Batch</span> : null}
            {admin ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.14] px-2.5 py-1 text-[12px] font-bold leading-none">
                <RiShieldLine className="h-3 w-3" aria-hidden />
                Admin
              </span>
            ) : null}
          </div>
          {line ? <p className="mt-1 line-clamp-2 text-[14px] leading-snug opacity-75">{line}</p> : null}
          {subscribers ? (
            <p className="mt-0.5 text-[14px] tabular-nums opacity-75">
              {formatCount(subscribers)} {subscribers === 1 ? "subscriber" : "subscribers"}
            </p>
          ) : null}

          {numbers.length > 0 ? (
            <dl className="mt-4 grid grid-cols-3 gap-2">
              {numbers.map(({ n, label }) => (
                <div key={label} className="flex min-w-0 flex-col-reverse justify-end">
                  <dt className="text-[12px] font-semibold leading-tight opacity-70">{label}</dt>
                  <dd className={cn("font-display text-[25px] font-bold leading-[1.15] tabular-nums text-[#D6FF3F]", n === null && "animate-pulse opacity-40")}>
                    {n === null ? "–" : formatCount(n)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          {!isOwner && profile.bio ? <p className="mt-4 line-clamp-3 whitespace-pre-line text-[14px] leading-relaxed opacity-80 [overflow-wrap:anywhere]">{profile.bio}</p> : null}
          {level ? (
            <div className="mt-4">
              <p className="flex items-baseline justify-between gap-3 text-[13px] font-bold">
                <span>
                  Level {level.level} · {level.name}
                </span>
                {level.next ? (
                  <span className="shrink-0 font-semibold opacity-70">
                    {level.next.toGo} to Level {level.next.level}
                  </span>
                ) : null}
              </p>
              <div className="mt-2 h-[7px] overflow-hidden rounded-full bg-white/[0.17]" aria-hidden>
                <div className="h-full rounded-full bg-[#D6FF3F]" style={{ width: `${level.next ? Math.max(3, Math.min(100, (level.applies / level.next.at) * 100)) : 100}%` }} />
              </div>
            </div>
          ) : null}

          <div className="mt-auto flex gap-2 pt-5">
            {isOwner ? (
              <>
                <button type="button" onClick={onShare} className={cn(LOUD, "flex-1 whitespace-nowrap px-3")}>
                  <RiShareLine className="h-[18px] w-[18px]" aria-hidden />
                  Share my card
                </button>
                <Link href="/profile/settings" className={QUIET}>
                  Edit
                </Link>
                <button ref={toBack} type="button" onClick={() => turn(true)} aria-label="Turn the card over" className={cn(QUIET, "w-[46px] shrink-0 px-0")}>
                  <RiRefreshLine className="h-5 w-5" aria-hidden />
                </button>
              </>
            ) : (
              <>
                {subscribe}
                <button ref={toBack} type="button" onClick={() => turn(true)} className={QUIET}>
                  About
                </button>
              </>
            )}
          </div>
        </div>

        <div className={cn(FACE, "absolute inset-0 [transform:rotateY(180deg)]")} inert={!turned}>
          <h2 className="mb-3 font-display text-[18px] font-bold leading-tight">{isOwner ? "About you" : `About ${name}`}</h2>
          <div className="-mr-2 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2 [scrollbar-color:rgba(255,255,255,0.25)_transparent] [scrollbar-width:thin]">
            <ProfileAbout profile={profile} onNavy />
          </div>
          <div className="flex gap-2 pt-3">
            {isOwner ? (
              <Link href="/profile/settings" className={cn(LOUD, "flex-1")}>
                <RiEditLine className="h-[18px] w-[18px]" aria-hidden />
                Edit
              </Link>
            ) : null}
            <button ref={toFront} type="button" onClick={() => turn(false)} className={cn(QUIET, "flex-1")}>
              <RiRefreshLine className="h-[18px] w-[18px]" aria-hidden />
              Turn back
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
