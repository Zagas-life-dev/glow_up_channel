/**
 * Share links with attribution.
 *
 * Every share gets its own opaque code, one per channel: `/jobs/123?s=Ab3dE9xQ2k`.
 * The backend records who shared, which item, which channel and when
 * (`POST /api/share-links`). When someone opens the link, `middleware.ts` logs the
 * open, keeps the first code in the `up_ref` cookie for signup attribution, and
 * redirects to the clean URL with `?src=share` (which the older view-source
 * counting still reads).
 *
 * The code is minted here, synchronously, so the OS share sheet opens without a
 * network wait. iOS refuses `navigator.share` once an `await` has consumed the
 * tap. The registration goes out in the background with `keepalive`, so it
 * survives the page being left for WhatsApp. A code that failed to register
 * still works as a link; its opens are kept and have no sharer.
 */

import { getOrCreateAnonId } from "@/lib/anon-id"
import { toast } from "sonner"
import { noteTapResponse } from "@/lib/tap-response"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export const SHARE_PARAM = "s"

export type ShareChannel = "whatsapp" | "x" | "ig_story" | "telegram" | "copy" | "native"

export type ShareContentType = "opportunity" | "event" | "job" | "resource" | "playlist" | "page"

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
const CODE_LENGTH = 10

/** 10 base62 characters, about 59 bits: unguessable, short enough for a chat. */
export function mintShareCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH)
  crypto.getRandomValues(bytes)
  let out = ""
  // 248 is the largest multiple of 62 under 256; rejecting above it keeps every
  // character equally likely.
  for (let i = 0; out.length < CODE_LENGTH; i++) {
    if (i >= bytes.length) {
      crypto.getRandomValues(bytes)
      i = 0
    }
    if (bytes[i] < 248) out += ALPHABET[bytes[i] % 62]
  }
  return out
}

export const isShareCode = (code: string | null | undefined): code is string =>
  typeof code === "string" && /^[A-Za-z0-9]{6,16}$/.test(code)

function registerShare(body: { code: string; contentType: ShareContentType; contentId: string; channel: ShareChannel }) {
  if (!API_BASE_URL) return
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" }
    const token = localStorage.getItem("accessToken")
    if (token) headers.Authorization = `Bearer ${token}`
    const anonId = getOrCreateAnonId()
    if (anonId) headers["X-Anon-Id"] = anonId
    void fetch(`${API_BASE_URL}/api/share-links`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Storage or fetch unavailable: the link still works, just without a sharer.
  }
}

/**
 * A fresh attributed link for one share on one channel.
 * `path` is the page being shared, e.g. `/jobs/123`. Any query it carries is kept,
 * except an old share code or `src`.
 */
export function createShareLink(opts: {
  path: string
  contentType: ShareContentType
  contentId: string
  channel: ShareChannel
}): string {
  const url = new URL(opts.path, window.location.origin)
  url.searchParams.delete(SHARE_PARAM)
  url.searchParams.delete("src")
  const code = mintShareCode()
  url.searchParams.set(SHARE_PARAM, code)
  registerShare({ code, contentType: opts.contentType, contentId: opts.contentId, channel: opts.channel })
  return url.toString()
}

/** Message links for the chat apps. Each call mints its own code. */
export function channelHref(
  channel: "whatsapp" | "x" | "telegram",
  opts: { path: string; contentType: ShareContentType; contentId: string; text?: string },
): string {
  const link = createShareLink({ ...opts, channel })
  const text = opts.text?.trim() || ""
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(text ? `${text}\n${link}` : link)}`
    case "x":
      return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`
    case "telegram":
      return `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`
  }
}

/**
 * Put text on the clipboard. The async Clipboard API first; then the old
 * select-and-copy, which in-app browsers (Instagram, Facebook, TikTok on
 * Android) still allow when they refuse the new one.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to the old way
  }
  try {
    const area = document.createElement("textarea")
    area.value = text
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.top = "0"
    area.style.opacity = "0"
    document.body.appendChild(area)
    area.select()
    area.setSelectionRange(0, text.length)
    const ok = document.execCommand("copy")
    area.remove()
    return ok
  } catch {
    return false
  }
}

/**
 * Nothing could copy the link: show it, with a Copy button. Tapping that button
 * is a fresh tap, which browsers accept for the clipboard even after refusing
 * the first try, and the link can be long-pressed and copied by hand either way.
 */
function offerLink(url: string) {
  toast("Copy this link to share it", {
    description: url,
    duration: 15000,
    action: {
      label: "Copy",
      onClick: () => {
        void copyText(url).then((ok) => (ok ? toast.success("Link copied") : undefined))
      },
    },
  })
}

/**
 * The share button: the OS share sheet where there is one, otherwise copy the link.
 * Resolves to the channel used, or null if the person cancelled or copying failed.
 *
 * Every link handed out carries its own share code (createShareLink), so each
 * share stays traceable to its sharer and channel whichever way it leaves.
 *
 * Share was reported dead on /playlists/:id and /opportunities/:id: a share
 * sheet that would not open, or a clipboard the browser refused (in-app
 * browsers mostly), left the tap doing nothing. Now: anything but the person
 * cancelling falls back to copying, copying tries the old way too, and if that
 * fails as well the link is shown with a Copy button.
 */
export async function shareOrCopy(opts: {
  path: string
  contentType: ShareContentType
  contentId: string
  title?: string
  text?: string
}): Promise<"native" | "copy" | null> {
  if (typeof navigator !== "undefined" && navigator.share) {
    const url = createShareLink({ ...opts, channel: "native" })
    // The sheet opens over the page without a DOM change or a blur on Android,
    // which the dead-click watcher would otherwise count as "did nothing".
    noteTapResponse()
    try {
      await navigator.share({ title: opts.title, text: opts.text || undefined, url })
      return "native"
    } catch (err) {
      if ((err as { name?: string } | null)?.name === "AbortError") return null
      // Could not open the sheet at all: copy instead, so the tap still does something.
    }
  }
  const url = createShareLink({ ...opts, channel: "copy" })
  if (await copyText(url)) return "copy"
  offerLink(url)
  return null
}
