/**
 * Anonymous visitor ID: get or create a UUID for tracking (public feed requests,
 * share attribution, merge on signup).
 *
 * Kept in two places that back each other up: a first-party cookie (`up_vid`,
 * which middleware.ts also sets, so the server sees it on the first request) and
 * localStorage. An id already in localStorage wins, because earlier anonymous
 * activity is filed under it.
 */

import { VISITOR_COOKIE, VISITOR_MAX_AGE_S, deleteCookie, readCookie, writeCookie } from '@/lib/attribution-cookies';

const STORAGE_KEY = 'glowup-anon-id';

function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Get existing anon ID from localStorage or create, store, and return a new one.
 */
export function getOrCreateAnonId(): string {
  if (typeof window === 'undefined') return '';
  const fromCookie = readCookie(VISITOR_COOKIE);
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the cookie alone carries the id.
  }
  const id = stored?.trim() || fromCookie?.trim() || generateId();
  if (id !== stored) {
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore
    }
  }
  if (id !== fromCookie) writeCookie(VISITOR_COOKIE, id, VISITOR_MAX_AGE_S);
  return id;
}

/**
 * Clear the anon ID (e.g. after successful signup): its activity now belongs to
 * the account, so later anonymous activity starts a new id.
 */
export function clearAnonId(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  deleteCookie(VISITOR_COOKIE);
}
