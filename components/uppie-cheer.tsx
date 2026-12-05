"use client"

import { useEffect, useState } from "react"
import { UppieSays } from "@/components/uppie-says"

const LINES = {
  signup: [
    "Hey! I'm Uppie 👋 Let's get you UP.",
    "Scholarships, jobs, events... I'll find the ones made for you.",
    "10,000+ people already got moving. You're next!",
    "Takes 30 seconds. Then I start hunting for you 🔎",
    "Your next big yes could be in here. Let's go!",
  ],
  login: [
    "Welcome back! 👋",
    "New picks landed while you were away.",
    "Let's keep that streak going 🔥",
  ],
} as const

/**
 * Uppie cheering someone through sign-up or log-in: a short line that changes
 * every few seconds so the page feels alive, not like a form.
 */
export function UppieCheer({ mode, className }: { mode: keyof typeof LINES; className?: string }) {
  const lines = LINES[mode]
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => setI((n) => (n + 1) % lines.length), 3800)
    return () => window.clearInterval(t)
  }, [lines.length])
  return (
    <UppieSays size="sm" className={className} bubbleClassName="min-h-[52px]">
      <span key={i} className="block duration-300 animate-in fade-in-0">
        {lines[i]}
      </span>
    </UppieSays>
  )
}
