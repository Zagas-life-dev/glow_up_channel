/**
 * What is still missing from a profile, asked one quick question at a time on the
 * profile page. (The feed and Stories ask from lib/profile-questions, one a day.)
 */

import ApiClient from "@/lib/api-client"
import { PROFILE_QUESTIONS, type QuestionOption } from "@/lib/profile-questions"
import { CAREER_STAGES, INDUSTRY_SECTORS, INTERESTS } from "@/lib/profile/options"
import { skillsOf, type ProfileData, type ProfileOnboarding } from "@/lib/profile/view"

export type ProfileAsk = {
  id: string
  title: string
  line: string
  missing: (profile: ProfileData) => boolean
  /** How it is answered: pick one, pick any, type it, or go and fill it in. */
  kind: "one" | "many" | "text" | "long" | "tel" | "settings"
  options?: QuestionOption[]
  placeholder?: string
  max?: number
  /** The profile with the answer in it. */
  apply: (profile: ProfileData, answer: string[]) => ProfileData
}

const optionsOf = (id: string) => PROFILE_QUESTIONS.find((question) => question.id === id)?.options ?? []
const same = (values: string[]): QuestionOption[] => values.map((value) => ({ label: value, value }))
const about = (profile: ProfileData, fields: ProfileOnboarding): ProfileData => ({ ...profile, onboarding: { ...profile.onboarding, ...fields } })

/** In asking order: what changes the feed most first. */
export const PROFILE_ASKS: ProfileAsk[] = [
  {
    id: "firstName",
    title: "What should we call you?",
    line: "Your first name goes on your card.",
    kind: "text",
    placeholder: "First name",
    max: 50,
    missing: (p) => !p.firstName,
    apply: (p, [firstName]) => ({ ...p, firstName }),
  },
  {
    id: "aspirations",
    title: "What are you looking for?",
    line: "Pick any. Your feed uses it straight away.",
    kind: "many",
    options: optionsOf("goal"),
    missing: (p) => !p.onboarding?.aspirations?.length,
    apply: (p, aspirations) => about(p, { aspirations }),
  },
  {
    id: "skills",
    title: "What can you do?",
    line: "Pick a few. Jobs use this to match you.",
    kind: "many",
    options: optionsOf("skill"),
    missing: (p) => skillsOf(p).length === 0,
    apply: (p, onboardingSkills) => about(p, { onboardingSkills }),
  },
  {
    id: "interests",
    title: "What should we show you more of?",
    line: "Pick any.",
    kind: "many",
    options: same(INTERESTS),
    missing: (p) => !p.onboarding?.interests?.length,
    apply: (p, interests) => about(p, { interests }),
  },
  {
    id: "industrySectors",
    title: "Which fields do you like?",
    line: "Pick any.",
    kind: "many",
    options: same(INDUSTRY_SECTORS),
    missing: (p) => !p.onboarding?.industrySectors?.length,
    apply: (p, industrySectors) => about(p, { industrySectors }),
  },
  {
    id: "careerStage",
    title: "Where are you in your career?",
    line: "Hides what is too junior or too senior for you.",
    kind: "one",
    options: same(CAREER_STAGES),
    missing: (p) => !p.onboarding?.careerStage,
    apply: (p, [careerStage]) => about(p, { careerStage }),
  },
  {
    id: "educationLevel",
    title: "What is your education level?",
    line: "Hides what you can't apply for.",
    kind: "one",
    options: optionsOf("level"),
    missing: (p) => !p.onboarding?.educationLevel,
    apply: (p, [educationLevel]) => about(p, { educationLevel }),
  },
  {
    id: "headline",
    title: "Say who you are in one line",
    line: "It goes under your name.",
    kind: "text",
    placeholder: "Aspiring data analyst",
    max: 100,
    missing: (p) => !p.headline,
    apply: (p, [headline]) => ({ ...p, headline }),
  },
  {
    id: "bio",
    title: "Tell people a bit about you",
    line: "Two short sentences are enough.",
    kind: "long",
    placeholder: "What you do, and what your lists are for",
    max: 500,
    missing: (p) => !p.bio,
    apply: (p, [bio]) => ({ ...p, bio }),
  },
  {
    id: "phoneNumber",
    title: "What is your WhatsApp number?",
    line: "For deadline alerts. It is not shown on this page.",
    kind: "tel",
    placeholder: "+234 801 234 5678",
    max: 30,
    missing: (p) => !p.phoneNumber,
    apply: (p, [phoneNumber]) => ({ ...p, phoneNumber }),
  },
  {
    id: "location",
    title: "Where do you live?",
    line: "Your country and state put local listings first.",
    kind: "settings",
    missing: (p) => !p.onboarding?.country || !p.onboarding?.province,
    apply: (p) => p,
  },
]

export const openAsks = (profile: ProfileData, skipped: string[] = []) => PROFILE_ASKS.filter((ask) => ask.missing(profile) && !skipped.includes(ask.id))

/** Kept on the member's own record rather than in their onboarding answers. */
const ON_USER = new Set(["firstName", "headline", "bio"])

/** Save one answer and nothing else. Throws if it was not saved. */
export async function saveAsk(ask: ProfileAsk, answer: string[]): Promise<void> {
  if (ON_USER.has(ask.id)) {
    const response = await ApiClient.makeAuthenticatedRequest(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/profile`, {
      method: "PUT",
      body: JSON.stringify({ [ask.id]: answer[0] }),
    })
    const json = (await response.json().catch(() => null)) as { success?: boolean; message?: string } | null
    if (!response.ok || !json?.success) throw new Error(json?.message || "Could not save that")
    return
  }
  await ApiClient.patchProfileFields({ [ask.id]: ask.kind === "many" ? answer : answer[0] })
}

/** What was typed, tidied. Null when it is not an answer yet. */
export function typedAnswer(ask: ProfileAsk, text: string): string | null {
  if (ask.kind === "tel") {
    const digits = text.replace(/[^\d+]/g, "")
    return digits.replace(/\D/g, "").length >= 7 ? digits : null
  }
  return text.trim() || null
}

// ---- "Skip" waits until tomorrow, the same as the question in the feed.
const SKIPPED_KEY = "up-profile-skipped"
const today = () => new Date().toISOString().slice(0, 10)

export function skippedToday(): string[] {
  try {
    const held = JSON.parse(localStorage.getItem(SKIPPED_KEY) ?? "null") as { day?: string; ids?: string[] } | null
    return held?.day === today() && Array.isArray(held.ids) ? held.ids : []
  } catch {
    return []
  }
}

export function rememberSkip(id: string): void {
  try {
    localStorage.setItem(SKIPPED_KEY, JSON.stringify({ day: today(), ids: [...new Set([...skippedToday(), id])] }))
  } catch {
    /* it will be asked again */
  }
}
