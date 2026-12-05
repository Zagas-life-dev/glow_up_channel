/**
 * The rest of the profile, asked one question at a time after onboarding: as a
 * card in the feed and as a slide inside Stories. Each question says what the
 * answer unlocks, and is asked at most once a day ("Not now" waits a day too).
 * Answers go to PATCH /api/users/profile/fields, so nothing else is resent.
 */

import type { UserProfile } from "@/lib/api-client"

export type QuestionOption = { label: string; value: string }

export interface ProfileQuestion {
  id: string
  prompt: string
  gain: string
  /** Chips to tap; `input` questions show a text box instead. */
  options?: QuestionOption[]
  input?: { type: "tel" | "text"; placeholder: string }
  answered: (p: Partial<UserProfile> | null) => boolean
  /** The PATCH body for one answer. */
  toFields: (value: string) => Record<string, unknown>
}

const has = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim().length > 0 : !!v)

/** In asking order: what changes the feed most first. */
export const PROFILE_QUESTIONS: ProfileQuestion[] = [
  {
    id: "field",
    prompt: "Quick one: what are you studying or working in?",
    gain: "More listings for your field",
    options: ["Technology", "Engineering", "Business", "Health", "Law", "Arts & Media", "Education", "Agriculture", "Science"].map((v) => ({ label: v, value: v })),
    answered: (p) => has(p?.fieldOfStudy),
    toFields: (v) => ({ fieldOfStudy: v }),
  },
  {
    id: "level",
    prompt: "What's your education level?",
    gain: "Hides what you can't apply for",
    options: [
      { label: "Secondary school", value: "High School" },
      { label: "Undergraduate", value: "Undergraduate" },
      { label: "Graduate", value: "Graduate" },
      { label: "Professional", value: "Professional" },
    ],
    answered: (p) => has(p?.educationLevel),
    toFields: (v) => ({ educationLevel: v }),
  },
  {
    id: "skill",
    prompt: "Pick a skill you're good at",
    gain: "Job matches by skill",
    options: ["Excel", "Writing", "Design", "Python", "Sales", "Data analysis", "Public speaking", "Customer service"].map((v) => ({ label: v, value: v })),
    answered: (p) => has(p?.skills),
    toFields: (v) => ({ skills: [v] }),
  },
  {
    id: "goal",
    prompt: "What do you want most from UP?",
    gain: "Picks that match your goal",
    options: [
      { label: "A job", value: "Access to career opportunities" },
      { label: "New skills", value: "Skill development" },
      { label: "Funding for my idea", value: "Entrepreneurship support" },
      { label: "A mentor", value: "Mentorship & guidance" },
      { label: "My network", value: "Networking & professional connections" },
    ],
    answered: (p) => has(p?.aspirations),
    toFields: (v) => ({ aspirations: [v] }),
  },
  {
    id: "phone",
    prompt: "Your WhatsApp number, for deadline alerts",
    gain: "Reminders where you actually look",
    input: { type: "tel", placeholder: "+234 801 234 5678" },
    answered: (p) => has((p as { phoneNumber?: string } | null)?.phoneNumber),
    toFields: (v) => ({ phoneNumber: v.replace(/[^\d+]/g, "") }),
  },
  {
    id: "heard",
    prompt: "Last one: how did you find UP?",
    gain: "Helps us reach more people like you",
    options: [
      { label: "TikTok", value: "tiktok" },
      { label: "Instagram", value: "instagram" },
      { label: "WhatsApp", value: "whatsapp" },
      { label: "A friend", value: "word-of-mouth" },
      { label: "X", value: "x" },
      { label: "LinkedIn", value: "linkedin" },
      { label: "Google", value: "google" },
      { label: "School", value: "school" },
      { label: "Other", value: "other" },
    ],
    answered: (p) => has(p?.heardFrom?.source),
    toFields: (v) => ({ heardFrom: { source: v } }),
  },
]

const ASKED_KEY = "up-profile-q-asked-day"

const today = () => new Date().toISOString().slice(0, 10)

/** The next unanswered question, or null (all answered, or one was already asked today). */
export function nextQuestion(profile: Partial<UserProfile> | null, skipped: string[] = []): ProfileQuestion | null {
  if (!profile) return null
  return PROFILE_QUESTIONS.find((q) => !q.answered(profile) && !skipped.includes(q.id)) ?? null
}

export function askedToday(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) === today()
  } catch {
    return false
  }
}

/** Answered or "Not now": the next question waits for tomorrow. */
export function markAsked(): void {
  try {
    localStorage.setItem(ASKED_KEY, today())
  } catch {
    /* ignore */
  }
}

/** How full the profile is, 0-100, for the strength ring. */
export function profileStrength(profile: Partial<UserProfile> | null): number {
  if (!profile) return 0
  // Counted from these questions, not the backend's completionPercentage: that one
  // still weighs the state/province, which onboarding no longer asks.
  const base = has(profile.country) ? 1 : 0
  const answered = PROFILE_QUESTIONS.filter((q) => q.answered(profile)).length
  return Math.round(((base + answered) / (PROFILE_QUESTIONS.length + 1)) * 100)
}
