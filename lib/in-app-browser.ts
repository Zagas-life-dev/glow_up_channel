/**
 * In-app browsers (tracking list #16).
 *
 * Instagram, Facebook, TikTok, Snapchat, LinkedIn, Line and WeChat open links in
 * their own browser with its own cookie jar. One person who taps UP links in two
 * apps and then visits in Chrome looks like three visitors, and is signed out in
 * all but one. Google sign-in is also blocked inside these browsers.
 *
 * So these visitors get a nudge to open the page in their real browser, and the
 * link they open carries their visitor id (`v`) and the share code they came in
 * on (`s`): middleware.ts adopts both, so it stays one visitor and the share is
 * still credited.
 *
 * WhatsApp, Telegram and X are left out: they open links in the phone's own
 * browser (or a view of it that shares its cookies).
 */

export type InAppBrowser = "instagram" | "facebook" | "tiktok" | "snapchat" | "linkedin" | "line" | "wechat"

export function inAppBrowserOf(ua: string | null | undefined): InAppBrowser | null {
  const s = ua || ""
  if (/Instagram/i.test(s)) return "instagram"
  if (/FBAN|FBAV|FB_IAB|FBIOS/.test(s)) return "facebook"
  if (/musical_ly|TikTok|BytedanceWebview|trill/i.test(s)) return "tiktok"
  if (/Snapchat/i.test(s)) return "snapchat"
  if (/LinkedInApp/i.test(s)) return "linkedin"
  if (/\bLine\//.test(s)) return "line"
  if (/MicroMessenger/i.test(s)) return "wechat"
  return null
}

export const IN_APP_NAMES: Record<InAppBrowser, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  snapchat: "Snapchat",
  linkedin: "LinkedIn",
  line: "Line",
  wechat: "WeChat",
}

export const isAndroid = (ua: string | null | undefined) => /android/i.test(ua || "")

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isVisitorId = (v: string | null | undefined): v is string => Boolean(v && UUID_RE.test(v))

/** The page's address with the visitor id and share code added, for the real browser. */
export function carryUrl(href: string, opts: { visitorId?: string | null; shareCode?: string | null }): string {
  const url = new URL(href)
  url.searchParams.delete("src")
  if (isVisitorId(opts.visitorId)) url.searchParams.set("v", opts.visitorId)
  if (opts.shareCode && /^[A-Za-z0-9]{6,16}$/.test(opts.shareCode)) url.searchParams.set("s", opts.shareCode)
  return url.toString()
}

/**
 * Android: an intent link opens Chrome from inside the app's browser, and the
 * fallback opens the plain link if Chrome is missing. iOS has no equivalent, so
 * the bar there explains the app's menu and offers to copy the link instead.
 */
export function androidIntentUrl(href: string): string {
  const url = new URL(href)
  const rest = `${url.host}${url.pathname}${url.search}`
  return `intent://${rest}#Intent;scheme=${url.protocol.replace(":", "")};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`
}
