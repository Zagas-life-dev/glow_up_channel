/**
 * The member's progress (GET /api/progress): weekly apply goal and level.
 * Backend: progressService.
 */

import ApiClient from "@/lib/api-client"

const API = process.env.NEXT_PUBLIC_BACKEND_URL

export interface Progress {
  goal: number
  goals: number[]
  thisWeek: number
  daysLeftInWeek: number
  level: { level: number; name: string; applies: number; next: { level: number; name: string; at: number; toGo: number } | null }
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
