'use client'

/**
 * "Where did you hear about UP?" — the last onboarding question.
 *
 * Pick one source. Social platforms also ask for the page or video link (optional: most people
 * won't have it to hand). "Other" asks where, and that answer is required so it isn't a blank.
 * Answers feed the admin demographics page, not the ranking layer.
 */

import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'

import { Input } from '@/components/ui/input'
import { OptionGrid, StepField, StepHeader, stepInputClass } from './step-shell'
import { HEARD_FROM_OPTIONS, HEARD_FROM_SOCIAL } from '@/lib/heard-from'

interface Props {
  onSubmit: (data: { heardFrom: { source: string; link?: string; detail?: string } }) => void
  initialData?: any
  onValidityChange?: (valid: boolean) => void
}

const HeardFromStep = forwardRef<any, Props>(({ onSubmit, initialData, onValidityChange }, ref) => {
  const initial = initialData?.heardFrom || {}
  const [source, setSource] = useState<string>(initial.source || '')
  const [link, setLink] = useState<string>(initial.link || '')
  const [detail, setDetail] = useState<string>(initial.detail || '')

  const isSocial = HEARD_FROM_SOCIAL.has(source)
  const isOther = source === 'other'
  const isValid = Boolean(source) && (!isOther || detail.trim().length > 0)

  useEffect(() => {
    onValidityChange?.(isValid)
  }, [isValid, onValidityChange])

  useImperativeHandle(ref, () => ({
    submit: () => {
      if (!isValid) return
      onSubmit({
        heardFrom: {
          source,
          link: isSocial && link.trim() ? link.trim() : undefined,
          detail: isOther || source === 'word-of-mouth' ? detail.trim() || undefined : undefined,
        },
      })
    },
  }))

  return (
    <div>
      <StepHeader
        title="Where did you hear about UP?"
        description="Last one. It tells us where to find more people like you."
      />

      <div className="space-y-5">
        <OptionGrid
          options={HEARD_FROM_OPTIONS}
          selected={source ? [source] : []}
          onToggle={(value) => setSource((prev) => (prev === value ? '' : value))}
          columns={2}
        />

        {isSocial ? (
          <StepField label="Link to the page or video" htmlFor="heard-from-link" optional>
            <Input
              id="heard-from-link"
              type="text"
              inputMode="url"
              autoComplete="off"
              maxLength={300}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Paste the link or @handle"
              className={stepInputClass}
            />
          </StepField>
        ) : null}

        {source === 'word-of-mouth' ? (
          <StepField label="Who told you?" htmlFor="heard-from-detail" optional>
            <Input
              id="heard-from-detail"
              maxLength={200}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="A friend, classmate, lecturer…"
              className={stepInputClass}
            />
          </StepField>
        ) : null}

        {isOther ? (
          <StepField label="Where?" htmlFor="heard-from-detail">
            <Input
              id="heard-from-detail"
              maxLength={200}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="Tell us where you found UP"
              className={stepInputClass}
            />
          </StepField>
        ) : null}
      </div>
    </div>
  )
})

HeardFromStep.displayName = 'HeardFromStep'

export default HeardFromStep
