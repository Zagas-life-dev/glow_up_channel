"use client"

/**
 * Admin → Seasonal designs.
 *
 * Every holiday theme on one page, as live phone-sized previews of the real
 * app: each frame loads a page with `?season=<name>&seasonPreview=1`, which
 * applies the theme to that frame only (never stored, so it cannot stick a
 * season on the admin's own tab). Two views: one season across several pages,
 * or one page across every season.
 */

import { useEffect, useMemo, useState } from "react"
import { AdminShell } from "@/components/admin/admin-shell"
import { AdminCard } from "@/components/admin/ui"
import { searchGiftListings } from "@/lib/gifts/api"
import { easterSunday, eidAlFitr, seasonForDate, SEASONS, type Season } from "@/lib/seasons"
import { cn } from "@/lib/utils"
import { HolidayFlyby } from "@/components/seasonal/holiday-flyby"
import { UpMascot } from "@/components/seasonal/up-mascot"

type SeasonInfo = {
  name: string
  swatch: string[]
  window: (year: number) => string
  looks: string[]
}

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

const INFO: Record<Season, SeasonInfo> = {
  christmas: {
    name: "Christmas",
    swatch: ["#E2312D", "#FFC93C", "#0F3B2A"],
    window: (y) => `1 – 31 Dec ${y}`,
    looks: [
      "Red + gold accents, pine-green listing headers",
      "Snow falling, Santa hat on the logo and active tab",
      "Multicolour lights, holly + bauble corner on mobile",
      "Candy-cane stripe + holly on every card",
      "Playlist covers tied like presents, festive story rings",
      "Advent calendar (13–24 Dec) with the Santa-hat mascot; the mascot rides Santa's sleigh across popups",
    ],
  },
  newyear: {
    name: "New Year",
    swatch: ["#F5C04A", "#D7DCE6", "#0A0F2C"],
    window: (y) => `1 – 31 Jan ${y}`,
    looks: [
      "Gold + silver accents, midnight-navy headers",
      "Fireworks bursting with gold glitter, party hat on the logo",
      "Gold and silver lights, disco ball + streamers corner on mobile",
      "Gold/silver stripe + firework burst on cards",
      "Mascot in a party hat rides a firework rocket across popups",
    ],
  },
  halloween: {
    name: "Halloween",
    swatch: ["#FF6A00", "#9B5CFF", "#1C1033"],
    window: (y) => `1 – 31 Oct ${y}`,
    looks: [
      "Orange + purple, dark purple headers",
      "Bats flying across, witch hat on the logo",
      "Pumpkin lights, cobweb + spider corner on mobile",
      "Orange/black stripe + cobweb on cards",
    ],
  },
  eid: {
    name: "Eid al-Fitr",
    swatch: ["#12B886", "#E8B931", "#0B3D33"],
    window: (y) => {
      const e = eidAlFitr(y)
      return e ? `${fmt(addDays(e, -1))} – ${fmt(addDays(e, 6))} ${y} (Islamic calendar)` : "Islamic calendar not available"
    },
    looks: [
      "Emerald + gold, deep-green headers",
      "Gold stars drifting, crescent and star on the logo",
      "Lantern strings, swinging lantern corner on mobile",
      "Gold geometric stripe + crescent on cards",
    ],
  },
  valentines: {
    name: "Valentine's Day",
    swatch: ["#E11D48", "#FDA4AF", "#4C0A26"],
    window: (y) => `12 – 16 Feb ${y}`,
    looks: [
      "Rose red + pink, deep wine headers",
      "Hearts floating up, a beating heart on the logo",
      "Heart strings, hanging hearts corner on mobile",
      "Pink stripe + hearts on cards",
    ],
  },
  workers: {
    name: "Workers' Day",
    swatch: ["#FF6A00", "#FACC15", "#1F2937"],
    window: (y) => `29 Apr – 3 May ${y}`,
    looks: [
      "Orange + safety yellow, slate headers",
      "Confetti, a hard hat on the logo",
      "Bunting strings and bunting corner on mobile",
      "Hazard-tape stripe + hard hat on cards",
    ],
  },
  easter: {
    name: "Easter",
    swatch: ["#EC4899", "#8EE3C8", "#3B2C74"],
    window: (y) => {
      const e = easterSunday(y)
      return `${fmt(addDays(e, -14))} – ${fmt(addDays(e, 7))} ${y}`
    },
    looks: [
      "Pink + mint, lavender headers",
      "Painted eggs falling, bunny ears on the logo",
      "Egg row on the nav, peeking bunny corner on mobile",
      "Pastel stripe + eggs on cards",
    ],
  },
}

type PageKey = "feed" | "listing" | "playlists" | "landing" | "advent"
const PAGES: { key: PageKey; label: string }[] = [
  { key: "feed", label: "Jobs feed" },
  { key: "listing", label: "A listing" },
  { key: "playlists", label: "Playlists" },
  { key: "landing", label: "Landing page" },
  { key: "advent", label: "Advent calendar" },
]

function urlFor(page: PageKey, season: Season, listingPath: string | null): string | null {
  const q = `season=${season}&seasonPreview=1`
  switch (page) {
    case "feed":
      return `/jobs?${q}`
    case "listing":
      return listingPath ? `${listingPath}?${q}` : null
    case "playlists":
      return `/playlists?tab=public&${q}`
    case "landing":
      return `/?${q}`
    case "advent":
      return `/jobs?${q}&advent=1`
  }
}

/** A phone-sized live frame of the app, scaled down. */
function PhoneFrame({ src, label, scale = 0.62 }: { src: string | null; label: string; scale?: number }) {
  const w = 375
  const h = 812
  return (
    <figure className="shrink-0">
      <div
        className="overflow-hidden rounded-[30px] border-[6px] border-[#0B1233] bg-white shadow-[0_18px_40px_rgba(11,18,51,0.22)]"
        style={{ width: w * scale + 12, height: h * scale + 12 }}
      >
        {src ? (
          <iframe
            src={src}
            title={label}
            loading="lazy"
            className="origin-top-left border-0"
            style={{ width: w, height: h, transform: `scale(${scale})` }}
          />
        ) : (
          <div className="grid h-full place-items-center p-6 text-center text-xs text-muted-foreground">No live listing found to preview</div>
        )}
      </div>
      <figcaption className="mt-2 text-center text-xs font-semibold text-muted-foreground">{label}</figcaption>
    </figure>
  )
}

export default function SeasonalDesignsPage() {
  const now = useMemo(() => new Date(), [])
  const live = seasonForDate(now)
  const [mode, setMode] = useState<"season" | "compare">("season")
  const [season, setSeason] = useState<Season>(live ?? "christmas")
  const [comparePage, setComparePage] = useState<PageKey>("listing")
  const [listingPath, setListingPath] = useState<string | null>(null)

  // Any live job to show the listing page with.
  useEffect(() => {
    searchGiftListings("", "job").then((rows) => {
      const first = rows[0]
      if (first) setListingPath(`/jobs/${first.id}`)
    })
  }, [])

  const info = INFO[season]
  const year = now.getFullYear()

  return (
    <AdminShell
      title="Seasonal designs"
      description="Every holiday theme, live. The platform switches to each one on its own when its dates arrive. Nobody can turn it off."
      width="wide"
    >
      <div className="mb-5 inline-flex rounded-full bg-up-fill p-1">
        {(["season", "compare"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
              mode === m ? "bg-up-solid text-up-on-solid" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {m === "season" ? "One season, every page" : "One page, every season"}
          </button>
        ))}
      </div>

      {mode === "season" ? (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            {SEASONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeason(s)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors",
                  season === s ? "border-foreground bg-card text-foreground shadow-sm" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="flex -space-x-1">
                  {INFO[s].swatch.map((c) => (
                    <span key={c} className="h-3.5 w-3.5 rounded-full ring-2 ring-card" style={{ background: c }} />
                  ))}
                </span>
                {INFO[s].name}
                {live === s && <span className="rounded-full bg-[#16A34A] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Live now</span>}
              </button>
            ))}
          </div>

          <AdminCard className="mb-6 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold">{info.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  On automatically: <span className="font-semibold text-foreground">{info.window(season === "christmas" && now.getMonth() === 0 ? year - 1 : year)}</span>
                </p>
              </div>
              <div className="flex gap-1.5">
                {info.swatch.map((c) => (
                  <span key={c} className="h-9 w-9 rounded-xl ring-1 ring-black/10" style={{ background: c }} title={c} />
                ))}
              </div>
            </div>
            <ul className="mt-4 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              {info.looks.map((l) => (
                <li key={l} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: info.swatch[0] }} />
                  {l}
                </li>
              ))}
            </ul>
          </AdminCard>

          {/* The mascot's outfit, and the fly-by that crosses popups */}
          <AdminCard className="mb-6 grid gap-5 p-5 sm:grid-cols-[180px_1fr]">
            <div className="grid place-items-center rounded-up-lg bg-up-fill py-4">
              <UpMascot season={season} className="h-40" />
              <p className="mt-2 text-xs font-semibold text-muted-foreground">Mascot outfit</p>
            </div>
            <div>
              <div className="relative h-40 overflow-hidden rounded-up-lg" style={{ background: `linear-gradient(180deg, ${info.swatch[2]}, #0B1233)` }}>
                <HolidayFlyby key={season} season={season} className="top-6" />
              </div>
              <p className="mt-2 text-xs font-semibold text-muted-foreground">
                Fly-by: crosses the gift popup{season === "christmas" ? " and the advent calendar" : ""}: glides in, stops at the centre, launches off; every 14 seconds (once on reduce-motion devices)
              </p>
            </div>
          </AdminCard>

          <div className="-mx-2 flex gap-6 overflow-x-auto px-2 pb-4">
            {PAGES.filter((p) => p.key !== "advent" || season === "christmas").map((p) => (
              <PhoneFrame key={`${season}-${p.key}`} src={urlFor(p.key, season, listingPath)} label={p.label} />
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            {PAGES.filter((p) => p.key !== "advent").map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setComparePage(p.key)}
                className={cn(
                  "rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors",
                  comparePage === p.key ? "border-foreground bg-card text-foreground shadow-sm" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mb-6 grid grid-cols-3 gap-3 sm:grid-cols-6">
            {SEASONS.map((s) => (
              <div key={s} className="grid place-items-center rounded-up-lg bg-up-fill py-3">
                <UpMascot season={s} className="h-24" />
                <p className="mt-1 text-[11px] font-semibold text-muted-foreground">{INFO[s].name}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] justify-items-center gap-6">
            {SEASONS.map((s) => (
              <PhoneFrame key={`${s}-${comparePage}`} src={urlFor(comparePage, s, listingPath)} label={`${INFO[s].name}${live === s ? " (live now)" : ""}`} scale={0.55} />
            ))}
          </div>
        </>
      )}

      <p className="mt-6 text-xs text-muted-foreground">
        These frames are the real app with the theme forced on for the frame only. Tap inside a frame to move around it. The
        snow, bats and other movement stop if your device is set to reduce motion.
      </p>
    </AdminShell>
  )
}
