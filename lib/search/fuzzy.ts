/**
 * Forgiving search: typo fixes, similar words and relevance, all in the
 * browser so it answers on the keystroke.
 *
 * How a query travels:
 *
 *   1. Each word is checked against a vocabulary — the words live titles are
 *      made of (from `/api/search/categories`), plus every English label and
 *      alias in the taxonomy and the browse categories. A word that is not in
 *      it is corrected to the closest one that is (edit distance, swaps count
 *      as one edit), most-used word winning a tie: "scholarhsip" → "scholarship",
 *      "lagso" → "lagos", "enterprenuer" → "entrepreneur".
 *   2. Each word gains its similar words: the other one-word names of the same
 *      taxonomy tag ("vacancy" ↔ "job", "bursary" ↔ "scholarship") and a short
 *      hand list. Plurals fold to their stem.
 *   3. The words go to the list APIs as "word|fix|synonym" groups. The backend
 *      matches any alternative of a group and still needs every group to match,
 *      so a two-word search stays a two-word search.
 *   4. Results are ranked by `relevance`, which scores title, tags and body
 *      with the same forgiveness, instead of by date.
 */

import TAXONOMY_JSON from "@/lib/taxonomy/taxonomy.json"
import { CATEGORIES, type Category } from "@/lib/categories"

// ---------------------------------------------------------------------------
// Text helpers

const STOP = new Set(
  "a an and are as at be by for from how in into is it its of on or our the this that to up us we with you your all new get apply via".split(
    " ",
  ),
)

export function normalizeWord(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "")
}

/** Lowercase words, accents and punctuation dropped. Keeps stopwords. */
export function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/** A light English stem: plurals and common endings, never below 3 letters. */
export function stemWord(word: string): string {
  let w = word
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y"
  if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1)
  return w
}

/**
 * Damerau–Levenshtein distance (optimal string alignment), giving up once it
 * passes `max` — most vocabulary words are rejected after a row or two.
 */
export function editDistance(a: string, b: string, max = 3): number {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > max) return max + 1
  const n = b.length
  let prev2: number[] = []
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, prev2[j - 2] + 1)
      }
      cur.push(value)
      if (value < rowMin) rowMin = value
    }
    if (rowMin > max) return max + 1
    prev2 = prev
    prev = cur
  }
  return prev[n]
}

/** How many edits a word of this length may need and still be a typo. */
function allowedEdits(length: number): number {
  if (length <= 3) return 0
  if (length <= 5) return 1
  if (length <= 9) return 2
  return 3
}

// ---------------------------------------------------------------------------
// Vocabulary

type RawTag = { id: string; labels: Record<string, string>; aliases: Record<string, string[]> }
const TAGS = (TAXONOMY_JSON as unknown as { tags: RawTag[] }).tags

/** Hand-picked similar words the taxonomy does not already pair. */
const EXTRA_SYNONYMS: string[][] = [
  ["job", "jobs", "vacancy", "vacancies", "hiring"],
  ["scholarship", "bursary", "funded", "tuition"],
  ["internship", "intern", "siwes", "placement", "trainee"],
  ["conference", "summit", "convention"],
  ["course", "training", "class", "bootcamp", "programme", "program", "certification"],
  ["grant", "funding", "fund"],
  ["startup", "entrepreneur", "entrepreneurship", "founder", "founders"],
  ["tech", "technology"],
  ["developer", "coding", "programming", "programmer", "software"],
  ["remote", "online", "virtual", "wfh"],
  ["ai", "artificial", "machine", "ml"],
  ["design", "designer", "graphic"],
  ["marketing", "marketer", "advertising", "brand"],
  ["finance", "financial", "banking", "accounting", "accountant"],
  ["health", "medical", "healthcare", "nurse", "nursing"],
  ["teacher", "teaching", "tutor", "education"],
  ["volunteer", "volunteering", "ngo", "nonprofit"],
  ["writer", "writing", "content", "copywriting"],
  ["data", "analytics", "analyst"],
  ["women", "female", "woman", "girls"],
  ["youth", "young", "student", "students"],
  ["fellowship", "fellow"],
  ["competition", "contest", "challenge", "prize", "award"],
]

type VocabEntry = { word: string; freq: number }

export class Vocabulary {
  private entries = new Map<string, number>()
  private byFirst = new Map<string, VocabEntry[]>()
  private dirty = true

  add(word: string, freq = 1): void {
    const w = normalizeWord(word)
    if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w)) return
    this.entries.set(w, (this.entries.get(w) ?? 0) + freq)
    this.dirty = true
  }

  addText(text: string, freq = 1): void {
    for (const w of words(text)) this.add(w, freq)
  }

  has(word: string): boolean {
    return this.entries.has(word)
  }

  freq(word: string): number {
    return this.entries.get(word) ?? 0
  }

  get size(): number {
    return this.entries.size
  }

  /** Buckets by first letter, plus the second letter for swaps of the first two. */
  private index(): void {
    if (!this.dirty) return
    this.byFirst = new Map()
    for (const [word, freq] of this.entries) {
      const entry = { word, freq }
      for (const key of new Set([word[0], word[1]])) {
        if (!key) continue
        const list = this.byFirst.get(key) ?? []
        list.push(entry)
        this.byFirst.set(key, list)
      }
    }
    this.dirty = false
  }

  /**
   * The vocabulary word a typed word most likely meant, or null when it is
   * already a word, too short to judge, or nothing is close enough.
   */
  correct(word: string): string | null {
    const w = normalizeWord(word)
    if (!w || this.has(w) || this.has(stemWord(w))) return null
    const max = allowedEdits(w.length)
    if (max === 0) return null
    this.index()

    // A real typo almost always keeps the first or second letter.
    const pool = new Set<VocabEntry>()
    for (const key of [w[0], w[1]]) {
      for (const entry of this.byFirst.get(key) ?? []) pool.add(entry)
    }

    let best: VocabEntry | null = null
    let bestDistance = max + 1
    for (const entry of pool) {
      if (Math.abs(entry.word.length - w.length) > max) continue
      const d = editDistance(w, entry.word, Math.min(max, bestDistance))
      if (d < bestDistance || (d === bestDistance && best && entry.freq > best.freq)) {
        if (d <= max) {
          best = entry
          bestDistance = d
        }
      }
    }
    return best?.word ?? null
  }

  /** Words that start with what was typed, most used first — for autocomplete. */
  complete(prefix: string, limit = 5): string[] {
    const p = normalizeWord(prefix)
    if (p.length < 2) return []
    this.index()
    return (this.byFirst.get(p[0]) ?? [])
      .filter((entry) => entry.word.startsWith(p) && entry.word !== p)
      .sort((a, b) => b.freq - a.freq)
      .slice(0, limit)
      .map((entry) => entry.word)
  }
}

/** word → its similar words (single words only, 3+ letters). */
const SYNONYMS = new Map<string, Set<string>>()

function link(group: string[]): void {
  const clean = [...new Set(group.map(normalizeWord).filter((w) => w.length >= 3 && !STOP.has(w)))]
  if (clean.length < 2) return
  for (const w of clean) {
    const set = SYNONYMS.get(w) ?? new Set<string>()
    for (const other of clean) if (other !== w) set.add(other)
    SYNONYMS.set(w, set)
  }
}

const BASE_VOCAB = new Vocabulary()

for (const tag of TAGS) {
  const names = [tag.labels.en, ...(tag.aliases.en ?? [])].filter(Boolean)
  for (const name of names) BASE_VOCAB.addText(name, 2)
  // Only one-word names are synonyms of each other: "data entry" is not a
  // synonym of "data".
  link(names.filter((name) => !/\s/.test(name.trim())))
}
for (const category of CATEGORIES) {
  BASE_VOCAB.addText(category.label, 3)
  for (const keyword of category.keywords) BASE_VOCAB.addText(keyword, 3)
}
for (const group of EXTRA_SYNONYMS) {
  for (const w of group) BASE_VOCAB.add(w, 3)
  link(group)
}

let liveVocab: Vocabulary | null = null

/**
 * Adds the live title words. Called once the categories endpoint answers;
 * until then the taxonomy vocabulary alone does the correcting.
 */
export function loadLiveVocabulary(vocab: [string, number][]): void {
  const v = new Vocabulary()
  for (const [word, freq] of vocab) v.add(word, freq * 2)
  liveVocab = v
}

/** The combined vocabulary: live title words first, taxonomy as backup. */
function lookupCorrect(word: string): string | null {
  const w = normalizeWord(word)
  if (!w) return null
  if (liveVocab?.has(w) || BASE_VOCAB.has(w)) return null
  if (liveVocab?.has(stemWord(w)) || BASE_VOCAB.has(stemWord(w))) return null
  const live = liveVocab?.correct(w) ?? null
  const base = BASE_VOCAB.correct(w)
  if (live && base && live !== base) {
    // Whichever needs fewer edits; the title word wins a tie, as it is what
    // the listings actually say.
    return editDistance(w, base) < editDistance(w, live) ? base : live
  }
  return live ?? base
}

export function similarWords(word: string, limit = 4): string[] {
  const w = normalizeWord(word)
  const set = SYNONYMS.get(w) ?? SYNONYMS.get(stemWord(w))
  if (!set) return []
  return [...set].slice(0, limit)
}

export function autocomplete(prefix: string, limit = 5): string[] {
  const live = liveVocab?.complete(prefix, limit) ?? []
  if (live.length >= limit) return live
  return [...new Set([...live, ...BASE_VOCAB.complete(prefix, limit)])].slice(0, limit)
}

// ---------------------------------------------------------------------------
// Query understanding

export type UnderstoodQuery = {
  /** What was typed, trimmed. */
  raw: string
  /** The query with typos fixed, or null when nothing needed fixing. */
  corrected: string | null
  /** What to send as the list APIs' `search` param. */
  apiSearch: string
  /** Per word: what was typed, what it became, and the words searched for it. */
  terms: { typed: string; word: string; alternatives: string[] }[]
}

/**
 * Turns a typed query into the search the backend runs.
 *
 * Stopwords are dropped (unless the whole query is stopwords). Each remaining
 * word becomes "stem|fix|similar…" — at most 6 alternatives, shortest first so
 * the backend's substring match does the most work with the least.
 */
export function understandQuery(input: string, options: { synonyms?: boolean } = {}): UnderstoodQuery {
  const raw = input.trim()
  const typed = words(raw)
  const meaningful = typed.filter((w) => !STOP.has(w))
  const source = meaningful.length > 0 ? meaningful : typed

  let changed = false
  const terms = source.slice(0, 8).map((word) => {
    const fix = lookupCorrect(word)
    const chosen = fix ?? word
    if (fix) changed = true
    const alts = new Set<string>()
    const base = stemWord(chosen)
    alts.add(base.length >= 3 ? base : chosen)
    if (fix) alts.add(stemWord(word).length >= 3 ? stemWord(word) : word)
    if (options.synonyms !== false) {
      for (const similar of similarWords(chosen)) alts.add(stemWord(similar).length >= 3 ? stemWord(similar) : similar)
    }
    // Drop an alternative another one already contains: "intern" covers "internship".
    const list = [...alts].sort((a, b) => a.length - b.length)
    const kept = list.filter((alt, i) => !list.slice(0, i).some((shorter) => shorter.length >= 3 && alt.includes(shorter)))
    return { typed: word, word: chosen, alternatives: kept.slice(0, 6) }
  })

  const corrected = changed
    ? raw
        .split(/\s+/)
        .map((piece) => {
          const w = normalizeWord(piece)
          const term = terms.find((t) => t.typed === w)
          return term && term.word !== w ? term.word : piece
        })
        .join(" ")
    : null

  const apiSearch = terms.length > 0 ? terms.map((t) => t.alternatives.join("|")).join(" ") : raw
  return { raw, corrected, apiSearch, terms }
}

// ---------------------------------------------------------------------------
// Relevance

type Rankable = Record<string, unknown>

function fieldText(item: Rankable, keys: string[]): string {
  return keys
    .map((key) => {
      const value = key.split(".").reduce<unknown>((obj, part) => (obj && typeof obj === "object" ? (obj as Rankable)[part] : undefined), item)
      if (Array.isArray(value)) return value.filter((v) => typeof v === "string").join(" ")
      return typeof value === "string" ? value : ""
    })
    .join(" ")
}

function wordHit(term: { word: string; alternatives: string[] }, tokens: string[]): number {
  let best = 0
  for (const token of tokens) {
    if (token === term.word) return 1
    for (const alt of [term.word, ...term.alternatives]) {
      if (token === alt) best = Math.max(best, 0.95)
      else if (alt.length >= 3 && token.startsWith(alt)) best = Math.max(best, 0.85)
      else if (alt.length >= 4 && token.includes(alt)) best = Math.max(best, 0.6)
    }
    if (best < 0.7 && term.word.length >= 5 && Math.abs(token.length - term.word.length) <= 2) {
      // Cap the search at the edits allowed: past the cap editDistance returns
      // cap + 1, which a looser allowance would count as a near match.
      const allowed = Math.min(2, allowedEdits(term.word.length))
      const d = editDistance(token, term.word, allowed)
      if (d <= allowed) best = Math.max(best, 0.75 - d * 0.1)
    }
  }
  return best
}

/**
 * 0–100: how well one listing answers the query. Title counts most, then the
 * official tags, then organiser and place, then the body. A title that is
 * the query, or starts with it, scores near the top — that is the "I typed
 * the name of the thing" case `similarTo` keys on.
 */
export function relevance(item: Rankable, query: UnderstoodQuery): number {
  if (query.terms.length === 0) return 0
  const title = String(item.title ?? "")
  const titleNorm = words(title).join(" ")
  const asked = (query.corrected ?? query.raw).toLowerCase().trim()
  const askedNorm = words(asked).join(" ")

  let phrase = 0
  if (askedNorm && titleNorm === askedNorm) phrase = 40
  else if (askedNorm && titleNorm.startsWith(askedNorm)) phrase = 30
  else if (askedNorm.length >= 4 && titleNorm.includes(askedNorm)) phrase = 22

  const titleTokens = words(title)
  const tagTokens = words(fieldText(item, ["canonicalTags", "tags", "category", "type", "eventType", "jobType"]).replace(/[:-]/g, " "))
  const metaTokens = words(fieldText(item, ["company", "organizer", "organization", "provider", "location.city", "location.country"]))
  const bodyTokens = words(String(item.description ?? "").slice(0, 1500))

  let sum = 0
  for (const term of query.terms) {
    const t = wordHit(term, titleTokens)
    const g = wordHit(term, tagTokens)
    const m = wordHit(term, metaTokens)
    const b = wordHit(term, bodyTokens)
    sum += Math.max(t * 1, g * 0.7, m * 0.6, b * 0.45)
  }
  const coverage = sum / query.terms.length // 0..1
  return Math.min(100, Math.round(phrase + coverage * 60))
}

/**
 * Orders results by relevance, newest first on a tie. Stable for equal
 * scores, so a page already on screen keeps its order when re-ranked alone.
 */
export function rankByRelevance<T extends Rankable>(items: T[], query: UnderstoodQuery): T[] {
  if (query.terms.length === 0) return items
  return items
    .map((item, index) => ({
      item,
      index,
      score: relevance(item, query),
      time: new Date(String(item.createdAt ?? 0)).getTime() || 0,
    }))
    .sort((a, b) => b.score - a.score || b.time - a.time || a.index - b.index)
    .map((entry) => entry.item)
}

// ---------------------------------------------------------------------------
// Categories search (the picker's own box)

/**
 * Categories matching what was typed in the picker, best first. Instant and
 * local: label words, then keywords, then near-misses, so "enterprenur",
 * "coding" and "scholarhip" all land on the right chip.
 */
export function searchCategories<T extends { category: Category }>(rows: T[], input: string): T[] {
  const typed = words(input).filter((w) => !STOP.has(w))
  if (typed.length === 0) return rows
  const scored = rows.map((row, index) => {
    const label = words(row.category.label)
    const keywords = row.category.keywords.flatMap((k) => words(k))
    const tagWords = row.category.tags.flatMap((tag) => words(tag.split(":")[1] ?? ""))
    let score = 0
    for (const raw of typed) {
      const w = lookupCorrect(raw) ?? raw
      const stem = stemWord(w)
      let best = 0
      for (const token of label) {
        if (token === w || token === stem) best = Math.max(best, 10)
        else if (token.startsWith(stem) || token.startsWith(w)) best = Math.max(best, 8)
      }
      for (const token of [...keywords, ...tagWords]) {
        if (token === w || token === stem) best = Math.max(best, 7)
        else if (w.length >= 3 && token.startsWith(w)) best = Math.max(best, 5)
      }
      if (best === 0) {
        for (const token of [...label, ...keywords]) {
          if (token.length < 4) continue
          const allowed = Math.min(2, allowedEdits(token.length))
          const d = editDistance(raw, token, allowed)
          if (d <= allowed) best = Math.max(best, 4 - d)
        }
      }
      if (best === 0) {
        for (const similar of similarWords(w)) {
          if ([...label, ...keywords].includes(similar)) best = Math.max(best, 3)
        }
      }
      score += best
    }
    return { row, index, score }
  })
  // Keep the clear matches only: anything under half the best score is a
  // stretch (a shared similar word), and a wall of chips hides the answer.
  const top = Math.max(0, ...scored.map((entry) => entry.score))
  return scored
    .filter((entry) => entry.score > 0 && entry.score >= top * 0.5)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.row)
}

// ---------------------------------------------------------------------------
// Similar listings

function tagSet(item: Rankable): Set<string> {
  const tags = item.canonicalTags
  return new Set(Array.isArray(tags) ? tags.filter((t): t is string => typeof t === "string") : [])
}

/**
 * How alike two listings are, 0–1: shared official tags (the industry and
 * skill ones weigh most), then shared title words.
 */
export function listingSimilarity(a: Rankable, b: Rankable): number {
  const ta = tagSet(a)
  const tb = tagSet(b)
  let shared = 0
  let total = 0
  for (const tag of new Set([...ta, ...tb])) {
    const weight = /^(industry|skill|format):/.test(tag) ? 2 : /^type:/.test(tag) ? 1 : 0.5
    total += weight
    if (ta.has(tag) && tb.has(tag)) shared += weight
  }
  const tagScore = total > 0 ? shared / total : 0
  const wa = new Set(words(String(a.title ?? "")).filter((w) => w.length > 3 && !STOP.has(w)).map(stemWord))
  const wb = new Set(words(String(b.title ?? "")).filter((w) => w.length > 3 && !STOP.has(w)).map(stemWord))
  let common = 0
  for (const w of wa) if (wb.has(w)) common++
  const titleScore = wa.size && wb.size ? common / Math.min(wa.size, wb.size) : 0
  return tagScore * 0.7 + titleScore * 0.3
}

/** The tags worth fetching neighbours by: industry, skill and format first. */
export function similarityTags(item: Rankable, limit = 4): string[] {
  const tags = [...tagSet(item)]
  const rank = (tag: string) => (/^skill:/.test(tag) ? 0 : /^(industry|format):/.test(tag) ? 1 : /^community:/.test(tag) ? 2 : 3)
  return tags.filter((t) => !/^(type:job|type:event|work:|level:)/.test(t)).sort((a, b) => rank(a) - rank(b)).slice(0, limit)
}
