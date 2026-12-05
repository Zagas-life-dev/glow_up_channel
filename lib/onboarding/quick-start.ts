/** The 30-second onboarding's answers and how they map onto profile fields. */

/** Goal tiles → the interest keys transformOnboardingData already maps. */
export const GOALS = [
  { id: 'scholarships', label: 'Scholarships', hint: 'Masters, PhD, undergrad', interests: ['scholarships-grants'] },
  { id: 'jobs', label: 'Jobs', hint: 'Full-time, remote', interests: ['jobs-career-opportunities'] },
  { id: 'internships', label: 'Internships', hint: 'Students + grads', interests: ['jobs-career-opportunities', 'training-workshops'] },
  { id: 'funding', label: 'Grants & funding', hint: 'Founders, creatives', interests: ['entrepreneurship-funding'] },
  { id: 'fellowships', label: 'Fellowships', hint: 'Leadership, research', interests: ['international-programs', 'research-opportunities'] },
  { id: 'events', label: 'Events', hint: 'Summits, meetups', interests: ['networking-events'] },
] as const

/** Stage chips → career stage keys. */
export const STAGES = [
  { id: 'student', label: 'Student', careerStage: 'student' },
  { id: 'graduate', label: 'Recent grad', careerStage: 'entry-level' },
  { id: 'working', label: 'Working', careerStage: 'mid-career' },
  { id: 'founder', label: 'Founder', careerStage: 'entry-level' },
] as const

export function interestsFor(goalIds: string[], stageId: string | null): string[] {
  const set = new Set<string>()
  for (const g of GOALS) if (goalIds.includes(g.id)) g.interests.forEach((i) => set.add(i))
  if (stageId === 'founder') set.add('entrepreneurship-funding')
  return [...set]
}
