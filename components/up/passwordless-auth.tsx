"use client"

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { RiArrowLeftLine, RiLoader4Line, RiMailLine } from 'react-icons/ri'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { AuthError } from '@/components/up/auth-shell'
import { PasswordAuth } from '@/components/up/password-auth'
import ApiClient from '@/lib/api-client'
import { useAuth } from '@/lib/auth-context'
import { takeReturnTo } from '@/lib/pending-intent'
import { authReason, trackAuth, visitorId } from '@/lib/traffic'

/**
 * Two ways in: a one-time code sent to the email, or a password.
 * The code signs in an existing account or makes a new one, and the account is
 * verified because owning the email was just proven. The password way is
 * PasswordAuth. Google sign-in is off for now (backend route still exists).
 * `mode` only changes the wording.
 */
export function PasswordlessAuth({ mode }: { mode: 'signin' | 'signup' }) {
  const router = useRouter()
  const { signInWithCode } = useAuth()
  const [method, setMethod] = useState<'code' | 'password'>('code')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [resendIn, setResendIn] = useState(0)

  // Sign-up funnel (#37, #38): the form was shown. Google is off for now, so never offered.
  useEffect(() => {
    trackAuth('start', { mode, google: false })
  }, [mode])

  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  const goOn = (isNewUser: boolean) => {
    // New accounts answer the onboarding questions first; the saved
    // ?callbackUrl= is kept for after that.
    router.push(isNewUser ? '/onboarding' : takeReturnTo('/dashboard'))
  }

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!email.trim()) return
    setBusy(true)
    setError('')
    if (step === 'email') trackAuth('email', { mode })
    try {
      await ApiClient.requestSignInCode(email.trim())
      trackAuth('code_sent', { mode })
      setStep('code')
      setCode('')
      setResendIn(60)
    } catch (err: any) {
      // A code for this email went out under a minute ago and is still good:
      // show the code box instead of a dead-end error.
      if (err?.status === 429 && typeof err?.retryAfter === 'number' && err.retryAfter > 0) {
        trackAuth('code_failed', { mode, reason: 'cooldown' })
        setStep('code')
        setCode('')
        setResendIn(err.retryAfter)
        return
      }
      trackAuth('code_failed', { mode, reason: authReason(err) })
      setError(err?.message || 'Could not send the code. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const checkCode = async (value: string) => {
    if (value.length !== 6 || busy) return
    setBusy(true)
    setError('')
    trackAuth('code_entered', { mode })
    const vid = visitorId()
    try {
      const { isNewUser } = await signInWithCode(email.trim(), value)
      trackAuth('account', { mode, method: 'code', newUser: isNewUser, vid })
      goOn(isNewUser)
    } catch (err: any) {
      trackAuth('code_wrong', { mode, reason: authReason(err) })
      setError(err?.message || 'That code did not work. Try again.')
      setCode('')
      setBusy(false)
    }
  }

  if (step === 'code') {
    return (
      <div className="space-y-5">
        {error && <AuthError>{error}</AuthError>}
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          We sent a 6-digit code to <b className="text-foreground">{email.trim()}</b>. It works once and expires in 10 minutes.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            checkCode(code)
          }}
          className="space-y-5"
        >
          <InputOTP
            maxLength={6}
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(v) => {
              const digits = v.replace(/\D/g, '').slice(0, 6)
              setCode(digits)
              if (digits.length === 6) checkCode(digits)
            }}
            disabled={busy}
            autoFocus
            aria-label="Sign-in code"
          >
            <InputOTPGroup className="w-full justify-between gap-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <InputOTPSlot
                  key={i}
                  index={i}
                  className="h-[60px] w-full max-w-[52px] rounded-up-md border-[1.5px] bg-card font-display text-[22px] font-bold first:rounded-up-md first:border-l-[1.5px] last:rounded-up-md"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <Button type="submit" className="h-[52px] w-full text-base" disabled={busy || code.length !== 6}>
            {busy ? (
              <>
                <RiLoader4Line className="h-4 w-4 animate-spin" aria-hidden />
                Checking…
              </>
            ) : mode === 'signup' ? 'Create account' : 'Sign in'}
          </Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <button
            type="button"
            onClick={() => {
              setStep('email')
              setError('')
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-foreground hover:underline"
          >
            <RiArrowLeftLine className="h-3.5 w-3.5" aria-hidden />
            Use another email
          </button>
          <button
            type="button"
            onClick={() => sendCode()}
            disabled={busy || resendIn > 0}
            className="font-bold text-up-orange-ink hover:underline disabled:opacity-60 disabled:no-underline"
          >
            {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
          </button>
        </div>
        <p className="text-[13px] text-muted-foreground">Can&apos;t find it? Look in Promotions or Spam.</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {error && <AuthError>{error}</AuthError>}

      <div role="tablist" aria-label="How to sign in" className="grid grid-cols-2 gap-1 rounded-up-md bg-muted p-1">
        {([['code', 'One-time code'], ['password', 'Password']] as const).map(([key, text]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={method === key}
            onClick={() => {
              // People tap the already-open code tab expecting it to send the
              // code: take them to the email box instead of doing nothing.
              if (key === 'code' && method === 'code') {
                document.getElementById('email')?.focus()
                return
              }
              setMethod(key)
              setError('')
            }}
            className={
              'h-10 rounded-up-md text-sm font-bold transition-colors ' +
              (method === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')
            }
          >
            {text}
          </button>
        ))}
      </div>

      {method === 'password' ? (
        <PasswordAuth mode={mode} />
      ) : (
      <form onSubmit={sendCode} className="space-y-4">
        <div className="space-y-[7px]">
          <Label htmlFor="email" className="text-[13px] font-bold text-foreground">
            Email
          </Label>
          <div className="relative">
            <RiMailLine className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 pl-11"
              required
              disabled={busy}
            />
          </div>
        </div>
        <Button type="submit" className="h-[52px] w-full text-base" disabled={busy || !email.trim()}>
          {busy ? 'Sending your code…' : 'Email me a code'}
        </Button>
        <p className="text-center text-[13px] text-muted-foreground">
          No password needed. {mode === 'signup' ? 'Already on UP? The same code signs you in.' : 'New here? The same code creates your account.'}
        </p>
      </form>
      )}
    </div>
  )
}
