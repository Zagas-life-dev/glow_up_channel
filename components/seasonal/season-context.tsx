"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import {
  parseSeasonSetting,
  resolveSeason,
  seasonKey,
  type Season,
  type SeasonSetting,
} from "@/lib/seasons"

/**
 * Which seasonal theme is on, for the whole app. Settled after mount, never on
 * the server: the layout is prerendered, and the reader's own date (not the
 * build's) decides the season. Writes `data-season` on <html> so CSS can key
 * off it too.
 */

type SeasonState = {
  season: Season | null
  /** e.g. "christmas-2026" — per-season storage key, so choices reset next year. */
  key: string | null
  /**
   * Moving effects (snow, bats, eggs). Always on in season: there is no switch
   * to turn the theme off. Only the device's own reduced-motion setting stops
   * the movement (an accessibility setting, not a preference); the static
   * decorations stay either way.
   */
  effectsOn: boolean
}

const SeasonContext = createContext<SeasonState>({
  season: null,
  key: null,
  effectsOn: false,
})

const SESSION_OVERRIDE = "up-season-override"

function readOverride(): SeasonSetting | null {
  try {
    const params = new URLSearchParams(window.location.search)
    const fromUrl = parseSeasonSetting(params.get("season"))
    // `seasonPreview=1` (the admin Seasonal designs frames): apply for this
    // page only, never stored, so a preview cannot stick a season on the tab.
    if (fromUrl && params.get("seasonPreview") === "1") return fromUrl
    if (fromUrl === "auto") {
      sessionStorage.removeItem(SESSION_OVERRIDE)
    } else if (fromUrl) {
      sessionStorage.setItem(SESSION_OVERRIDE, fromUrl)
      return fromUrl
    }
    const fromSession = parseSeasonSetting(sessionStorage.getItem(SESSION_OVERRIDE))
    if (fromSession) return fromSession
  } catch {
    /* storage blocked: fall through to env + calendar */
  }
  return parseSeasonSetting(process.env.NEXT_PUBLIC_SEASON_OVERRIDE)
}

export function SeasonProvider({ children }: { children: ReactNode }) {
  const [season, setSeason] = useState<Season | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    // Settled again at each midnight and whenever the app is brought back, so an
    // installed app left open does not keep a theme that has ended.
    let midnight: ReturnType<typeof setTimeout> | undefined
    const settle = () => {
      const now = new Date()
      const s = resolveSeason(now, readOverride())
      setSeason(s)
      setKey(s ? seasonKey(s, now) : null)
      clearTimeout(midnight)
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      midnight = setTimeout(settle, next.getTime() - now.getTime() + 500)
    }
    const onVisible = () => document.visibilityState === "visible" && settle()
    settle()
    document.addEventListener("visibilitychange", onVisible)

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    setReducedMotion(mq.matches)
    const onChange = () => setReducedMotion(mq.matches)
    mq.addEventListener("change", onChange)
    return () => {
      clearTimeout(midnight)
      document.removeEventListener("visibilitychange", onVisible)
      mq.removeEventListener("change", onChange)
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (season) root.dataset.season = season
    else delete root.dataset.season
  }, [season])

  const value = useMemo<SeasonState>(
    () => ({
      season,
      key,
      effectsOn: !!season && !reducedMotion,
    }),
    [season, key, reducedMotion],
  )

  return <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>
}

export function useSeason() {
  return useContext(SeasonContext)
}
