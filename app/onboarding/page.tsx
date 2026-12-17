'use client'

/**
 * Onboarding: 30 seconds, three screens, every one skippable.
 *
 *   1. What are you going for (goal tiles), which describes you (stage chips),
 *      the country, pre-filled from the browser and confirmed with one tap, and
 *      where they heard about UP (one tap; back since 9 Dec: without it 55 of 73
 *      new members had no source, and that is how we know what brings people in).
 *   2. "Teach your feed": yes / no on real listings. A yes saves the listing
 *      (so the tracker starts with something in it) and its tags join the
 *      profile as liked tags; a no records disliked tags. Both reach the ranker.
 *   3. The finish screen: match count and real listings, then into the feed.
 *
 * Why (Dec 2026): the old flow was nine required screens. Testers called it a bank
 * withdrawal slip. Everything it asked that is not here (phone, education, skills,
 * goals) is now asked one question at a time later, in
 * the feed and inside Stories (components/profile-questions), each answer saying
 * what it unlocks. Uppie talks the new member through it.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { RiCheckLine, RiCloseLine, RiHeart3Fill, RiLoader4Line, RiMapPin2Line } from 'react-icons/ri'

import { useAuth } from '@/lib/auth-context'
import ApiClient from '@/lib/api-client'
import { takeReturnTo } from '@/lib/pending-intent'
import { transformOnboardingData } from '@/lib/onboarding-utils'
import { fetchOnboardingPreview, type OnboardingPreview, type PreviewSample } from '@/lib/onboarding/preview'
import { countryFromBrowser } from '@/lib/geo/timezone'
import { countryByCode } from '@/lib/geo/countries'
import { SUPPORTED_COUNTRIES } from '@/lib/geo/supported'
import { FinishScreen } from '@/components/onboarding/finish-screen'
import { UppieSays } from '@/components/uppie-says'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { GOALS, STAGES, interestsFor } from '@/lib/onboarding/quick-start'
import { HEARD_FROM_OPTIONS } from '@/lib/heard-from'
import { toast } from 'sonner'

const SWIPES_ENOUGH = 5

const KIND_PATH: Record<PreviewSample['kind'], 'jobs' | 'opportunities' | 'events'> = {
  job: 'jobs',
  opportunity: 'opportunities',
  event: 'events',
}

export default function OnboardingPage() {
  const router = useRouter()
  const { user, isLoading: isPending, isOnboardingCompleted, refreshUser } = useAuth()

  const [screen, setScreen] = useState<0 | 1 | 2>(0)
  const [goals, setGoals] = useState<string[]>([])
  const [stage, setStage] = useState<string | null>(null)
  const [countryCode, setCountryCode] = useState<string | null>(null)
  const [changingCountry, setChangingCountry] = useState(false)
  const [heardFrom, setHeardFrom] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [deck, setDeck] = useState<PreviewSample[] | null>(null)
  const [index, setIndex] = useState(0)
  const [leaving, setLeavingCard] = useState<'l' | 'r' | null>(null)
  const [liked, setLiked] = useState<string[]>([])
  const [disliked, setDisliked] = useState<string[]>([])
  const [savedCount, setSavedCount] = useState(0)
  const [reaction, setReaction] = useState<string | null>(null)
  /** Card tapped open to read all of it. */
  const [expanded, setExpanded] = useState(false)
  /** How far the card is being dragged sideways (px); null when not dragging. */
  const [dragX, setDragX] = useState<number | null>(null)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)

  const [preview, setPreview] = useState<OnboardingPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [going, setGoing] = useState(false)

  useEffect(() => {
    setCountryCode(countryFromBrowser()?.code ?? 'NG')
  }, [])

  useEffect(() => {
    if (!isPending && !user) router.push('/login')
    else if (user && !user.emailVerified) router.push('/verify-email')
    else if (user && isOnboardingCompleted && screen === 0) router.push('/dashboard')
  }, [user, isOnboardingCompleted, isPending, router, screen])

  const country = countryByCode(countryCode)
  const answers = useMemo(
    () => ({
      interests: interestsFor(goals, stage),
      careerStage: STAGES.find((s) => s.id === stage)?.careerStage,
      country: country?.name,
    }),
    [goals, stage, country?.name],
  )

  /** Screen 1 → save what we have (only the country is required) → the swipe deck. */
  const saveBasics = async () => {
    if (!user?._id) return
    setSaving(true)
    try {
      await ApiClient.createUserProfile(
        transformOnboardingData({
          country: country?.name || 'Nigeria',
          interests: answers.interests,
          careerStage: answers.careerStage,
          ...(heardFrom ? { heardFrom: { source: heardFrom } } : {}),
        }),
      )
    } catch (error) {
      console.error('Onboarding: could not save basics', error)
      toast.error('Could not save that. Check your connection and try again.')
      setSaving(false)
      return
    }
    setSaving(false)
    setScreen(1)
    fetchOnboardingPreview(answers).then((p) => {
      setPreview(p)
      setDeck(p?.samples ?? [])
    })
  }

  const finish = async (likes = liked, dislikes = disliked) => {
    setScreen(2)
    setPreviewLoading(true)
    if (likes.length || dislikes.length) {
      await ApiClient.patchProfileFields({ likedTags: likes, dislikedTags: dislikes }).catch(() => {})
    }
    await refreshUser().catch(() => {})
    const p = await fetchOnboardingPreview(answers)
    setPreview(p ?? preview)
    setPreviewLoading(false)
  }

  /**
   * A tap while the last card is still sliding away used to be dropped, so quick
   * voters saw nothing happen and tapped again (the rage taps on /onboarding).
   * Such taps are held here, in order, and each applies to the next card as it arrives.
   */
  const queuedVotes = useRef<boolean[]>([])
  const voteRef = useRef<(yes: boolean) => void>(() => {})
  const vote = (yes: boolean) => {
    if (!deck) return
    if (leaving) {
      queuedVotes.current.push(yes)
      return
    }
    const card = deck[index]
    if (!card) return
    const tags = card.allTags ?? card.tags
    const nextLiked = yes ? [...liked, ...tags] : liked
    const nextDisliked = yes ? disliked : [...disliked, ...tags]
    setLiked(nextLiked)
    setDisliked(nextDisliked)
    setLeavingCard(yes ? 'r' : 'l')
    setReaction(yes ? 'Saved! More like this coming up.' : 'Got it, fewer like that.')
    if (yes) {
      setSavedCount((n) => n + 1)
      void ApiClient.saveItem(KIND_PATH[card.kind], card._id).catch(() => {})
    }
    setTimeout(() => {
      setLeavingCard(null)
      setExpanded(false)
      setDragX(null)
      const next = index + 1
      setIndex(next)
      const done = next >= deck.length || next >= SWIPES_ENOUGH
      if (done) {
        queuedVotes.current = []
        void finish(nextLiked, nextDisliked)
      }
    }, 320)
  }
  voteRef.current = vote

  // The next card is in place: apply the next tap that arrived while the last one was leaving.
  useEffect(() => {
    if (leaving || queuedVotes.current.length === 0) return
    const queued = queuedVotes.current.shift()!
    voteRef.current(queued)
  }, [leaving, index])

  if (screen === 2) {
    return (
      <FinishScreen
        firstName={user?.firstName}
        preview={preview}
        loading={previewLoading}
        place={country?.name}
        going={going}
        onContinue={() => {
          setGoing(true)
          router.push(takeReturnTo('/dashboard'))
        }}
      />
    )
  }

  if (isPending || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <RiLoader4Line className="h-6 w-6 animate-spin text-primary" aria-hidden />
      </div>
    )
  }

  const card = deck?.[index]
  const firstName = user.firstName ? `, ${user.firstName}` : ''

  return (
    <div className="min-h-screen bg-page">
      <div className="mx-auto flex min-h-screen max-w-[480px] flex-col px-5 pb-8 pt-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5" aria-label={`Step ${screen + 1} of 3`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={cn('h-[6px] flex-1 rounded-full transition-colors', i <= screen ? 'bg-up-orange' : 'bg-up-fill')} />
            ))}
          </div>
          <button
            type="button"
            className="text-[13px] font-bold text-muted-foreground hover:text-foreground"
            onClick={() => (screen === 0 ? void saveBasics() : void finish())}
            disabled={saving}
          >
            Skip
          </button>
        </div>

        {screen === 0 && (
          <>
            <UppieSays className="mb-5">
              Hey{firstName}! I&apos;m Uppie. Give me 30 seconds and I&apos;ll find you things worth applying for.
            </UppieSays>

            <h1 className="font-display text-[26px] font-bold leading-tight text-foreground">What are you going for?</h1>
            <p className="mb-4 mt-1 text-[14px] text-muted-foreground">Tap all that fit. Change it any time.</p>
            <div className="grid grid-cols-2 gap-2.5">
              {GOALS.map((g) => {
                const on = goals.includes(g.id)
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setGoals((list) => (on ? list.filter((x) => x !== g.id) : [...list, g.id]))}
                    className={cn(
                      'rounded-2xl border-2 bg-card p-3 text-left transition-colors',
                      on ? 'border-up-orange bg-up-orange-tint' : 'border-border hover:border-up-orange/50',
                    )}
                  >
                    <span className="block text-[14px] font-bold text-foreground">{g.label}</span>
                    <span className="block text-[11.5px] font-medium text-muted-foreground">{g.hint}</span>
                  </button>
                )
              })}
            </div>

            <p className="mb-2 mt-6 text-[13px] font-bold text-foreground">Which describes you?</p>
            <div className="flex flex-wrap gap-2">
              {STAGES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={stage === s.id}
                  onClick={() => setStage(stage === s.id ? null : s.id)}
                  className={cn(
                    'rounded-full border-2 px-4 py-2 text-[13px] font-bold transition-colors',
                    stage === s.id ? 'border-up-navy bg-up-navy text-up-on-navy' : 'border-border bg-card text-foreground',
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="mt-6">
              {changingCountry ? (
                <select
                  aria-label="Country"
                  className="w-full rounded-xl border-2 border-border bg-card px-3 py-2.5 text-[14px] font-semibold"
                  value={countryCode ?? ''}
                  onChange={(e) => {
                    setCountryCode(e.target.value)
                    setChangingCountry(false)
                  }}
                >
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {countryByCode(c.code)?.name ?? c.code}
                    </option>
                  ))}
                </select>
              ) : (
                <button
                  type="button"
                  onClick={() => setChangingCountry(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-[13px] font-bold"
                >
                  <RiMapPin2Line className="h-4 w-4 text-up-orange" aria-hidden />
                  {country?.name ?? 'Your country'} · <span className="underline">change</span>
                </button>
              )}
            </div>

            <p className="mb-2 mt-6 text-[13px] font-bold text-foreground">Where did you hear about UP?</p>
            <div className="mb-6 flex flex-wrap gap-2">
              {HEARD_FROM_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={heardFrom === o.value}
                  onClick={() => setHeardFrom(heardFrom === o.value ? null : o.value)}
                  className={cn(
                    'rounded-full border-2 px-3.5 py-1.5 text-[12.5px] font-bold transition-colors',
                    heardFrom === o.value ? 'border-up-navy bg-up-navy text-up-on-navy' : 'border-border bg-card text-foreground',
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>

            <Button className="mt-auto h-12 w-full rounded-full text-[15px] font-extrabold" onClick={() => void saveBasics()} disabled={saving}>
              {saving ? <RiLoader4Line className="h-5 w-5 animate-spin" aria-hidden /> : 'Next'}
            </Button>
          </>
        )}

        {screen === 1 && (
          <>
            <UppieSays className="mb-4" size="sm">
              {reaction ?? 'Now teach me your taste. Yes or no on a few real ones. 5 is plenty.'}
            </UppieSays>
            <h1 className="font-display text-[24px] font-bold leading-tight text-foreground">Teach your feed</h1>

            <div className="relative mt-4 h-[330px]">
              {deck === null ? (
                <div className="grid h-full place-items-center">
                  <RiLoader4Line className="h-6 w-6 animate-spin text-primary" aria-hidden />
                </div>
              ) : !card ? (
                <div className="grid h-full place-items-center rounded-3xl bg-card p-6 text-center shadow-up-pop">
                  <div>
                    <RiCheckLine className="mx-auto h-10 w-10 text-up-orange" aria-hidden />
                    <p className="mt-2 font-bold">Feed tuned</p>
                  </div>
                </div>
              ) : (
                /* People tap and swipe the card itself (they tapped its photo and
                   nothing happened, Dec 2026): a swipe votes, a tap shows all of it. */
                <article
                  key={card._id}
                  role="button"
                  tabIndex={0}
                  aria-expanded={expanded}
                  aria-label={`${card.title}. Tap to ${expanded ? 'show less' : 'read more'}, swipe right to save, left to skip`}
                  data-track="Onboarding card"
                  onPointerDown={(e) => {
                    if (leaving) return
                    drag.current = { x: e.clientX, y: e.clientY, moved: false }
                  }}
                  onPointerMove={(e) => {
                    const d = drag.current
                    if (!d) return
                    const dx = e.clientX - d.x
                    if (!d.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
                      d.moved = true
                      e.currentTarget.setPointerCapture?.(e.pointerId)
                    }
                    if (d.moved) setDragX(dx)
                  }}
                  onPointerUp={(e) => {
                    const d = drag.current
                    drag.current = null
                    if (!d?.moved) return
                    const dx = e.clientX - d.x
                    if (Math.abs(dx) > 90) vote(dx > 0)
                    else setDragX(null)
                  }}
                  onPointerCancel={() => {
                    drag.current = null
                    setDragX(null)
                  }}
                  onClick={() => {
                    if (dragX !== null || leaving) return
                    setExpanded((x) => !x)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') vote(true)
                    else if (e.key === 'ArrowLeft') vote(false)
                    else if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setExpanded((x) => !x)
                    }
                  }}
                  style={dragX !== null && !leaving ? { transform: `translateX(${dragX}px) rotate(${dragX / 20}deg)`, transition: 'none' } : undefined}
                  className={cn(
                    'absolute inset-0 flex cursor-pointer touch-pan-y select-none flex-col overflow-hidden rounded-3xl bg-card shadow-up-pop transition-all duration-300',
                    leaving === 'l' && '-translate-x-[140%] -rotate-12 opacity-0',
                    leaving === 'r' && 'translate-x-[140%] rotate-12 opacity-0',
                  )}
                >
                  <div className={cn('relative shrink-0 bg-up-navy transition-[height] duration-300', expanded ? 'h-[56px]' : 'h-[170px]')}>
                    {card.image ? <img src={card.image} alt="" className="h-full w-full object-cover" draggable={false} /> : null}
                    <span className="absolute left-3 top-3 rounded-full bg-up-navy/80 px-2.5 py-1 text-[11px] font-bold capitalize text-up-on-navy">{card.kind}</span>
                  </div>
                  <div className={cn('min-h-0 flex-1 p-4', expanded && 'overflow-y-auto')}>
                    <h2 className="text-[17px] font-bold leading-snug text-foreground">{card.title}</h2>
                    <p className="mt-1 text-[12.5px] text-muted-foreground">
                      {[card.organization, card.country, card.deadline ? `closes ${new Date(card.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {card.description && (
                      <p className={cn('mt-2 text-[13.5px] leading-relaxed text-foreground/80', !expanded && 'line-clamp-4')}>{card.description}</p>
                    )}
                    <p className="mt-2 text-[11.5px] font-semibold text-muted-foreground">
                      {expanded ? 'Tap to show less' : 'Tap to read more · swipe to choose'}
                    </p>
                  </div>
                </article>
              )}
            </div>

            <div className="mt-5 flex justify-center gap-6">
              <button
                type="button"
                aria-label="Not for me"
                data-tap-repeat
                onClick={() => vote(false)}
                disabled={!card}
                className="grid h-16 w-16 place-items-center rounded-full bg-card text-up-navy shadow-up-pop disabled:opacity-40"
              >
                <RiCloseLine className="h-7 w-7" aria-hidden />
              </button>
              <button
                type="button"
                aria-label="Yes, save it"
                data-tap-repeat
                onClick={() => vote(true)}
                disabled={!card}
                className="grid h-16 w-16 place-items-center rounded-full bg-up-orange text-white shadow-up-pop disabled:opacity-40"
              >
                <RiHeart3Fill className="h-7 w-7" aria-hidden />
              </button>
            </div>
            <p className="mt-3 text-center text-[12.5px] text-muted-foreground">
              {savedCount ? `${savedCount} saved to your tracker` : 'A yes saves it, and UP reminds you before it closes'}
            </p>
            {deck && deck.length === 0 && (
              <Button className="mt-auto h-12 w-full rounded-full" onClick={() => void finish()}>
                See my matches
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
