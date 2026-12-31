"use client"

/** Everything a member says about themselves: the back of their card, and beside it on a computer. */

import type { ReactNode } from "react"
import {
  RiArrowUpLine,
  RiBriefcaseLine,
  RiCalendarLine,
  RiGithubFill,
  RiGraduationCapLine,
  RiInstagramLine,
  RiLink,
  RiLinkedinBoxFill,
  RiMapPinLine,
  RiTiktokFill,
  RiTwitterXFill,
  RiYoutubeFill,
} from "react-icons/ri"
import type { IconType } from "react-icons"
import { normalizeProfileLink, profileLinkHost } from "@/lib/profile-links"
import { skillsOf, type ProfileData } from "@/lib/profile/view"
import { cn } from "@/lib/utils"

const SOCIAL: Record<string, { Icon: IconType; label: string }> = {
  linkedin: { Icon: RiLinkedinBoxFill, label: "LinkedIn" },
  twitter: { Icon: RiTwitterXFill, label: "X" },
  instagram: { Icon: RiInstagramLine, label: "Instagram" },
  github: { Icon: RiGithubFill, label: "GitHub" },
  youtube: { Icon: RiYoutubeFill, label: "YouTube" },
  tiktok: { Icon: RiTiktokFill, label: "TikTok" },
}

function Chips({ label, items, onNavy }: { label: string; items: string[]; onNavy: boolean }) {
  if (items.length === 0) return null
  return (
    <div>
      <p className="mb-1.5 text-[12.5px] font-bold opacity-65">{label}</p>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
          <li key={`${item}-${i}`} className={cn("rounded-full px-2.5 py-1.5 text-[13px] font-semibold leading-tight", onNavy ? "bg-white/[0.12]" : "bg-up-fill")}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ProfileAbout({ profile, onNavy = false, className }: { profile: ProfileData; onNavy?: boolean; className?: string }) {
  const { onboarding, work, education } = profile
  const school = onboarding?.institution || education?.school
  const facts: [IconType, string | null | undefined][] = [
    [RiMapPinLine, [onboarding?.city, onboarding?.province, onboarding?.country].filter(Boolean).join(", ")],
    [RiBriefcaseLine, work?.company ? [work.title, work.company].filter(Boolean).join(" at ") : work?.title],
    [RiGraduationCapLine, [onboarding?.fieldOfStudy, school, onboarding?.educationLevel].filter(Boolean).join(", ")],
    [RiArrowUpLine, onboarding?.careerStage],
    [RiCalendarLine, `Joined ${new Date(profile.createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}`],
  ]
  // Stored links predate validation: older ones can lack https:// or be junk. Drop what would not open.
  const website = normalizeProfileLink(profile.website) || null
  const socials = Object.entries(profile.socialLinks ?? {})
    .map(([platform, url]) => ({ platform, url: normalizeProfileLink(url, platform), social: SOCIAL[platform] }))
    .filter((row) => row.url && row.social)
  const strong = onNavy ? "text-[#FBFAF7]" : "text-foreground"
  const row = (Icon: IconType, text: ReactNode, key: string) => (
    <li key={key} className="flex items-start gap-2 text-[13.5px] leading-snug">
      <Icon className="mt-[2px] h-[15px] w-[15px] shrink-0 opacity-65" aria-hidden />
      <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
    </li>
  )

  return (
    <div className={cn("space-y-3.5", strong, className)}>
      {profile.bio ? <p className="whitespace-pre-line text-[14px] leading-relaxed [overflow-wrap:anywhere]">{profile.bio}</p> : null}
      <ul className="space-y-1.5">{facts.map(([Icon, text], i) => (text ? row(Icon, text, String(i)) : null))}</ul>
      <Chips label="Skills" items={skillsOf(profile)} onNavy={onNavy} />
      <Chips label="Looking for" items={onboarding?.aspirations ?? []} onNavy={onNavy} />
      <Chips label="Interested in" items={onboarding?.interests ?? []} onNavy={onNavy} />
      <Chips label="Fields" items={onboarding?.industrySectors ?? []} onNavy={onNavy} />
      {website || socials.length > 0 ? (
        <ul className="flex flex-wrap items-center gap-1.5">
          {website ? (
            <li className="min-w-0">
              <a
                href={website}
                target="_blank"
                rel="noopener noreferrer"
                className={cn("inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-bold hover:underline", onNavy ? "bg-white/[0.12]" : "bg-up-fill")}
              >
                <RiLink className="h-4 w-4 shrink-0" aria-hidden />
                <span className="truncate">{profileLinkHost(website)}</span>
              </a>
            </li>
          ) : null}
          {socials.map(({ platform, url, social: { Icon, label } }) => (
            <li key={platform}>
              <a
                href={url as string}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className={cn("grid h-11 w-11 place-items-center rounded-full transition-colors hover:text-up-orange", onNavy ? "bg-white/[0.12]" : "bg-up-fill")}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
