'use client'

/**
 * Phone number, stored E.164-style.
 *
 * The dial code defaults to whatever country was chosen on the previous step — for almost
 * everyone that is already right, so the field starts one tap from done. It stays changeable
 * because plenty of people carry a number from a country they no longer live in.
 *
 * The picker offers only countries we cover, matching the country step. A leading zero is
 * stripped on submit: locally people write 0801…, but E.164 has no trunk prefix.
 *
 * There is no SMS provider, so the number is never verified by code. Instead Continue opens a
 * confirm sheet — "Is +234 801 234 5678 correct?" with Edit and Yes — so a typo is caught by the
 * person who made it, before anything is sent to it. A number already confirmed (Back, then
 * Continue again) skips the sheet.
 */

import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'

import { RiPhoneFill } from 'react-icons/ri'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DIAL_OPTIONS,
  buildPhoneNumber,
  dialOptionFor,
  flagEmoji,
  formatPhoneForDisplay,
  isValidNationalNumber,
  normalizeNationalNumber,
} from '@/lib/geo/dial-codes'
import { StepField, StepHeader, StepPayoff, stepInputClass } from './step-shell'

interface PhoneStepProps {
  onSubmit: (data: { phoneNumber: string; phoneCountryCode: string; phoneConfirmed: string }) => void
  initialData?: any
  onValidityChange?: (valid: boolean) => void
}

/** Split a stored E.164 number back into a dial code and the national part. */
function splitStoredNumber(stored: string | undefined): { code: string; national: string } | null {
  if (!stored) return null
  const trimmed = stored.trim()
  // Longest dial code first, so +234 is not matched as +23.
  const match = [...DIAL_OPTIONS]
    .sort((a, b) => b.dial.length - a.dial.length)
    .find((option) => trimmed.startsWith(option.dial))
  if (!match) return null
  return { code: match.code, national: trimmed.slice(match.dial.length) }
}

const PhoneStep = forwardRef<any, PhoneStepProps>(({ onSubmit, initialData, onValidityChange }, ref) => {
  const stored = useMemo(() => splitStoredNumber(initialData?.phoneNumber), [initialData?.phoneNumber])

  const [dialCountry, setDialCountry] = useState<string>(
    stored?.code || initialData?.phoneCountryCode || initialData?.countryCode || '',
  )
  const [national, setNational] = useState<string>(stored?.national || '')
  const [touched, setTouched] = useState(false)
  const [confirming, setConfirming] = useState(false)

  // Follow the country step until the user overrides the dial code themselves.
  const [dialTouched, setDialTouched] = useState(Boolean(stored?.code))
  useEffect(() => {
    if (dialTouched) return
    if (initialData?.countryCode && dialOptionFor(initialData.countryCode)) {
      setDialCountry(initialData.countryCode)
    }
  }, [initialData?.countryCode, dialTouched])

  const option = dialOptionFor(dialCountry)
  const isValid = Boolean(option) && isValidNationalNumber(national)

  useEffect(() => {
    onValidityChange?.(isValid)
  }, [isValid, onValidityChange])

  const finish = () => {
    if (!option) return
    const phoneNumber = buildPhoneNumber(option.dial, national)
    setConfirming(false)
    onSubmit({ phoneNumber, phoneCountryCode: option.code, phoneConfirmed: phoneNumber })
  }

  useImperativeHandle(ref, () => ({
    submit: () => {
      setTouched(true)
      if (!isValid || !option) return
      if (initialData?.phoneConfirmed === buildPhoneNumber(option.dial, national)) {
        finish()
        return
      }
      setConfirming(true)
    },
  }))

  const pretty = option && isValid ? formatPhoneForDisplay(option.dial, national, option.example) : ''

  const digits = normalizeNationalNumber(national)
  const error = !touched
    ? undefined
    : !option
      ? 'Pick the country your number is registered in'
      : digits.length === 0
        ? 'Enter your phone number'
        : !isValidNationalNumber(national)
          ? 'That does not look like a complete number'
          : undefined

  return (
    <div>
      <StepHeader
        title="What's your number?"
        description="Providers reach shortlisted applicants by phone more often than by email."
      />

      <div className="space-y-5">
        <StepField label="Phone number" htmlFor="phone" error={error}>
          <div className="flex gap-2">
            <Select
              value={dialCountry}
              onValueChange={(value) => { setDialCountry(value); setDialTouched(true); setTouched(false) }}
            >
              <SelectTrigger className={`${stepInputClass} w-[7.5rem] shrink-0`} aria-label="Country dialling code">
                <SelectValue placeholder="Code">
                  {option ? (
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden>{flagEmoji(option.code)}</span>
                      <span className="tabular-nums">{option.dial}</span>
                    </span>
                  ) : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-[18rem]">
                {DIAL_OPTIONS.map((entry) => (
                  <SelectItem key={entry.code} value={entry.code}>
                    <span className="mr-2" aria-hidden>{flagEmoji(entry.code)}</span>
                    <span className="tabular-nums">{entry.dial}</span>
                    <span className="ml-2 text-muted-foreground">{entry.country.name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={national}
              onChange={(e) => { setNational(e.target.value); setTouched(false) }}
              placeholder={option?.example || '801 234 5678'}
              className={`${stepInputClass} min-w-0 flex-1`}
            />
          </div>
        </StepField>

        {option && isValid ? (
          <StepPayoff>
            We will save this as{' '}
            <strong className="font-semibold tabular-nums">{pretty}</strong>. Only
            providers you apply to can see it.
          </StepPayoff>
        ) : (
          <StepPayoff>
            Your number is never shown on your profile, and never shared with anyone you have not
            applied to.
          </StepPayoff>
        )}
      </div>

      {/* The typo check. No code is sent, so this is the only moment a wrong digit gets caught. */}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="gap-0 text-center">
          <span className="mx-auto mb-4 mt-2 flex h-14 w-14 items-center justify-center rounded-full bg-up-orange-tint">
            <RiPhoneFill className="h-6 w-6 text-up-orange" aria-hidden />
          </span>
          <DialogTitle className="font-display text-xl font-bold">Is this number correct?</DialogTitle>
          <DialogDescription className="mt-1.5 text-sm text-muted-foreground">
            Providers will call or text you here when you are shortlisted.
          </DialogDescription>
          <p className="mt-5 whitespace-nowrap rounded-up-lg bg-up-fill px-3 py-4 font-display text-[22px] font-bold tabular-nums text-foreground min-[400px]:text-[26px]">
            {option ? <span aria-hidden className="mr-2">{flagEmoji(option.code)}</span> : null}
            {pretty}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-12 text-base"
              onClick={() => {
                setConfirming(false)
                // Back to the field with the cursor in it, ready to fix the digit.
                setTimeout(() => document.getElementById('phone')?.focus(), 50)
              }}
            >
              Edit
            </Button>
            <Button type="button" className="h-12 text-base" onClick={finish}>
              Yes, that&apos;s right
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
})

PhoneStep.displayName = 'PhoneStep'

export default PhoneStep
