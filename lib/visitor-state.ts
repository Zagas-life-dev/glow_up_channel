"use client"

/**
 * The four kinds of visitor (tracking list #13):
 *
 *   new            first visit this browser session: middleware.ts just gave
 *                  them a visitor id (session cookie `up_new`)
 *   returning      been here before, never signed in on this browser
 *   known          has signed in on this browser before, signed out now:
 *                  they get "Welcome back, log in" instead of "Sign up" (#14)
 *   member         signed in
 *
 * Read from first-party cookies only. No fingerprinting.
 */

import { useEffect, useState } from "react"

import { KNOWN_COOKIE, NEW_COOKIE, markKnownVisitor, readCookie } from "@/lib/attribution-cookies"
import { useNavAudience } from "@/hooks/use-nav-audience"

export type VisitorState = "new" | "returning" | "known" | "member"

export function visitorStateFor(signedIn: boolean): VisitorState {
  if (signedIn) return "member"
  if (readCookie(KNOWN_COOKIE) === "1") return "known"
  if (readCookie(NEW_COOKIE) === "1") return "new"
  return "returning"
}

export { markKnownVisitor }

/**
 * The current visitor state. Before mount it is null, because the server cannot
 * read these cookies' meaning the same way and a guess would flash the wrong
 * button; callers render their default ("Sign up") until it resolves.
 */
export function useVisitorState(): VisitorState | null {
  const { isMember } = useNavAudience()
  const [state, setState] = useState<VisitorState | null>(null)
  useEffect(() => {
    // Members signed in before this cookie existed get it on their next visit.
    if (isMember) markKnownVisitor()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(visitorStateFor(isMember))
  }, [isMember])
  return state
}

/** True for a signed-out visitor who has an account on this browser. */
export function useIsKnownVisitor(): boolean {
  return useVisitorState() === "known"
}
