"use client"

import type { Season } from "@/lib/seasons"
import { createElement } from "react"

/**
 * How each story looks: its ring icon and its slide palette. Shared by the
 * rail, the viewer and the settings list so a story reads the same everywhere.
 *
 * Two-colour brand: navy and orange carry everything, lime only as the Events
 * accent (platform design decisions, Sept 2026).
 */

import {
  Briefcase,
  CalendarDays,
  Clock,
  Cpu,
  GraduationCap,
  HeartPulse,
  Landmark,
  Leaf,
  Megaphone,
  Microscope,
  Flame,
  Palette,
  Rocket,
  Sparkles,
  Sprout,
  Users,
  Wifi,
  BookOpen,
  type LucideIcon,
} from "lucide-react"

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "tech-events": Cpu,
  "tech-opportunities": Cpu,
  "tech-jobs": Cpu,
  "founder-funding": Rocket,
  "founder-events": Rocket,
  "creator-events": Palette,
  "creator-opportunities": Palette,
  "creator-jobs": Palette,
  "hiring-now": Briefcase,
  "remote-jobs": Wifi,
  scholarships: GraduationCap,
  internships: GraduationCap,
  women: Users,
  finance: Landmark,
  marketing: Megaphone,
  health: HeartPulse,
  research: Microscope,
  climate: Leaf,
  impact: Sprout,
  education: BookOpen,
}

export function storyIcon(story: { kind: string; categoryId?: string | null }): LucideIcon {
  if (story.kind === "featured") return Flame
  if (story.kind === "digest") return Sparkles
  if (story.kind === "expiring") return Clock
  return (story.categoryId && CATEGORY_ICONS[story.categoryId]) || CalendarDays
}

/**
 * The story's icon as an element. Rendering `storyIcon(x)` through a local
 * `const Icon = …` reads to the React Compiler as a component created during
 * render (react-hooks/static-components), even though it is a fixed lookup.
 */
export function StoryIcon({
  story,
  className,
}: {
  story: { kind: string; categoryId?: string | null }
  className?: string
}) {
  return createElement(storyIcon(story), { className, "aria-hidden": true })
}

/** The disc inside the ring. */
export function storyDisc(story: { kind: string; categoryId?: string | null }): string {
  if (story.kind === "featured") return "bg-up-orange text-up-navy"
  if (story.kind === "digest") return "bg-up-navy text-up-orange"
  if (story.kind === "expiring") return "bg-up-orange text-white"
  if (story.categoryId?.endsWith("-events")) return "bg-up-lime text-up-lime-ink"
  return "bg-up-navy text-up-on-navy"
}

type SlideLook = { bg: string; accent: string; pill: string }
type SlideSet = { expiring: SlideLook; events: SlideLook; other: SlideLook }

/**
 * Holiday slide colours. Every background is dark enough for the slides' white
 * text, and each accent/pill pair was picked to read on its own background.
 * Written out whole so Tailwind sees every class.
 */
const SEASON_SLIDES: Record<Season, SlideSet> = {
  christmas: {
    expiring: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#FF5A4E_0%,#D7262F_45%,#7A0A10_100%)]", accent: "text-[#FFE08A]", pill: "bg-[#FFE08A] text-[#7A0A10]" },
    events: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#2A6B4E_0%,#0F3B2A_60%)]", accent: "text-[#FFC93C]", pill: "bg-[#FFC93C] text-[#0F3B2A]" },
    other: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#1F5A43_0%,#0B2A1E_60%)]", accent: "text-[#FF8A80]", pill: "bg-[#E2312D] text-white" },
  },
  halloween: {
    expiring: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#FF8A3D_0%,#FF6A00_45%,#7A2E00_100%)]", accent: "text-[#1C1033]", pill: "bg-[#1C1033] text-white" },
    events: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#3B2266_0%,#1C1033_60%)]", accent: "text-[#C4A1FF]", pill: "bg-[#9B5CFF] text-white" },
    other: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#2A1A4A_0%,#120A22_60%)]", accent: "text-[#FF8A3D]", pill: "bg-[#FF6A00] text-[#120A22]" },
  },
  easter: {
    expiring: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#F472B6_0%,#DB2777_45%,#831843_100%)]", accent: "text-[#FFE4F1]", pill: "bg-white text-[#831843]" },
    events: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#4C3A8C_0%,#2A1F57_60%)]", accent: "text-[#8EE3C8]", pill: "bg-[#8EE3C8] text-[#2A1F57]" },
    other: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#4C3A8C_0%,#231A4A_60%)]", accent: "text-[#F9A8D4]", pill: "bg-[#EC4899] text-white" },
  },
  eid: {
    expiring: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#C99A1E_0%,#7F5C08_45%,#3A2903_100%)]", accent: "text-[#FFE08A]", pill: "bg-[#0B3D33] text-[#FFE08A]" },
    events: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#145A4A_0%,#0B3D33_60%)]", accent: "text-[#E8B931]", pill: "bg-[#E8B931] text-[#0B3D33]" },
    other: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#126150_0%,#082B24_60%)]", accent: "text-[#E8B931]", pill: "bg-[#12B886] text-[#04241C]" },
  },
  valentines: {
    expiring: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#FB7185_0%,#E11D48_45%,#7A0A25_100%)]", accent: "text-[#FFE4E9]", pill: "bg-white text-[#9F1239]" },
    events: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#6B1035_0%,#3B0619_60%)]", accent: "text-[#FDA4AF]", pill: "bg-[#FDA4AF] text-[#3B0619]" },
    other: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#5B0F2E_0%,#2A0614_60%)]", accent: "text-[#FB7185]", pill: "bg-[#F43F5E] text-white" },
  },
  newyear: {
    expiring: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#C99A2E_0%,#7A5A0E_45%,#2E2205_100%)]", accent: "text-[#FFE9A8]", pill: "bg-[#0A0F2C] text-[#F5C04A]" },
    events: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#2A3366_0%,#0A0F2C_60%)]", accent: "text-[#F5C04A]", pill: "bg-[#F5C04A] text-[#0A0F2C]" },
    other: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#1F2650_0%,#05081A_60%)]", accent: "text-[#D7DCE6]", pill: "bg-[#D7DCE6] text-[#0A0F2C]" },
  },
  workers: {
    expiring: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#FF8A3D_0%,#FF6A00_45%,#7A2E00_100%)]", accent: "text-[#111827]", pill: "bg-[#111827] text-[#FACC15]" },
    events: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#374151_0%,#111827_60%)]", accent: "text-[#FACC15]", pill: "bg-[#FACC15] text-[#111827]" },
    other: { bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#2B3544_0%,#0F141C_60%)]", accent: "text-[#FACC15]", pill: "bg-[#FF6A00] text-[#0F141C]" },
  },
}

/**
 * Slide background and accent. Stories are always dark, light mode or not.
 * In a holiday the slides take that holiday's colours (SEASON_SLIDES).
 */
export function storySlide(story: { kind: string; categoryId?: string | null }, season: Season | null = null): SlideLook {
  const kind = story.kind === "expiring" ? "expiring" : story.categoryId?.endsWith("-events") ? "events" : "other"
  if (season) return SEASON_SLIDES[season][kind]
  if (kind === "expiring") {
    return {
      bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#FF8A3D_0%,#FF6A00_45%,#B8551E_100%)]",
      accent: "text-up-navy",
      pill: "bg-up-navy text-white",
    }
  }
  if (kind === "events") {
    return {
      bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#24306B_0%,#0B1233_60%)]",
      accent: "text-up-lime",
      pill: "bg-up-lime text-up-navy",
    }
  }
  return {
    bg: "bg-[radial-gradient(120%_80%_at_100%_0%,#24306B_0%,#0B1233_60%)]",
    accent: "text-up-orange",
    pill: "bg-up-orange text-white",
  }
}
