"use client"

/**
 * Google One Tap for signed-out visitors who have been here before (tracking
 * list #16). Every sign-in links this browser's visitor id to the account
 * (lib/api-client afterSignIn), so the more people sign in, the fewer of them
 * are split across several anonymous visitors.
 *
 * Shown at most once a browser session, never to first-time visitors, never on
 * the sign-in pages (they have the full button), and never inside in-app
 * browsers, where Google blocks it (components/open-in-browser-bar handles
 * those). Needs NEXT_PUBLIC_GOOGLE_CLIENT_ID; without it, nothing happens.
 */

import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef } from "react"

import { GOOGLE_CLIENT_ID, loadGoogleScript } from "@/components/up/google-sign-in-button"
import { useAuth } from "@/lib/auth-context"
import { inAppBrowserOf } from "@/lib/in-app-browser"
import { useVisitorState } from "@/lib/visitor-state"
import { authReason, trackAuth, visitorId } from "@/lib/traffic"

const SHOWN_KEY = "up_one_tap_shown"
const AUTH_PAGES = /^\/(login|signup|register|verify-email|onboarding|forgot-password|reset-password|auth)(\/|$)/

export function GoogleOneTap() {
  const state = useVisitorState()
  const pathname = usePathname() || "/"
  const router = useRouter()
  const { signInWithGoogle } = useAuth()
  const signIn = useRef(signInWithGoogle)
  useEffect(() => {
    signIn.current = signInWithGoogle
  }, [signInWithGoogle])

  const eligible =
    Boolean(GOOGLE_CLIENT_ID) && (state === "known" || state === "returning") && !AUTH_PAGES.test(pathname)

  useEffect(() => {
    if (!eligible) return
    if (inAppBrowserOf(navigator.userAgent)) return
    try {
      if (sessionStorage.getItem(SHOWN_KEY) === "1") return
    } catch {
      return
    }
    let cancelled = false
    // Let the page settle first; a prompt on top of a loading page gets ignored.
    const t = setTimeout(() => {
      loadGoogleScript()
        .then(() => {
          const gid = window.google?.accounts?.id
          if (cancelled || !gid) return
          try {
            sessionStorage.setItem(SHOWN_KEY, "1")
          } catch {
            // ignore
          }
          gid.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: async (resp: { credential?: string }) => {
              if (!resp?.credential) return
              const vid = visitorId()
              try {
                const { isNewUser } = await signIn.current(resp.credential)
                trackAuth("account", { mode: "one_tap", method: "one_tap", newUser: isNewUser, vid })
                if (isNewUser) router.push("/onboarding")
                else router.refresh()
              } catch (err) {
                // The sign-in pages show errors; here a failure just leaves them signed out.
                trackAuth("google_failed", { mode: "one_tap", method: "one_tap", reason: authReason(err) })
              }
            },
            auto_select: false,
            cancel_on_tap_outside: true,
            context: state === "known" ? "signin" : "use",
            itp_support: true,
            use_fedcm_for_prompt: true,
          })
          gid.prompt()
          trackAuth("one_tap_offered", { mode: "one_tap", method: "one_tap" })
        })
        .catch(() => undefined)
    }, 2500)
    return () => {
      cancelled = true
      clearTimeout(t)
      window.google?.accounts?.id?.cancel?.()
    }
  }, [eligible, state, router])

  return null
}
