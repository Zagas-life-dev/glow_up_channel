'use client'

/**
 * The last screen of onboarding: the feed the answers just built, before the user ever sees it.
 *
 * The old flow ended on a "Finish setup" button and a redirect, so the reward for nine screens
 * of questions was a loading spinner. This shows the payoff instead: how many live listings
 * match, split by kind, three real ones from the top, and one big call to action. Numbers come
 * from `GET /api/feed/onboarding-preview`; without them it still celebrates, just without counts.
 *
 * The mascot is the seasonal one, so it wears whatever the platform is wearing.
 */

import { useEffect, useState } from 'react'
import { RiArrowRightLine, RiLoader4Line } from 'react-icons/ri'

import { UpMascot } from '@/components/seasonal/up-mascot'
import { useSeason } from '@/components/seasonal/season-context'
import { KindChip, DeadlinePill } from '@/components/up/kind'
import type { OnboardingPreview } from '@/lib/onboarding/preview'
import { cn } from '@/lib/utils'

const KIND_WORD = {
  job: ['job', 'jobs'],
  opportunity: ['opportunity', 'opportunities'],
  event: ['event', 'events'],
} as const

/** Counts up from zero over ~1s, eased out, so the number lands rather than appears. */
function useCountUp(target: number, run: boolean): number {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!run || target <= 0) {
      setValue(target)
      return
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1100)
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, run])
  return value
}

function closesIn(deadline: string | null): { label: string; tone: 'soon' | 'urgent' | 'upcoming' } | null {
  if (!deadline) return null
  const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000)
  if (!Number.isFinite(days) || days < 0) return null
  if (days === 0) return { label: 'Closes today', tone: 'urgent' }
  if (days <= 7) return { label: `${days}d left`, tone: 'urgent' }
  if (days <= 30) return { label: `${days}d left`, tone: 'soon' }
  return null
}

/** Brand-coloured burst. The colours are the live tokens, so a season recolours it. */
function Confetti() {
  const pieces = Array.from({ length: 28 }, (_, i) => i)
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 overflow-hidden motion-reduce:hidden">
      {pieces.map((i) => {
        const left = (i * 37) % 100
        const delay = (i % 7) * 70
        const size = 6 + (i % 4) * 2
        const colour = i % 3 === 0 ? 'bg-up-lime' : i % 3 === 1 ? 'bg-up-orange' : 'bg-up-on-navy'
        return (
          <i
            key={i}
            className={cn('absolute top-[-12px] block rounded-[2px] opacity-0', colour)}
            style={{
              left: `${left}%`,
              width: size,
              height: size * 0.45,
              animation: `up-onb-confetti ${1400 + (i % 5) * 160}ms cubic-bezier(.2,.7,.3,1) ${delay}ms forwards`,
              ['--drift' as string]: `${((i % 9) - 4) * 14}px`,
              ['--spin' as string]: `${(i % 2 ? 1 : -1) * (240 + i * 12)}deg`,
            }}
          />
        )
      })}
    </div>
  )
}

export function FinishScreen({
  firstName,
  preview,
  loading,
  place,
  onContinue,
  going,
}: {
  firstName?: string
  preview: OnboardingPreview | null
  loading: boolean
  place?: string
  onContinue: () => void
  going: boolean
}) {
  const { season } = useSeason()
  const total = preview?.total ?? 0
  const count = useCountUp(total, !loading)
  const kinds = (['job', 'opportunity', 'event'] as const).filter((kind) => (preview?.byKind?.[kind] ?? 0) > 0)

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-up-navy text-up-on-navy">
      <style>{`
        @keyframes up-onb-confetti {
          0% { opacity: 0; transform: translate3d(0,0,0) rotate(0); }
          10% { opacity: 1; }
          100% { opacity: 0; transform: translate3d(var(--drift), 300px, 0) rotate(var(--spin)); }
        }
      `}</style>
      <Confetti />

      <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))]">
        <div className="flex items-end gap-3 duration-500 animate-in fade-in slide-in-from-bottom-3 motion-reduce:animate-none">
          <UpMascot season={season} className="h-[92px] w-auto shrink-0" />
          <div className="pb-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-up-orange">Profile done</p>
            <h1 className="mt-1 font-display text-[28px] font-bold leading-[1.1]">
              {firstName ? `You're in, ${firstName}!` : "You're in!"}
            </h1>
          </div>
        </div>

        <div className="mt-6 rounded-up-xl border border-up-border-on-navy bg-up-navy-subtle p-5 delay-150 duration-500 animate-in fade-in slide-in-from-bottom-3 fill-mode-both motion-reduce:animate-none">
          {loading ? (
            <p className="flex items-center gap-2 text-[15px] text-up-on-navy-muted">
              <RiLoader4Line className="h-5 w-5 animate-spin text-up-orange" aria-hidden />
              Matching you against live listings…
            </p>
          ) : total > 0 ? (
            <>
              <p className="font-display text-[56px] font-bold leading-none tabular-nums text-up-orange" aria-live="polite">
                {count}
              </p>
              <p className="mt-2 text-[15px] leading-snug text-up-on-navy">
                live listings match your answers{place ? <> in <strong className="font-semibold">{place}</strong></> : null}.
              </p>
              {kinds.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {kinds.map((kind) => (
                    <span key={kind} className="inline-flex items-center gap-1.5 rounded-full bg-up-on-navy px-2.5 py-1 text-xs font-bold text-up-navy">
                      <span className="tabular-nums">{preview!.byKind[kind]}</span>
                      {KIND_WORD[kind][preview!.byKind[kind] === 1 ? 0 : 1]}
                    </span>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <>
              <p className="font-display text-[26px] font-bold leading-tight">Your feed is ready.</p>
              <p className="mt-2 text-[15px] leading-snug text-up-on-navy-muted">
                Every answer you gave now moves listings up or down. The best fits are waiting at the top.
              </p>
            </>
          )}
        </div>

        {preview && preview.samples.length > 0 ? (
          <div className="mt-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-up-on-navy-muted">Top of your feed</p>
            <ul className="mt-2.5 space-y-2.5">
              {preview.samples.slice(0, 3).map((sample, index) => {
                const due = closesIn(sample.deadline)
                return (
                  <li
                    key={sample._id}
                    style={{ animationDelay: `${350 + index * 120}ms` }}
                    className="flex items-center gap-3 rounded-up-lg bg-card p-3.5 text-foreground duration-500 animate-in fade-in slide-in-from-bottom-4 fill-mode-both motion-reduce:animate-none"
                  >
                    <KindChip kind={sample.kind} />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[14px] font-semibold leading-snug">{sample.title}</p>
                      {sample.organization ? (
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{sample.organization}</p>
                      ) : null}
                    </div>
                    {due ? <DeadlinePill tone={due.tone}>{due.label}</DeadlinePill> : null}
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}

        <div className="mt-auto pt-6">
          <button
            type="button"
            onClick={onContinue}
            disabled={going}
            className="group flex h-14 w-full items-center justify-center gap-2 rounded-full bg-up-orange font-display text-[17px] font-bold text-up-navy shadow-[0_10px_30px_-10px_var(--up-orange)] transition-transform duration-200 hover:scale-[1.01] active:scale-[0.98] disabled:opacity-70"
          >
            {going ? <RiLoader4Line className="h-5 w-5 animate-spin" aria-hidden /> : null}
            See my matches
            {!going ? <RiArrowRightLine className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden /> : null}
          </button>
          <p className="mt-2.5 text-center text-xs text-up-on-navy-muted">You can fine-tune any answer later in Settings.</p>
        </div>
      </div>
    </div>
  )
}
