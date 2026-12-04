/**
 * Cookie names shared by middleware.ts (which sets them) and the page (which reads
 * them). Both are first-party and readable by the page; neither holds personal data.
 */

/** Anonymous visitor id. 400 days, the Chrome cap. lib/anon-id keeps a localStorage copy. */
export const VISITOR_COOKIE = 'up_vid'
export const VISITOR_MAX_AGE_S = 400 * 24 * 60 * 60

/** The first share code this visitor arrived through. Sent at signup as `shareCode`. */
export const REF_COOKIE = 'up_ref'
export const REF_MAX_AGE_S = 30 * 24 * 60 * 60

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  for (const part of document.cookie.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    if (part.slice(0, eq).trim() !== name) continue
    try {
      return decodeURIComponent(part.slice(eq + 1).trim())
    } catch {
      return part.slice(eq + 1).trim()
    }
  }
  return null
}

export function writeCookie(name: string, value: string, maxAgeS: number): void {
  if (typeof document === 'undefined') return
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeS}; samesite=lax`
}

export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return
  document.cookie = `${name}=; path=/; max-age=0; samesite=lax`
}
