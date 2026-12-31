"use client"

import { ReactNode, useState, useEffect, Suspense } from 'react'
import { usePathname } from 'next/navigation'
import { usePage } from '@/contexts/page-context'
import { useAuth } from '@/lib/auth-context'
import AppSidebar from './app-sidebar'
import AppBottomNav from './app-bottom-nav'
import AppTopBar from './app-top-bar'
import PushPromptBanner from './push-prompt-banner'
import DigestPopup from './digest/digest-popup'
import StoryViewerHost from './stories/story-viewer-host'
import SignUpBetterExperiencePopup from './sign-up-better-experience-popup'
import PendingIntentRunner from './pending-intent-runner'
import PushAfterValue from './push-after-value'

interface AppLayoutProps {
  children: ReactNode
}

const SIDEBAR_WIDTH_EXPANDED = 280
const SIDEBAR_WIDTH_COLLAPSED = 72

export default function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname()
  const { hideNavbar, hideFooter } = usePage()
  const { isAuthenticated } = useAuth()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    setIsDesktop(mq.matches)
    const fn = () => setIsDesktop(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])

  const shouldShowNav = !hideNavbar && !hideFooter
  const isAuthPage = pathname?.startsWith('/login') || pathname?.startsWith('/signup') || 
                     pathname?.startsWith('/forgot-password') || pathname?.startsWith('/reset-password') ||
                     pathname?.startsWith('/verify-email') || pathname?.startsWith('/onboarding')

  /** /channels/[slug] thread or /channels/[slug]/details: full-height layout, bottom tab hidden elsewhere */
  const isChannelFullBleed =
    !!pathname &&
    (/^\/channels\/(?!create$)[^/]+$/.test(pathname) || /^\/channels\/[^/]+\/details$/.test(pathname))

  const sidebarWidth = sidebarCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED
  // When collapsed, add a tiny extra gap between the sidebar rail and content
  const contentMarginLeft = isDesktop
    ? sidebarWidth + (sidebarCollapsed ? 8 : 0)
    : 0

  // `/` is the landing page until a signed-in reader is confirmed. The landing is
  // server-rendered, and it hides the nav only from an effect, so without this the
  // first HTML wrapped it in the app chrome and hydration then re-parented (remounted)
  // it into the bare layout. Members get the nav once auth settles, with their feed.
  const isSignedOutHome = pathname === '/' && !isAuthenticated

  // Full screen pages (no nav) — top padding + safe area for notch
  if (!shouldShowNav || isAuthPage || isSignedOutHome) {
    return (
      <div className="min-h-screen bg-page text-foreground overflow-x-clip w-full max-w-full pt-4 pt-safe">
        {children}
        {/* The signed-out landing page (`/`) hides the nav but shows story rings. */}
        {pathname === '/' ? <StoryViewerHost /> : null}
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-page text-foreground overflow-x-clip w-full max-w-full">
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:block flex-shrink-0 fixed left-0 top-0 bottom-0 z-40 transition-[width] duration-300 ease-in-out"
        style={{ width: sidebarWidth }}
      >
        <Suspense fallback={null}>
          <AppSidebar
            isCollapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          />
        </Suspense>
      </aside>

      {/* Main Content Area */}
      <div
        className="flex-1 min-w-0 min-h-screen flex flex-col w-full max-w-full overflow-x-clip transition-[margin-left] duration-300 ease-in-out"
        style={
          {
            marginLeft: contentMarginLeft,
            // Custom properties inherit even through position:fixed, so page-level
            // fixed chrome (the feed tab bar) can align to the content column
            // instead of spanning the viewport and covering the sidebar.
            "--app-content-left": `${contentMarginLeft}px`,
          } as React.CSSProperties
        }
      >
        {/* Mobile only: empty top bar for spacing / safe area */}
        <div className="lg:hidden">
          <AppTopBar />
        </div>
        {/* Scrollable Content — top padding + safe area for notch */}
        <main
          className={
            isChannelFullBleed
              ? "flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-hidden pt-4 pt-safe pb-0 w-full max-w-full"
              : "flex-1 pb-24 lg:pb-8 pt-4 pt-safe w-full max-w-full overflow-x-clip"
          }
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <AppBottomNav />
      <PushPromptBanner />
      <DigestPopup />
      <StoryViewerHost />
      <SignUpBetterExperiencePopup />
      <PendingIntentRunner />
      <PushAfterValue />
    </div>
  )
}
