"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { RiCloseLine, RiSparkling2Line } from "react-icons/ri"
import ApiClient from "@/lib/api-client"
import { useAuth } from "@/lib/auth-context"
import { askedToday, markAsked, nextQuestion, profileStrength, type ProfileQuestion } from "@/lib/profile-questions"
import { cn } from "@/lib/utils"

/**
 * One profile question, as a card in the feed or a slide in Stories
 * (variant "story"). Tapping an answer saves it and re-ranks the feed; at most
 * one question a day. Nothing for guests or when the profile is complete.
 */
export function ProfileQuestionCard({ variant = "feed", onDone }: { variant?: "feed" | "story"; onDone?: () => void }) {
  const { user, profile, refreshUser } = useAuth()
  const [question, setQuestion] = useState<ProfileQuestion | null>(null)
  const [text, setText] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user || askedToday()) return setQuestion(null)
    setQuestion(nextQuestion(profile))
    // Only on mount / sign-in: answering hides the card, it does not chain the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id])

  if (!question) return null

  const answer = async (value: string) => {
    if (!value.trim() || saving) return
    setSaving(true)
    try {
      await ApiClient.patchProfileFields(question.toFields(value))
      markAsked()
      toast.success(`Saved. ${question.gain}.`)
      setQuestion(null)
      onDone?.()
      void refreshUser()
    } catch {
      toast.error("Could not save that. Try again in a moment.")
    } finally {
      setSaving(false)
    }
  }

  const notNow = () => {
    markAsked()
    setQuestion(null)
    onDone?.()
  }

  const story = variant === "story"
  return (
    <section
      aria-label="Quick profile question"
      className={cn(
        "relative rounded-[1.25rem] bg-up-navy p-4 text-up-on-navy dark:bg-up-lead",
        story && "mx-5 w-auto rounded-3xl p-6 shadow-up-pop",
      )}
    >
      <button type="button" aria-label="Not now" onClick={notNow} className="absolute right-3 top-3 rounded-full p-1 text-up-on-navy/70 hover:text-up-on-navy">
        <RiCloseLine className="h-5 w-5" />
      </button>
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-up-lime">
        <RiSparkling2Line className="h-3.5 w-3.5" aria-hidden /> Profile {profileStrength(profile)}% · {question.gain}
      </p>
      <h3 className={cn("pr-6 font-bold leading-snug", story ? "text-[22px]" : "text-[15px]")}>{question.prompt}</h3>
      {question.options ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {question.options.map((o) => (
            <button
              key={o.value}
              type="button"
              disabled={saving}
              onClick={() => void answer(o.value)}
              className="rounded-full bg-white/12 px-3.5 py-2 text-[13px] font-bold transition-colors hover:bg-up-orange disabled:opacity-60"
            >
              {o.label}
            </button>
          ))}
        </div>
      ) : (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void answer(text)
          }}
        >
          <input
            type={question.input?.type}
            inputMode={question.input?.type === "tel" ? "tel" : undefined}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={question.input?.placeholder}
            className="min-w-0 flex-1 rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-up-navy outline-none"
          />
          <button type="submit" disabled={saving || !text.trim()} className="rounded-full bg-up-orange px-4 py-2 text-[13px] font-extrabold text-white disabled:opacity-60">
            Save
          </button>
        </form>
      )}
    </section>
  )
}

/** "Your profile: 40%" strip with a ring; links to the profile. Hidden at 100%. */
export function ProfileStrengthStrip({ className }: { className?: string }) {
  const { user, profile } = useAuth()
  if (!user || !profile) return null
  const pct = profileStrength(profile)
  if (pct >= 100) return null
  return (
    <a
      href={`/profile/${user._id}`}
      className={cn("flex items-center gap-3 rounded-[1.25rem] bg-card p-3 shadow-sm ring-1 ring-border/60 transition-colors hover:bg-up-fill", className)}
    >
      <span
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full"
        style={{ background: `conic-gradient(var(--up-orange, #FF6A00) ${pct}%, rgba(127,127,127,.2) 0)` }}
        aria-hidden
      >
        <span className="grid h-[34px] w-[34px] place-items-center rounded-full bg-card text-[11px] font-extrabold">{pct}%</span>
      </span>
      <span className="min-w-0">
        <span className="block text-[14px] font-bold text-foreground">Your profile: {pct}%</span>
        <span className="block text-[12px] text-muted-foreground">Each answer sharpens your matches</span>
      </span>
    </a>
  )
}
