'use client'

/**
 * Where the user is: the country, and nothing finer.
 *
 * Onboarding used to ask for the state and the city too. Typed, they made messy data ("lagos",
 * "Lagos State", "Lagso"); picked, they were still extra questions for a small ranking gain.
 * The owner's call (Dec 2026): ask the country only. It is what the country filter and most of
 * the location ranking read; finer place still comes from the device (IP / GPS, see
 * `hooks/use-user-location.ts`) without asking anyone.
 *
 * Saved as `{ country, countryCode }`. `province` and `city` are cleared, so a value cached by
 * an older version of this step is not sent; the backend no longer requires them.
 */

import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { RiMapPin2Fill } from 'react-icons/ri'

import { SUPPORTED_GROUPS, isSupportedCountry, type SupportedRegion } from '@/lib/geo/supported'
import { lookupCountry } from '@/lib/geo/countries'
import { flagEmoji } from '@/lib/geo/dial-codes'
import { autoCountryName } from '@/lib/geo/viewing-country'
import { PlacePicker, type PickerOption } from './place-picker'
import { StepField, StepHeader, StepPayoff } from './step-shell'

const REGION_LABELS: Record<SupportedRegion, string> = {
  'west-africa': 'West Africa',
  'east-africa': 'East Africa',
  'southern-africa': 'Southern Africa',
  'central-africa': 'Central Africa',
}

const COUNTRY_OPTIONS: PickerOption[] = SUPPORTED_GROUPS.flatMap((group) =>
  group.countries.map((country) => ({
    value: country.code,
    label: country.name,
    leading: flagEmoji(country.code),
    group: REGION_LABELS[group.region],
  })),
)

interface LocationStepProps {
  onSubmit: (data: { country: string; countryCode: string; province?: string; city?: string }) => void
  initialData?: any
  onValidityChange?: (valid: boolean) => void
}

const LocationStep = forwardRef<any, LocationStepProps>(({ onSubmit, initialData, onValidityChange }, ref) => {
  // Old cached answers arrived as free text ("nigeria", "NGA"), so normalise to a code first.
  const savedCode = initialData?.countryCode || lookupCountry(initialData?.country)?.code || ''
  // Nothing saved: start on the country we can already see (IP, then timezone), if we cover it.
  const [detected] = useState(() => {
    if (savedCode) return ''
    const guess = lookupCountry(autoCountryName() ?? '')
    return guess && isSupportedCountry(guess.code) ? guess.code : ''
  })
  const [countryCode, setCountryCode] = useState<string>(savedCode || detected)

  const country = countryCode ? lookupCountry(countryCode) : null
  const isValid = Boolean(country)

  useEffect(() => {
    onValidityChange?.(isValid)
  }, [isValid, onValidityChange])

  useImperativeHandle(ref, () => ({
    submit: () => {
      if (!country) return
      onSubmit({ country: country.name, countryCode: country.code, province: undefined, city: undefined })
    },
  }))

  return (
    <div>
      <StepHeader title="Where are you based?" description="One tap. Opportunities in your country jump to the top of your feed." />

      <div className="space-y-5">
        <StepField label="Country" htmlFor="country">
          <PlacePicker
            id="country"
            label="Your country"
            placeholder="Pick your country"
            searchPlaceholder="Search countries"
            value={countryCode}
            options={COUNTRY_OPTIONS}
            onChange={setCountryCode}
          />
          {detected && countryCode === detected ? (
            <p className="text-xs text-muted-foreground">We guessed this from your connection. Tap to change it.</p>
          ) : null}
        </StepField>

        {country ? (
          <StepPayoff key={country.code} icon={<RiMapPin2Fill className="h-5 w-5 text-up-orange" aria-hidden />}>
            <strong className="font-semibold">{country.name}</strong> unlocked. Listings here, and the ones open to
            everyone, will lead your feed.
          </StepPayoff>
        ) : null}
      </div>
    </div>
  )
})

LocationStep.displayName = 'LocationStep'

export default LocationStep
