'use client'

/**
 * Skills, picked from the official list.
 *
 * Free typing produced 1,670 distinct profile skills — "graphic design",
 * "graphics design", "graphicdesign" — none of which reliably matched a
 * listing. Picking from the tag list means a skill here is the same id a
 * listing is tagged with. See components/tags/skill-picker.tsx.
 *
 * The suggestion chips follow the earlier answers. They used to be one fixed
 * list (Communication, Leadership, Python…) shown to everyone; now they are
 * the skills live listings in the user's picked industries ask for most
 * (`lib/onboarding/preview.ts`), then other skills of those industries, and
 * general ones only to fill the gaps.
 */

import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { RiAddLine, RiSparkling2Fill } from 'react-icons/ri'

import { SkillPicker } from '@/components/tags/skill-picker'
import { useLocale } from '@/lib/i18n/context'
import { TAG_BY_ID } from '@/lib/nlp/taxonomy'
import { labelFor } from '@/lib/taxonomy'
import { fetchOnboardingPreview, suggestSkills, type OnboardingPreview, type PreviewAnswers } from '@/lib/onboarding/preview'
import { StepField, StepHeader, StepPayoff } from './step-shell'

const MAX_SKILLS = 15

interface SkillsStepProps {
  onSubmit: (data: { skills: string[] }) => void
  initialData?: any
  onValidityChange?: (valid: boolean) => void
}

const SkillsStep = forwardRef<any, SkillsStepProps>(({ onSubmit, initialData, onValidityChange }, ref) => {
  const { t, locale } = useLocale()
  const [skills, setSkills] = useState<string[]>(Array.isArray(initialData?.skills) ? initialData.skills : [])

  const answers: PreviewAnswers = useMemo(
    () => ({
      industrySectors: Array.isArray(initialData?.industrySectors) ? initialData.industrySectors : [],
      interests: Array.isArray(initialData?.interests) ? initialData.interests : [],
      fieldOfStudy: initialData?.fieldOfStudy || undefined,
      careerStage: initialData?.careerStage || undefined,
      country: initialData?.country || undefined,
    }),
    [initialData?.industrySectors, initialData?.interests, initialData?.fieldOfStudy, initialData?.careerStage, initialData?.country],
  )

  const [preview, setPreview] = useState<OnboardingPreview | null>(null)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    let live = true
    fetchOnboardingPreview(answers).then((result) => {
      if (!live) return
      setPreview(result)
      setLoaded(true)
    })
    return () => {
      live = false
    }
  }, [answers])

  const isValid = skills.length >= 1

  useEffect(() => {
    onValidityChange?.(isValid)
  }, [isValid, onValidityChange])

  useImperativeHandle(ref, () => ({
    submit: () => {
      if (!isValid) return
      onSubmit({ skills })
    },
  }))

  const suggestions = suggestSkills({ preview, answers, exclude: skills })
  const fromListings = suggestions.some((s) => s.source === 'listings')
  const sectors = answers.industrySectors ?? []
  const sectorText = sectors.length ? sectors.slice(0, 2).join(', ') : 'your field'

  return (
    <div>
      <StepHeader title="What can you do?" description={t('onboarding.skillsHelp')} />

      <div className="space-y-5">
        {skills.length < MAX_SKILLS && suggestions.length > 0 && (
          <div className="space-y-2.5">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-foreground">
                <RiSparkling2Fill className="h-4 w-4 text-up-orange" aria-hidden />
                Picked for {sectorText}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {fromListings
                  ? 'Ranked by how many live listings in your field ask for them. Tap to add.'
                  : loaded
                    ? 'Skills that belong to the industries you picked. Tap to add.'
                    : 'Finding what listings in your field ask for…'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestions.map(({ id, count }, index) => {
                const label = TAG_BY_ID.get(id)?.label
                if (!label) return null
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSkills((prev) => (prev.includes(label) ? prev : [...prev, label]))}
                    style={{ animationDelay: `${index * 35}ms` }}
                    className="inline-flex h-9 items-center gap-1 rounded-full border-[1.5px] border-border bg-card pl-2.5 pr-3 text-[13px] font-semibold text-foreground transition-all duration-200 animate-in fade-in slide-in-from-bottom-1 fill-mode-both hover:border-up-orange active:scale-95 motion-reduce:animate-none"
                  >
                    <RiAddLine className="h-4 w-4 text-up-orange" aria-hidden />
                    {labelFor(id, locale)}
                    {count ? (
                      <span className="ml-1 rounded-full bg-up-orange-tint px-1.5 py-px text-[11px] font-bold tabular-nums text-up-orange-ink">
                        {count}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <StepField label="Something else?" optional>
          <SkillPicker value={skills} onChange={setSkills} max={MAX_SKILLS} />
        </StepField>

        <StepPayoff value={skills.length ? String(skills.length) : undefined}>
          {skills.length
            ? skills.length >= 3
              ? 'skills on file. Strong profile: listings that ask for these will rank higher for you.'
              : `skill${skills.length === 1 ? '' : 's'} on file. Add a couple more for sharper matches.`
            : 'Tap a skill above to continue.'}
        </StepPayoff>
      </div>
    </div>
  )
})

SkillsStep.displayName = 'SkillsStep'

export default SkillsStep
