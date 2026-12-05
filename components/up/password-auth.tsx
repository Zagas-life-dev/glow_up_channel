"use client"

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { RiCheckLine, RiCloseLine, RiEyeLine, RiEyeOffLine } from 'react-icons/ri'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthError } from '@/components/up/auth-shell'
import { useAuth } from '@/lib/auth-context'
import { takeReturnTo } from '@/lib/pending-intent'
import { getDatePickerPropsForSignup, calculateAge, MIN_SIGNUP_AGE } from '@/lib/date-utils'
import { cn } from '@/lib/utils'
import { authReason, trackAuth, visitorId } from '@/lib/traffic'

/** Same rules the backend's validateRegistration enforces, so the checklist ticks live. */
export const PASSWORD_RULES: { label: string; test: (v: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { label: 'One uppercase letter (A-Z)', test: (v) => /[A-Z]/.test(v) },
  { label: 'One lowercase letter (a-z)', test: (v) => /[a-z]/.test(v) },
  { label: 'One number (0-9)', test: (v) => /[0-9]/.test(v) },
]

const label = 'text-[13px] font-bold text-foreground'

function PasswordField({
  value,
  onChange,
  disabled,
  autoComplete,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  disabled: boolean
  autoComplete: string
  placeholder: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Input
        id="password"
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 pr-11"
        required
        disabled={disabled}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-muted-foreground hover:text-foreground"
        disabled={disabled}
      >
        {show ? <RiEyeOffLine className="h-4 w-4" aria-hidden /> : <RiEyeLine className="h-4 w-4" aria-hidden />}
      </button>
    </div>
  )
}

/**
 * The password way in, beside the emailed code. Sign in is email + password.
 * Sign up needs the fields the backend's register route requires (names and
 * date of birth); the account then confirms its email on /verify-email.
 */
export function PasswordAuth({ mode }: { mode: 'signin' | 'signup' }) {
  const router = useRouter()
  const { login, registerOpportunitySeeker } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const rulesPass = PASSWORD_RULES.every((rule) => rule.test(password))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (mode === 'signup') {
      if (firstName.trim().length < 2 || lastName.trim().length < 2) {
        setError('First and last name need at least 2 letters each.')
        return
      }
      if (!dateOfBirth || calculateAge(dateOfBirth) < MIN_SIGNUP_AGE) {
        setError(`You must be at least ${MIN_SIGNUP_AGE} years old to create an account.`)
        return
      }
      if (!rulesPass) return
    }
    setBusy(true)
    // Read before signing in: signing in replaces the visitor id.
    const vid = visitorId()
    try {
      if (mode === 'signup') {
        await registerOpportunitySeeker(email.trim(), password, firstName.trim(), lastName.trim(), dateOfBirth)
        trackAuth('account', { mode, method: 'password', newUser: true, vid })
        router.push('/verify-email')
      } else {
        await login(email.trim(), password)
        trackAuth('account', { mode, method: 'password', newUser: false, vid })
        router.push(takeReturnTo('/dashboard'))
      }
    } catch (err: any) {
      trackAuth('password_failed', { mode, method: 'password', reason: authReason(err) })
      setError(err?.message || (mode === 'signup' ? 'Could not create the account. Try again.' : 'Wrong email or password.'))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <AuthError>{error}</AuthError>}

      {mode === 'signup' && (
        <div className="grid grid-cols-2 gap-3.5">
          <div className="space-y-[7px]">
            <Label htmlFor="firstName" className={label}>First name</Label>
            <Input id="firstName" autoComplete="given-name" placeholder="First name" value={firstName}
              onChange={(e) => setFirstName(e.target.value)} className="h-12" required disabled={busy} />
          </div>
          <div className="space-y-[7px]">
            <Label htmlFor="lastName" className={label}>Last name</Label>
            <Input id="lastName" autoComplete="family-name" placeholder="Last name" value={lastName}
              onChange={(e) => setLastName(e.target.value)} className="h-12" required disabled={busy} />
          </div>
        </div>
      )}

      <div className="space-y-[7px]">
        <Label htmlFor="pw-email" className={label}>Email</Label>
        <Input id="pw-email" type="email" autoComplete="email" placeholder="you@example.com" value={email}
          onChange={(e) => setEmail(e.target.value)} className="h-12" required disabled={busy} />
      </div>

      {mode === 'signup' && (
        <div className="space-y-[7px]">
          <Label htmlFor="dateOfBirth" className={label}>Date of birth</Label>
          <Input id="dateOfBirth" type="date" {...getDatePickerPropsForSignup()} value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)} className="h-12" required disabled={busy} />
          <p className="text-xs text-muted-foreground">You must be at least {MIN_SIGNUP_AGE} years old to create an account.</p>
        </div>
      )}

      <div className="space-y-[7px]">
        <div className="flex items-center justify-between">
          <Label htmlFor="password" className={label}>Password</Label>
          {mode === 'signin' && (
            <Link href="/forgot-password" className="text-[13px] font-semibold text-up-orange-ink hover:underline">
              Forgot password?
            </Link>
          )}
        </div>
        <PasswordField
          value={password}
          onChange={setPassword}
          disabled={busy}
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          placeholder={mode === 'signup' ? 'Create a password' : 'Your password'}
        />
        {mode === 'signup' && (
          <ul className="grid gap-1.5 pt-1.5 text-[13px]" aria-label="Password rules">
            {PASSWORD_RULES.map((rule) => {
              const ok = rule.test(password)
              return (
                <li key={rule.label} className={cn('flex items-center gap-2', ok ? 'text-foreground' : 'text-muted-foreground')}>
                  {ok ? <RiCheckLine className="h-4 w-4 text-up-orange-ink" aria-hidden /> : <RiCloseLine className="h-4 w-4" aria-hidden />}
                  {rule.label}
                  <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Button
        type="submit"
        className="h-[52px] w-full text-base"
        disabled={busy || !email.trim() || !password || (mode === 'signup' && !rulesPass)}
      >
        {busy
          ? mode === 'signup' ? 'Creating your account…' : 'Signing in…'
          : mode === 'signup' ? 'Create account' : 'Sign in'}
      </Button>
    </form>
  )
}
