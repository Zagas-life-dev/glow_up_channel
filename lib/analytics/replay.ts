/**
 * Session replays and heatmaps on key pages (tracking list #44).
 *
 * PostHog records sessions and click heatmaps; Microsoft Clarity is an optional
 * free extra for heatmaps. Both are off unless their key is set, and neither loads
 * before the visitor agrees to non-essential tracking (lib/consent.ts).
 *
 * What is never recorded: anything typed (all inputs masked), text inside
 * [data-private] (names, emails), anything inside [data-no-replay], and every page
 * that is not a key page (account, dashboard, admin, settings...).
 */

export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || ""
export const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com"
export const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || ""
/** Share of sessions recorded, 0-1. Heatmaps use every consenting session on a key page. */
export const REPLAY_SAMPLE = Math.min(1, Math.max(0, Number(process.env.NEXT_PUBLIC_REPLAY_SAMPLE ?? "0.25") || 0))

/** The pages worth watching: where people find, open, apply, sign up and pay. */
const KEY_PAGES: { label: string; re: RegExp }[] = [
  { label: "Home feed", re: /^\/$/ },
  { label: "Listings", re: /^\/(opportunities|jobs|events|resources)$/ },
  { label: "Listing detail", re: /^\/(opportunities|jobs|events|resources)\/[^/]+$/ },
  { label: "Search", re: /^\/search$/ },
  { label: "Playlist", re: /^\/playlists\/[^/]+$/ },
  { label: "Sign-up and sign-in", re: /^\/(signup|login)$/ },
  { label: "Work with us", re: /^\/work-with-us$/ },
]

export const keyPageLabels = () => KEY_PAGES.map((p) => p.label)

export function keyPage(pathname: string): string | null {
  const path = (pathname || "/").replace(/\/+$/, "") || "/"
  return KEY_PAGES.find((p) => p.re.test(path))?.label ?? null
}

/** Whether this browser session is one of the sampled ones; decided once per session. */
export function inReplaySample(rand = Math.random): boolean {
  try {
    let v = sessionStorage.getItem("up_replay")
    if (v == null) {
      v = rand() < REPLAY_SAMPLE ? "1" : "0"
      sessionStorage.setItem("up_replay", v)
    }
    return v === "1"
  } catch {
    return false
  }
}

export const PRIVATE_SELECTOR = "[data-private]"
export const BLOCK_SELECTOR = "[data-no-replay]"
