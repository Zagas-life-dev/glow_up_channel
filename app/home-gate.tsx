"use client"

import dynamic from "next/dynamic"
import { useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import LandingPage from "@/components/landing/landing-page"
import { HOME_SESSION_ATTR } from "@/lib/home-session"
import type { LandingData } from "@/lib/landing/build"

/**
 * The signed-in feed, loaded only for readers who will see it. It pulls in the
 * ranking stack (lib/nlp, lib/ranking and the 196 KB taxonomy JSON, ~115 KB of JS
 * decoded). Imported statically, every signed-out visitor on "/" downloaded and
 * parsed it just to be shown the marketing page.
 */
const loadFeed = () => import("./home-client")
const HomeFeed = dynamic(loadFeed, { ssr: false, loading: () => <div className="min-h-screen" /> })

function hasStoredSession(): boolean {
  try {
    return Boolean(window.localStorage.getItem("accessToken"))
  } catch {
    return false
  }
}

export default function HomeGate({ landing }: { landing: LandingData | null }) {
  const { isAuthenticated, isLoading } = useAuth()

  // A stored token means the feed is coming: start its download while auth settles.
  useEffect(() => {
    if (hasStoredSession()) void loadFeed()
  }, [])

  // Signed out after all (expired token, or a sign-out): show the landing.
  useEffect(() => {
    if (!isLoading && !isAuthenticated) document.documentElement.removeAttribute(HOME_SESSION_ATTR)
  }, [isLoading, isAuthenticated])

  if (!isLoading && isAuthenticated) return <HomeFeed />
  // The landing renders on the server and while auth settles, so a signed-out visitor
  // (most of the loads on "/") sees it in the first HTML rather than after the JS:
  // p75 LCP was 5.9 s while this returned an empty div until auth resolved.
  return (
    <div className="home-landing min-h-screen">
      <LandingPage data={landing} />
    </div>
  )
}
