/**
 * Recent searches, kept on this device only (localStorage), newest first.
 * Nothing is sent anywhere. The search page records a search once it settles
 * with results, and the Discover view offers them back as one-tap chips.
 */

const KEY = "up-recent-searches-v1"
const MAX = 8

export function readRecentSearches(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    return Array.isArray(parsed) ? parsed.filter((q): q is string => typeof q === "string").slice(0, MAX) : []
  } catch {
    return []
  }
}

export function recordRecentSearch(query: string): void {
  const q = query.trim().replace(/\s+/g, " ")
  if (q.length < 2 || q.length > 80) return
  try {
    const rest = readRecentSearches().filter((item) => item.toLowerCase() !== q.toLowerCase())
    localStorage.setItem(KEY, JSON.stringify([q, ...rest].slice(0, MAX)))
  } catch {
    // Storage blocked: recent searches simply do not appear.
  }
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}
