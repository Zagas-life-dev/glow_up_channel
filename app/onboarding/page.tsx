'use client'

/**
 * Onboarding.
 *
 * One question per screen, a segmented bar showing exactly how much is left, and no way to
 * skip anything — every answer here feeds the ranking layer, and a half-filled profile produces
 * a feed nobody comes back to.
 *
 * Continue is disabled until the current step reports itself valid. The old flow let you click
 * through all seven screens empty and only failed at the very end, with a browser `alert()`
 * listing everything you had missed.
 *
 * Tester feedback (Dec 2026) was that it felt like a bank withdrawal slip. So: the progress bar
 * fills and glows as you go, every answer gets a one-line reaction, places are tapped rather
 * than typed, and the flow ends on a finish screen that previews the feed the answers built
 * (match count and real listings) with one "See my matches" button, instead of a redirect.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { takeReturnTo } from '@/lib/pending-intent'
import { useRouter } from 'next/navigation'
import { RiArrowLeftLine, RiCheckboxCircleFill, RiLoader4Line } from 'react-icons/ri'

import { useAuth } from '@/lib/auth-context'
import ApiClient from '@/lib/api-client'
import { transformOnboardingData, validateOnboardingData } from '@/lib/onboarding-utils'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

import LocationStep from '@/components/onboarding/location-step'
import PhoneStep from '@/components/onboarding/phone-step'
import EducationStep from '@/components/onboarding/education-step'
import InterestsStep from '@/components/onboarding/interests-step'
import CommunitiesStep from '@/components/onboarding/communities-step'
import IndustryStep from '@/components/onboarding/industry-step'
import SkillsStep from '@/components/onboarding/skills-step'
import AspirationsStep from '@/components/onboarding/aspirations-step'
import HeardFromStep from '@/components/onboarding/heard-from-step'
import { FinishScreen } from '@/components/onboarding/finish-screen'
import { fetchOnboardingPreview, type OnboardingPreview } from '@/lib/onboarding/preview'

const steps = [
  { id: 'location', label: 'Location', component: LocationStep },
  { id: 'phone', label: 'Contact', component: PhoneStep },
  { id: 'education', label: 'Education', component: EducationStep },
  { id: 'interests', label: 'Interests', component: InterestsStep },
  { id: 'communities', label: 'Communities', component: CommunitiesStep },
  { id: 'industry', label: 'Industries', component: IndustryStep },
  { id: 'skills', label: 'Skills', component: SkillsStep },
  { id: 'aspirations', label: 'Goals', component: AspirationsStep },
  { id: 'heard-from', label: 'Last one', component: HeardFromStep },
] as const

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The one-line reaction to an answer, shown as the next screen slides in. */
function cheerFor(stepId: string, data: Record<string, any>): string | null {
  switch (stepId) {
    case 'location':
      return data.country ? `${data.country} listings unlocked` : null
    case 'phone':
      return 'Number saved. Providers can reach you'
    case 'education':
      return data.careerStage ? 'Level set. Out-of-reach listings drop away' : null
    case 'interests':
      return Array.isArray(data.interests) ? `${plural(data.interests.length, 'interest')} locked in` : null
    case 'communities':
      return Array.isArray(data.communities) && data.communities.length ? 'Community picks noted' : 'Noted'
    case 'industry':
      return Array.isArray(data.industrySectors) && data.industrySectors[0] ? `Feed tuned to ${data.industrySectors[0]}` : null
    case 'skills':
      return Array.isArray(data.skills) ? `${plural(data.skills.length, 'skill')} on your profile` : null
    case 'aspirations':
      return 'Goals saved. One more and you are done'
    default:
      return null
  }
}

/** Encouragement under the bar, by how far along you are. */
function progressNote(step: number, total: number): string {
  if (step === 0) return 'Takes about a minute'
  if (step === total - 1) return 'Last question'
  if (step >= total - 3) return 'Almost there'
  if (step >= Math.floor(total / 2)) return 'Over halfway'
  return 'Your feed is taking shape'
}

export default function OnboardingPage() {
  const [currentStep, setCurrentStep] = useState(0)
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [isCompleting, setIsCompleting] = useState(false)
  const [stepValid, setStepValid] = useState(false)
  // After the profile is saved: the finish screen, with its preview of the feed.
  const [finished, setFinished] = useState(false)
  const [preview, setPreview] = useState<OnboardingPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [cheer, setCheer] = useState<{ text: string; at: number } | null>(null)
  const [direction, setDirection] = useState<1 | -1>(1)
  const stepComponentRef = useRef<{ submit: () => void }>(null)
  const router = useRouter()
  const { user, isLoading: isPending, isOnboardingCompleted, refreshUser } = useAuth()

  // Restore anything cached from a previous attempt. Steps read `initialData` only when they
  // mount, so nothing renders until this has run — otherwise step 1 mounts empty and ignores it.
  const [restored, setRestored] = useState(false)
  useEffect(() => {
    for (const key of ['onboardingFormData', 'tempUserData']) {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      try {
        setFormData((prev) => ({ ...prev, ...JSON.parse(raw) }))
      } catch (error) {
        console.error(`Failed to parse ${key}:`, error)
      }
    }
    setRestored(true)
  }, [])

  useEffect(() => {
    if (!isPending && !user) {
      router.push('/login')
    } else if (user && !user.emailVerified) {
      router.push('/verify-email')
    } else if (user && isOnboardingCompleted && !finished) {
      // Already onboarded on arrival. Not after finishing here: the finish screen is the exit.
      router.push('/dashboard')
    }
  }, [user, isOnboardingCompleted, isPending, router, finished])

  useEffect(() => {
    if (!cheer) return
    const timer = setTimeout(() => setCheer(null), 2200)
    return () => clearTimeout(timer)
  }, [cheer])

  // Each step reports its own validity; close the gate when the step changes.
  // The reset has to happen in the same update as the step change, not in an effect on
  // `currentStep`: child effects run before the parent's, so an effect here would overwrite
  // the new step's own report. A step valid on arrival (communities, which is optional, or
  // any step revisited with Back) then stayed disabled for good.
  const handleValidityChange = useCallback((valid: boolean) => setStepValid(valid), [])
  const goToStep = (step: number) => {
    setStepValid(false)
    setDirection(step >= currentStep ? 1 : -1)
    setCurrentStep(step)
  }

  const onStepSubmit = async (data: any) => {
    const updated = { ...formData, ...data }
    setFormData(updated)
    localStorage.setItem('onboardingFormData', JSON.stringify(updated))

    if (currentStep < steps.length - 1) {
      const text = cheerFor(steps[currentStep].id, data)
      if (text) setCheer({ text, at: Date.now() })
      goToStep(currentStep + 1)
      return
    }

    setIsCompleting(true)
    try {
      const validation = validateOnboardingData(updated)
      if (!validation.isValid) {
        // Per-step gating should make this unreachable; if it fires, something upstream changed.
        toast.error(`Still missing: ${validation.errors.join(', ')}`)
        setIsCompleting(false)
        return
      }

      if (user?._id) {
        await ApiClient.createUserProfile(transformOnboardingData(updated))
        localStorage.removeItem('onboardingFormData')
        localStorage.removeItem('tempUserData')
        // The auth context still holds the pre-onboarding profile; without this the app keeps
        // treating the user as not onboarded until a full reload.
        setFinished(true)
        await refreshUser()
      }

      // The finish screen, not a redirect: show what the answers built.
      setFinished(true)
      setIsCompleting(false)
      setPreviewLoading(true)
      fetchOnboardingPreview({
        industrySectors: updated.industrySectors,
        interests: updated.interests,
        fieldOfStudy: updated.fieldOfStudy,
        careerStage: updated.careerStage,
        country: updated.country,
      })
        .then(setPreview)
        .finally(() => setPreviewLoading(false))
    } catch (error) {
      console.error('Failed to save onboarding data:', error)
      toast.error('Could not save your profile. Please try again.')
      setFinished(false)
      setIsCompleting(false)
    }
  }

  if (finished) {
    return (
      <FinishScreen
        firstName={user?.firstName}
        preview={preview}
        loading={previewLoading}
        place={formData.country}
        going={leaving}
        onContinue={() => {
          setLeaving(true)
          router.push(takeReturnTo('/dashboard'))
        }}
      />
    )
  }

  if (isPending || !restored) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <RiLoader4Line className="h-6 w-6 animate-spin text-primary" aria-hidden />
      </div>
    )
  }

  if (!user) return null

  const CurrentStepComponent = steps[currentStep].component
  const isLastStep = currentStep === steps.length - 1

  // What the finished feed will be built from, so far — shown in the desktop side panel.
  const feedSummary = [
    Array.isArray(formData.interests) && formData.interests.length > 0
      ? `${formData.interests.length} interest${formData.interests.length === 1 ? '' : 's'}`
      : null,
    formData.city || formData.province || formData.country || null,
    formData.careerStage || null,
  ].filter(Boolean) as string[]

  return (
    <div className="-mt-4 flex min-h-screen bg-page lg:grid lg:grid-cols-[minmax(0,1fr)_520px]">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-6 lg:max-w-[520px] lg:py-12">
        {/* Segmented progress — how much is left is legible at a glance, unlike one long bar.
            Done segments are solid; the current one fills as soon as its answer is valid, and
            glows, so the bar moves with every tap rather than once per screen. */}
        <div className="mb-5 flex items-center gap-1.5" role="progressbar" aria-valuenow={currentStep + 1} aria-valuemin={1} aria-valuemax={steps.length}>
          {steps.map((step, index) => (
            <span key={step.id} className="relative h-[6px] flex-1 overflow-hidden rounded-full bg-up-fill">
              <span
                className={cn(
                  'absolute inset-y-0 left-0 rounded-full bg-up-orange transition-[width] duration-500 ease-out',
                  index === currentStep && 'shadow-[0_0_10px_var(--up-orange)]',
                )}
                style={{ width: index < currentStep ? '100%' : index === currentStep ? (stepValid ? '100%' : '35%') : '0%' }}
              />
            </span>
          ))}
        </div>

        <div className="mb-6 flex items-center gap-2.5">
          {currentStep > 0 ? (
            <button
              type="button"
              onClick={() => goToStep(currentStep - 1)}
              aria-label="Back"
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-border bg-card text-foreground transition-colors hover:border-up-border-hover"
            >
              <RiArrowLeftLine className="h-4 w-4" />
            </button>
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-up-orange-ink">
              Step {currentStep + 1} of {steps.length}
              <span className="ml-1.5 font-semibold normal-case tracking-normal text-muted-foreground">· {steps[currentStep].label}</span>
            </p>
            {/* The reaction to the answer just given pops in here, then gives the line back. */}
            {cheer ? (
              <p
                key={cheer.at}
                role="status"
                className="mt-0.5 flex items-center gap-1 text-xs font-bold text-foreground duration-300 animate-in fade-in zoom-in-90 slide-in-from-left-2 motion-reduce:animate-none"
              >
                <RiCheckboxCircleFill className="h-3.5 w-3.5 shrink-0 text-up-orange" aria-hidden />
                <span className="truncate">{cheer.text}</span>
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-muted-foreground duration-300 animate-in fade-in">{progressNote(currentStep, steps.length)}</p>
            )}
          </div>
        </div>

        <div
          key={steps[currentStep].id}
          className={cn(
            'flex-1 duration-300 ease-out animate-in fade-in motion-reduce:animate-none',
            direction === 1 ? 'slide-in-from-right-6' : 'slide-in-from-left-6',
          )}
        >
          <CurrentStepComponent
            key={steps[currentStep].id}
            ref={stepComponentRef}
            onSubmit={onStepSubmit}
            initialData={formData}
            onValidityChange={handleValidityChange}
          />
        </div>

        {/* Nothing here is skippable, so there is one action and it is the whole width */}
        <div className="sticky bottom-0 mt-8 bg-page pb-1 pt-4">
          <Button
            type="button"
            onClick={() => stepComponentRef.current?.submit()}
            disabled={!stepValid || isCompleting}
            className="h-[52px] w-full text-base disabled:opacity-40"
          >
            {isCompleting ? (
              <>
                <RiLoader4Line className="mr-2 h-5 w-5 animate-spin" aria-hidden />
                Building your feed…
              </>
            ) : isLastStep ? (
              'Build my feed'
            ) : (
              'Continue'
            )}
          </Button>
          <p className="mt-2.5 text-center text-xs text-muted-foreground">
            {stepValid ? 'You can change any of this later in Settings.' : 'Answer this to continue.'}
          </p>
        </div>
      </div>

      {/* Desktop: the finished feed taking shape. The flow itself stays one column. */}
      <aside className="relative hidden overflow-hidden bg-up-navy px-14 py-12 text-up-on-navy lg:flex lg:flex-col lg:justify-end">
        <div aria-hidden className="pointer-events-none absolute -right-5 top-20 h-[260px] w-[360px]">
          <i className="absolute left-10 top-5 h-[150px] w-[220px] -rotate-[8deg] rounded-[22px] bg-[#1C2554]" />
          <i className="absolute left-[120px] top-[70px] h-[140px] w-[200px] rotate-[5deg] rounded-[22px] bg-up-orange" />
          <i className="absolute left-[70px] top-[150px] h-[86px] w-[120px] -rotate-[4deg] rounded-[22px] bg-up-lime" />
        </div>
        <span className="relative inline-flex w-max items-center gap-2 rounded-full border border-up-border-on-navy px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] text-up-on-navy-muted">
          <i className="h-2 w-2 rounded-full bg-up-lime" aria-hidden />
          Your feed, so far
        </span>
        <p className="relative mt-4 font-display text-[30px] font-bold leading-[1.2]">
          {feedSummary.length > 0 ? feedSummary.join(' · ') : 'A few answers away'}
        </p>
        <p className="relative mt-4 max-w-[420px] text-[15px] leading-relaxed text-up-orange">
          Every answer moves real listings up or down. You&apos;ll see the result the moment you finish.
        </p>
      </aside>
    </div>
  )
}
