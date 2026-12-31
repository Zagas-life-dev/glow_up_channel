/**
 * "Show me [scholarships] for [students] [in Nigeria]", the landing page's sentence.
 *
 * The server counts every possible sentence once (lib/landing/build.ts) and sends the
 * counts as one flat list, so picking a word changes every number without waiting.
 * Shared by the server and the browser: words and arithmetic only, no listings.
 */

/** Which option each blank is on. 0 is always "any". */
export type Pick3 = [what: number, who: number, where: number]

export const WHAT = ["everything", "scholarships", "jobs", "internships", "grants", "fellowships", "competitions", "events", "free guides"] as const
export const WHO = ["anyone", "students", "graduates", "founders", "women", "researchers", "creatives", "tech people"] as const
export const WHERE = ["anywhere", "in Nigeria", "in Kenya", "in Ghana", "in South Africa"] as const
export const BLANKS = [WHAT, WHO, WHERE] as const

export const SENTENCES = WHAT.length * WHO.length * WHERE.length

export function indexOf([what, who, where]: Pick3): number {
  return (what * WHO.length + who) * WHERE.length + where
}

/** Reads "1.2.0" back into a sentence, or null for anything else. */
export function parsePick(text: string | null): Pick3 | null {
  const parts = (text ?? "").split(".")
  if (parts.length !== 3) return null
  const pick = parts.map((part) => (/^\d{1,2}$/.test(part) ? Number(part) : -1))
  return pick.every((n, i) => n >= 0 && n < BLANKS[i].length) ? (pick as Pick3) : null
}

/** The sentence with every blank after `blank` set to "any". */
const upTo = (pick: Pick3, blank: number, option: number): Pick3 => pick.map((n, i) => (i < blank ? n : i === blank ? option : 0)) as Pick3

/**
 * The choices for one blank, with how many listings each leaves. Top down: a blank is
 * narrowed by the ones before it and never by the ones after it.
 */
export function optionsFor(counts: number[], pick: Pick3, blank: number): { option: number; label: string; count: number }[] {
  return BLANKS[blank]
    .map((label, option) => ({ option, label: label as string, count: counts[indexOf(upTo(pick, blank, option))] ?? 0 }))
    .filter((row) => row.count > 0)
}

/** Fill one blank. Later blanks stay, unless the new choice leaves them with nothing. */
export function fill(counts: number[], pick: Pick3, blank: number, option: number): Pick3 {
  const next = pick.map((n, i) => (i === blank ? option : n)) as Pick3
  for (let i = blank + 1; i < 3; i++) if (next[i] && !counts[indexOf(upTo(next, i, next[i]))]) next[i] = 0
  return next
}
