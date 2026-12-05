"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useAuth } from "@/lib/auth-context"
import { VALUE_EVENT } from "@/lib/push-ask"
import { rollLuckyDrop } from "@/lib/progress"

/**
 * Lucky drop: after a member applies, the backend rolls (about 1 in 5, at most
 * one a day, fixed per listing and day so re-tapping cannot re-roll) and may hand
 * over a surprise gift. A variable reward for the one action that matters most.
 */
export default function LuckyDrop() {
  const { isAuthenticated } = useAuth()
  const router = useRouter()
  useEffect(() => {
    if (!isAuthenticated) return
    const onValue = (e: Event) => {
      const { kind, contentId } = ((e as CustomEvent).detail ?? {}) as { kind?: string; contentId?: string }
      if (kind !== "apply" || !contentId) return
      rollLuckyDrop(contentId)
        .then((r) => {
          if (!r.won) return
          void import("canvas-confetti")
            .then(({ default: c }) => c({ particleCount: 120, spread: 80, origin: { y: 0.3 }, colors: ["#FF6A00", "#D6FF3F", "#FBFAF7"], disableForReducedMotion: true }))
            .catch(() => {})
          toast("🎁 Lucky drop for applying!", {
            description: `You unlocked: ${r.gift.title}`,
            duration: 15000,
            action: { label: "Open it", onClick: () => router.push(`/gifts/${r.gift.id}`) },
          })
        })
        .catch(() => {})
    }
    window.addEventListener(VALUE_EVENT, onValue)
    return () => window.removeEventListener(VALUE_EVENT, onValue)
  }, [isAuthenticated, router])
  return null
}
