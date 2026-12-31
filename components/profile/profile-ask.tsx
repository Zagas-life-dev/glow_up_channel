"use client"

/**
 * What is missing from your profile, one question at a time. Replaces the
 * "Your profile is incomplete" panel. Rules in lib/profile/asks.ts.
 */

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { RiArrowRightLine, RiCheckLine } from "react-icons/ri"
import { toast } from "sonner"
import { openAsks, rememberSkip, saveAsk, skippedToday, typedAnswer } from "@/lib/profile/asks"
import type { ProfileData } from "@/lib/profile/view"
import { cn } from "@/lib/utils"

const LOUD = "inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-up-orange px-5 text-[14.5px] font-bold text-[#0B1233] transition-transform active:scale-[0.98] disabled:opacity-45"
const FIELD = "w-full rounded-up-md border border-border bg-page px-4 text-[16px] font-semibold text-foreground outline-none placeholder:font-medium placeholder:text-muted-foreground focus:border-up-orange"

export function ProfileAskCard({
  profile,
  onAnswer,
  className,
}: {
  profile: ProfileData
  /** The profile with the new answer in it. */
  onAnswer: (next: ProfileData) => void
  className?: string
}) {
  const [skipped, setSkipped] = useState<string[] | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [text, setText] = useState("")
  const [saving, setSaving] = useState(false)
  const [answered, setAnswered] = useState(0)
  const [passed, setPassed] = useState(0)
  // Read after mount: what was skipped today is kept on this device.
  useEffect(() => setSkipped(skippedToday()), [])

  const open = useMemo(() => (skipped ? openAsks(profile, skipped) : []), [profile, skipped])
  if (!skipped) return null
  const ask = open[0]
  if (!ask) {
    return answered > 0 ? (
      <p role="status" className={cn("flex items-center gap-2.5 rounded-up-xl bg-[#D6FF3F] px-4 py-4 text-[15px] font-bold text-[#0B1233]", className)}>
        <RiCheckLine className="h-5 w-5 shrink-0" aria-hidden />
        Done. UP knows you better now.
      </p>
    ) : null
  }

  const at = answered + passed + 1
  const typing = ask.kind === "text" || ask.kind === "long" || ask.kind === "tel"
  const typed = typing ? typedAnswer(ask, text) : null
  const answer = typing ? (typed ? [typed] : []) : picked
  const clear = () => {
    setPicked([])
    setText("")
  }
  const pick = (value: string) =>
    setPicked((was) => (ask.kind === "one" ? [value] : was.includes(value) ? was.filter((v) => v !== value) : [...was, value]))
  const save = async () => {
    if (saving || answer.length === 0) return
    setSaving(true)
    try {
      await saveAsk(ask, answer)
      setAnswered((n) => n + 1)
      clear()
      onAnswer(ask.apply(profile, answer))
    } catch {
      toast.error("Could not save that. Try again in a moment.")
    } finally {
      setSaving(false)
    }
  }
  const skip = () => {
    rememberSkip(ask.id)
    setPassed((n) => n + 1)
    clear()
    setSkipped([...skipped, ask.id])
  }

  return (
    <section aria-label="Finish your profile" className={cn("rounded-up-xl border-[1.5px] border-up-orange bg-card p-4 md:p-5", className)}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[17px] font-bold leading-snug text-foreground">{ask.title}</h2>
          <span className="shrink-0 text-[13px] font-bold tabular-nums text-muted-foreground">
            {at} of {at - 1 + open.length}
          </span>
        </div>
        <p className="mb-3 mt-1 text-[14px] text-muted-foreground">{ask.line}</p>
        {ask.options ? (
          <div className="flex flex-wrap gap-[7px]" role="group" aria-label={ask.title}>
            {ask.options.map(({ label, value }) => (
              <button
                key={value}
                type="button"
                aria-pressed={picked.includes(value)}
                onClick={() => pick(value)}
                className={cn(
                  "min-h-11 rounded-full px-[15px] py-2 text-left text-[14px] font-bold leading-tight transition-colors",
                  picked.includes(value) ? "bg-[#D6FF3F] text-[#0B1233]" : "bg-up-fill text-foreground hover:bg-up-orange-tint",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {ask.kind === "long" ? (
          <textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={ask.max} rows={3} placeholder={ask.placeholder} aria-label={ask.title} className={cn(FIELD, "block resize-none py-3")} />
        ) : typing ? (
          <input
            type={ask.kind === "tel" ? "tel" : "text"}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={ask.max}
            placeholder={ask.placeholder}
            aria-label={ask.title}
            className={cn(FIELD, "h-12")}
          />
        ) : null}
        <div className="mt-3.5 flex gap-2">
          {ask.kind === "settings" ? (
            <Link href="/profile/settings?tab=background" className={LOUD}>
              Add it
              <RiArrowRightLine className="h-[18px] w-[18px]" aria-hidden />
            </Link>
          ) : (
            <button type="submit" disabled={saving || answer.length === 0} className={LOUD}>
              {saving ? "Saving…" : "Save"}
            </button>
          )}
          <button type="button" onClick={skip} disabled={saving} className="min-h-[46px] rounded-full bg-up-fill px-5 text-[14.5px] font-bold text-foreground hover:bg-up-orange-tint">
            Skip
          </button>
        </div>
      </form>
    </section>
  )
}
