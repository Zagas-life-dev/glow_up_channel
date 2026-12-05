"use client"

import { useEffect, useRef, useState } from 'react'

/**
 * Google's own "Sign in with Google" button (Google Identity Services).
 * Hands back the ID token; the backend checks it and does the rest.
 *
 * Needs NEXT_PUBLIC_GOOGLE_CLIENT_ID (the OAuth web client id, the same value
 * as the backend's GOOGLE_CLIENT_ID). Without it the button is not shown.
 */

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'

type GoogleId = {
  initialize: (opts: Record<string, unknown>) => void
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void
  prompt: () => void
  cancel: () => void
}
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } }
  }
}

let scriptPromise: Promise<void> | null = null
export function loadGoogleScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'))
  if (window.google?.accounts?.id) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT_SRC
    s.async = true
    s.defer = true
    s.onload = () => resolve()
    s.onerror = () => {
      scriptPromise = null
      reject(new Error('Google sign-in could not load'))
    }
    document.head.appendChild(s)
  })
  return scriptPromise
}

export const googleSignInEnabled = Boolean(CLIENT_ID)
export const GOOGLE_CLIENT_ID = CLIENT_ID

export function GoogleSignInButton({
  text = 'continue_with',
  onCredential,
  disabled = false,
}: {
  /** Google's label preset. */
  text?: 'signin_with' | 'signup_with' | 'continue_with'
  onCredential: (credential: string) => void
  disabled?: boolean
}) {
  const holder = useRef<HTMLDivElement>(null)
  const callback = useRef(onCredential)
  callback.current = onCredential
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!CLIENT_ID) return
    let cancelled = false
    loadGoogleScript()
      .then(() => {
        const gid = window.google?.accounts?.id
        if (cancelled || !gid || !holder.current) return
        gid.initialize({
          client_id: CLIENT_ID,
          callback: (resp: { credential?: string }) => {
            if (resp?.credential) callback.current(resp.credential)
          },
          ux_mode: 'popup',
          context: text === 'signup_with' ? 'signup' : 'signin',
        })
        const width = Math.min(400, Math.max(200, holder.current.offsetWidth || 360))
        gid.renderButton(holder.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text,
          logo_alignment: 'center',
          width,
        })
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [text])

  if (!CLIENT_ID) return null
  if (failed) {
    return (
      <p className="text-center text-[13px] text-muted-foreground">
        Google sign-in could not load. Use the email code below.
      </p>
    )
  }
  return (
    <div
      aria-busy={disabled}
      className={disabled ? 'pointer-events-none opacity-60' : undefined}
    >
      {/* Google renders its own button here; the min height stops a layout jump. */}
      <div ref={holder} className="flex min-h-[44px] w-full justify-center" />
    </div>
  )
}
