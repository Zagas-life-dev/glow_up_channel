/**
 * One-question survey results for admins (tracking list #45). Mirrors `overview()`
 * in `latest-glowup-channel/src/services/surveyAnalyticsService.js`.
 */

import ApiClient from "@/lib/api-client"
import { SURVEYS } from "@/lib/surveys"
import type { SurveyId } from "@/lib/traffic"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL

export interface SurveyReport {
  days: number
  surveys: {
    survey: SurveyId
    shown: number
    answered: number
    dismissed: number
    responseRate: number | null
    answers: { answer: string; count: number; share: number | null }[]
  }[]
  troubleListings: {
    contentType: string
    contentId: string
    title: string
    answers: number
    trouble: number
    hard: number
    couldnt: number
    troubleShare: number | null
  }[]
}

export async function fetchSurveyReport(days = 30): Promise<SurveyReport> {
  const response = await ApiClient.makeAuthenticatedRequest(`${API_BASE_URL}/api/analytics/surveys?days=${days}`)
  const json = await response.json()
  if (!response.ok || !json?.success) throw new Error(json?.message || "Request failed")
  return json.data as SurveyReport
}

export const surveyQuestion = (id: SurveyId) => SURVEYS[id]?.question ?? id
export const answerLabel = (id: SurveyId, answer: string) => SURVEYS[id]?.options.find((o) => o.id === answer)?.label ?? answer
export const SURVEY_WHO: Record<SurveyId, string> = {
  apply_ease: "Members who said they applied",
  apply_blocker: "Members who started but did not finish",
  guest_applied: "Visitors not signed in, back from an apply link",
}
