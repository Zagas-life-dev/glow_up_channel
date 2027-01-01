import type React from "react"
import { OpenInBrowserBar } from "@/components/open-in-browser-bar"
import { TrafficBeacon } from "@/components/traffic-beacon"
import { Suspense } from "react"
import type { Metadata, Viewport } from "next/types"
import { Unbounded, Plus_Jakarta_Sans } from "next/font/google"
import "./globals.css"
import AppLayout from "@/components/app-layout"
import { LocaleProvider } from "@/lib/i18n/context"
import { ViewingCountryProvider } from "@/lib/geo/viewing-country"
import { DEFAULT_LOCALE } from "@/lib/i18n/config"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { PageProvider } from "@/contexts/page-context"
import { AuthProvider } from "@/lib/auth-context"
import { PlaylistProvider } from "@/contexts/playlist-context"
import { TrackerProvider } from "@/contexts/tracker-context"
import { GiftProvider } from "@/contexts/gift-context"
import { PromotionAnnouncementProvider } from "@/contexts/promotion-announcement-context"
import TrackerReturnSheet from "@/components/tracker/return-sheet"
import MicroSurvey from "@/components/surveys/micro-survey"
import ReplayHost from "@/components/analytics/replay-host"
import CookieNotice from "@/components/privacy/cookie-notice"
import GiftPopup from "@/components/gifts/gift-popup"
import ProgramInvitePopup from "@/components/creator/program-invite-popup"
import PromotionAnnouncementPopup from "@/components/promotion/promotion-announcement-popup"
import AnnouncementAttribution from "@/components/promotion/announcement-attribution"
import LocationConsent from "@/components/location-consent"
import LocationConfirmPrompt from "@/components/location-confirm-prompt"
import VisitTracker from "@/components/visit-tracker"
import BackgroundPrefetcher from "@/components/background-prefetcher"
import PwaInstallBanner from "@/components/pwa-install-banner"
import RegisterSw from "@/components/register-sw"
import { InAppHistoryTracker } from "@/lib/navigation/in-app-history"
import OfflineBanner from "@/components/offline-banner"
import PullToRefresh from "@/components/pull-to-refresh"
import { getMetadataBase } from "@/lib/site-url"
import { JsonLd } from "@/components/seo/json-ld"
import { buildSiteJsonLd } from "@/lib/seo/structured-data"
import { APPLE_SPLASH_SCREENS } from "@/lib/pwa/apple-splash.generated"
import KeyboardGuard from "@/components/keyboard-guard"
import ThemeColorSync from "@/components/theme-color-sync"
import { SeasonProvider } from "@/components/seasonal/season-context"
import SeasonalEffects from "@/components/seasonal/seasonal-effects"
import { SeasonalCorner } from "@/components/seasonal/seasonal-decor"
import AdventGiftBox from "@/components/seasonal/advent-calendar"

/**
 * The two brand typefaces of the landing redesign (docs/main-html) — Unbounded
 * carries every heading, figure and the wordmark; Plus Jakarta Sans carries
 * everything else. Exposed under their own variable names so they sit alongside
 * the app's existing `--font-inter` stack rather than redefining it, and are
 * opted into per surface (currently the landing page only).
 */
const brandDisplay = Unbounded({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-up-display",
  display: "swap",
})

const brandBody = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-up-body",
  display: "swap",
})

/** The API's origin, for the preconnect hint (empty when unset or not a URL). */
const BACKEND_ORIGIN = (() => {
  try {
    return process.env.NEXT_PUBLIC_BACKEND_URL ? new URL(process.env.NEXT_PUBLIC_BACKEND_URL).origin : ""
  } catch {
    return ""
  }
})()

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: {
    default: "UP — opportunities, events, and resources",
    template: "%s | UP",
  },
  description:
    "UP connects young ambitious people to opportunities, events, jobs, and free resources in one community-driven platform.",
  applicationName: "UP",
  authors: [{ name: "UP" }],
  keywords: [
    "UP",
    // The old name still carries the search equity, and it stays declared as an
    // alternateName in lib/seo/brand.ts, so it earns its place here too.
    "GlowUp",
    "opportunities",
    "jobs",
    "events",
    "resources",
    "youth",
    "career",
    "community",
  ],
  // `max-snippet: -1` and large image previews let search and AI surfaces quote
  // a full listing instead of a clipped fragment; the defaults are far shorter.
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  alternates: { canonical: "/" },
  // Generated set from scripts/generate-pwa-icons.mjs. The Apple entry is opaque
  // and 180x180 on purpose: iOS masks the corners itself and renders a
  // transparent touch icon against black.
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icons/icon-192.png",
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  // Installed-app behaviour on iOS. `default` rather than `black-translucent`:
  // translucent always draws white status-bar text, which disappears against
  // the cream top bar in light mode. With `default`, iOS paints the bar in the
  // theme colour below and picks a legible text colour itself.
  appleWebApp: {
    capable: true,
    title: "UP",
    statusBarStyle: "default",
    // Without an exact-size image per device, iOS shows a white screen while
    // the app boots. Generated with the icons — see scripts/generate-pwa-icons.mjs.
    startupImage: APPLE_SPLASH_SCREENS,
  },
  openGraph: {
    type: "website",
    siteName: "UP",
    title: "UP — opportunities, events, and resources",
    description:
      "Connect to opportunities, events, jobs, and free resources tailored for ambitious young people.",
  },
  twitter: {
    card: "summary_large_image",
    title: "UP — opportunities, events, and resources",
    description:
      "Connect to opportunities, events, jobs, and free resources tailored for ambitious young people.",
  },
}

/**
 * Browser chrome colour — the Android status bar, the installed app's title bar
 * on desktop, the iOS status bar. The same as the app's own top bar in each
 * theme, so the chrome reads as part of the app. These media queries cover the
 * first paint for "system" readers; ThemeColorSync corrects it for anyone who
 * picked a theme by hand.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBFAF7" },
    { media: "(prefers-color-scheme: dark)", color: "#070A1C" },
  ],
}

/**
 * The layout reads no cookies or headers, so pages that need nothing per
 * request can be prerendered and served from the CDN. The locale and country
 * are settled on the client from the cookies the middleware writes; a reader
 * whose language is not English sees English for the first paint only.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang={DEFAULT_LOCALE} suppressHydrationWarning>
      <head>
        <meta name="google" content="notranslate" />
        {/* Open the connection to the API while the page is still loading: every first
            call (who am I, the feed, live listings) otherwise pays DNS + TLS first, and on
            Nigerian mobile networks that handshake alone is several hundred ms. */}
        {BACKEND_ORIGIN && <link rel="preconnect" href={BACKEND_ORIGIN} crossOrigin="anonymous" />}
        {/* Calls that send the session cookie use a separate connection, so open that one too. */}
        {BACKEND_ORIGIN && <link rel="preconnect" href={BACKEND_ORIGIN} />}
        {/* Publisher identity every listing's JSON-LD points back to. */}
        <JsonLd data={buildSiteJsonLd()} />
      </head>
      <body
        className={`${brandDisplay.variable} ${brandBody.variable} font-sans antialiased bg-page text-foreground`}
        suppressHydrationWarning
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <ThemeColorSync />
          <KeyboardGuard />
          {/* Christmas / Halloween / Easter dress-up, switched on by the calendar (lib/seasons.ts). */}
          <SeasonProvider>
          <LocaleProvider>
            <ViewingCountryProvider>
              <AuthProvider>
                <PlaylistProvider>
                    {/* Inside AuthProvider: the tracker is member-only, and the
                        return watcher must never arm for a signed-out visitor. */}
                    <TrackerProvider>
                      {/* Also inside AuthProvider: gift announcements are
                          member-only, and the poll must not run for a
                          signed-out visitor. */}
                      <GiftProvider>
                        {/* Inside GiftProvider, because the announcement popup
                            reads it: when both are due at once the gift wins
                            and the announcement waits for the reader's next
                            eligible day. */}
                        <PromotionAnnouncementProvider>
                        <PageProvider>
                          <AppLayout>
                            <VisitTracker />
                            {/* Renders nothing. Warms every feed while the browser is idle. */}
                            <BackgroundPrefetcher />
                            <RegisterSw />
                            <InAppHistoryTracker />
                            <OfflineBanner />
                            <OpenInBrowserBar />
                            <TrafficBeacon />
                            {/* Replays and heatmaps on key pages, after consent (#44). */}
                            <ReplayHost />
                            {/* Google One Tap is off for now, with the Google button on /login. */}
                            {/* Installed app only; a browser tab keeps its own. */}
                            <PullToRefresh />
                            <PwaInstallBanner />
                            {children}
                            <TrackerReturnSheet />
                            {/* One question after an apply (#45). */}
                            <MicroSurvey />
                            {/* Asks before any non-essential tracking (#48). */}
                            <CookieNotice />
                            {/* Mounted app-wide rather than per page: a gift can
                                land while the user is anywhere, and the popup is
                                fixed-position so it overlays whichever layout
                                branch AppLayout took. */}
                            <GiftPopup />
                            <ProgramInvitePopup />
                            {/* Advent calendar, 14 Dec - 31 Jan: the gift box
                                peeking over the right edge. Inside AuthProvider
                                because doors open per member. */}
                            <Suspense fallback={null}>
                              <AdventGiftBox />
                            </Suspense>
                            {/* Ordered after GiftPopup so that when both would
                                render, the gift paints on top; the announcement
                                also returns null of its own accord while a gift
                                is waiting, so this is belt and braces. */}
                            <PromotionAnnouncementPopup />
                            {/* Renders nothing. Reads the ?promo=&src= markers
                                that announcement pushes and emails put on their
                                links, so a visit arriving from one is credited
                                to it instead of looking like any other click. */}
                            <AnnouncementAttribution />
                            {/* Asks for location once, on first load, with our
                                explanation before the browser's prompt — and
                                reports the reader's place to the server. */}
                            <LocationConsent />
                            {/* Once, for existing users whose typed location
                                could not be read cleanly. */}
                            <LocationConfirmPrompt />
                            <Toaster position="bottom-center" />
                          </AppLayout>
                        </PageProvider>
                        </PromotionAnnouncementProvider>
                      </GiftProvider>
                    </TrackerProvider>
                </PlaylistProvider>
              </AuthProvider>
            </ViewingCountryProvider>
          </LocaleProvider>
          <SeasonalEffects />
          <SeasonalCorner />
          </SeasonProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
