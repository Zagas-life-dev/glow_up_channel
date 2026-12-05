/**
 * The member's progress (GET /api/progress): weekly apply goal, streak with
 * freezes, level, month stats and wins. Backend: progressService.
 */

import ApiClient from "@/lib/api-client"

const API = process.env.NEXT_PUBLIC_BACKEND_URL

export interface ProgressWeek {
  start: string
  count: number
  hit: boolean
  frozen: boolean
}

export interface Progress {
  goal: number
  goals: number[]
  thisWeek: number
  daysLeftInWeek: number
  streak: number
  freezesLeft: number
  weeks: ProgressWeek[]
  level: { level: number; name: string; applies: number; next: { level: number; name: string; at: number; toGo: number } | null }
  month: { applied: number; submitted: number; won: number }
  totals: { applied: number; submitted: number; won: number }
  wins: { id: string; title: string; provider: string | null; kind: string; url: string | null; at: string | null }[]
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await ApiClient.makeAuthenticatedRequest(`${API}${path}`, init)
  const json = await res.json()
  if (!res.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as T
}

export const fetchProgress = () => call<Progress>("/api/progress")

export const setWeeklyGoal = (goal: number) =>
  call<Progress>("/api/progress/goal", { method: "PUT", body: JSON.stringify({ goal }) })

export type LuckyDrop = { won: false } | { won: true; gift: { id: string; title: string; description: string | null; image: string | null } }

export const rollLuckyDrop = (contentId: string) =>
  call<LuckyDrop>("/api/progress/lucky-drop", { method: "POST", body: JSON.stringify({ contentId }) })

const LEVEL_KEY = "up-last-level"

/** The level reached since this device last looked, or null. Remembers the new one. */
export function newLevelSince(level: number): number | null {
  try {
    const before = parseInt(localStorage.getItem(LEVEL_KEY) || "0", 10) || 0
    localStorage.setItem(LEVEL_KEY, String(level))
    return before > 0 && level > before ? level : null
  } catch {
    return null
  }
}
