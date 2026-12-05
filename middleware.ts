import { NextFetchEvent, NextRequest, NextResponse } from 'next/server'

import { COUNTRY_COOKIE, LOCALE_COOKIE, localeFromAcceptLanguage, localeFromCountry, normalizeLocale } from '@/lib/i18n/config'
import { NEW_COOKIE, REF_COOKIE, REF_MAX_AGE_S, VISITOR_COOKIE, VISITOR_MAX_AGE_S } from '@/lib/attribution-cookies'

const SHARE_PARAM = 's'
/** A visitor id carried over from an in-app browser (lib/in-app-browser). */
const CARRY_PARAM = 'v'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SHARE_CODE_RE = /^[A-Za-z0-9]{6,16}$/

/**
 * Log one open of a shared link on the backend (lib/share-links explains the codes).
 * Runs after the response is sent; a failure here never delays or breaks the page.
 * Inert until SHARE_CLICK_SECRET is set here and on the backend.
 */
function logShareClick(request: NextRequest, event: NextFetchEvent, code: string, visitorId: string, returning: boolean) {
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL
  const secret = process.env.SHARE_CLICK_SECRET
  if (!backend || !secret) return
  const header = (name: string) => request.headers.get(name)
  const decoded = (v: string | null) => {
    if (!v) return null
    try { return decodeURIComponent(v) } catch { return v }
  }
  const body = {
    code,
    visitorId,
    returning,
    country: header('x-vercel-ip-country') ?? header('cf-ipcountry'),
    region: decoded(header('x-vercel-ip-country-region')),
    city: decoded(header('x-vercel-ip-city')),
    userAgent: header('user-agent'),
    ip: header('x-forwarded-for')?.split(',')[0]?.trim() ?? header('x-real-ip'),
    path: request.nextUrl.pathname,
  }
  event.waitUntil(
    fetch(`${backend}/api/share-links/click`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Share-Secret': secret },
      body: JSON.stringify(body),
    }).then(() => undefined, () => undefined),
  )
}

/**
 * A shared link (`?s=CODE`): log the open, keep the first code a visitor arrived
 * through (signup attaches it to the account), then send them to the clean URL.
 * `?src=share` replaces the code, because the older view-source counting reads it.
 */
/** User agents of apps that fetch a link to draw its preview card. */
const PREVIEW_BOT_RE =
  /facebookexternalhit|Facebot|^WhatsApp\/|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|SkypeUriPreview|Pinterest|Applebot|redditbot|Embedly/i

export function isPreviewBot(userAgent: string | null): boolean {
  return Boolean(userAgent && PREVIEW_BOT_RE.test(userAgent))
}

/** The carried visitor id, if the link has a well-formed one. */
function carriedVisitor(request: NextRequest): string | null {
  const v = request.nextUrl.searchParams.get(CARRY_PARAM)
  return v && UUID_RE.test(v) ? v.toLowerCase() : null
}

function handleShareLink(request: NextRequest, event: NextFetchEvent): NextResponse | null {
  const code = request.nextUrl.searchParams.get(SHARE_PARAM)
  if (code === null) return null

  const clean = request.nextUrl.clone()
  clean.searchParams.delete(SHARE_PARAM)
  clean.searchParams.delete(CARRY_PARAM)
  if (!SHARE_CODE_RE.test(code)) return NextResponse.redirect(clean, 307)

  // Link-preview fetchers (WhatsApp, X, Telegram…) get a preview card naming
  // the sharer instead of a redirect; no cookies, and the click is logged so the
  // backend can flag it as a bot.
  if (isPreviewBot(request.headers.get('user-agent'))) {
    const preview = request.nextUrl.clone()
    preview.pathname = '/share-preview'
    preview.search = ''
    preview.searchParams.set('code', code)
    preview.searchParams.set('to', `${clean.pathname}${clean.search}`)
    logShareClick(request, event, code, 'bot-preview', false)
    return NextResponse.rewrite(preview)
  }

  clean.searchParams.set('src', 'share')
  const response = NextResponse.redirect(clean, 307)

  const existingVisitor = request.cookies.get(VISITOR_COOKIE)?.value
  const carried = carriedVisitor(request)
  const visitorId = existingVisitor || carried || crypto.randomUUID()
  if (!existingVisitor) setVisitorCookie(response, visitorId, Boolean(carried))

  if (!request.cookies.get(REF_COOKIE)?.value) {
    response.cookies.set(REF_COOKIE, code, { path: '/', maxAge: REF_MAX_AGE_S, sameSite: 'lax' })
  }

  logShareClick(request, event, code, visitorId, Boolean(existingVisitor))
  return response
}

/**
 * The anonymous visitor id: a first-party cookie, readable by the page so
 * lib/anon-id can keep its localStorage copy in step. No personal data, and no
 * third-party cookie or fingerprint anywhere.
 */
function setVisitorCookie(response: NextResponse, id: string, carried = false) {
  response.cookies.set(VISITOR_COOKIE, id, { path: '/', maxAge: VISITOR_MAX_AGE_S, sameSite: 'lax' })
  // No maxAge: lasts this browser session, which is what "new visitor" means.
  // Someone carried over from an in-app browser has been here before.
  if (!carried) response.cookies.set(NEW_COOKIE, '1', { path: '/', sameSite: 'lax' })
}

/**
 * `?v=` without a share code: someone moving from an in-app browser to their
 * real one. Keep their visitor id (unless this browser already has its own,
 * which wins: the backend links both to the account at sign-in) and drop the
 * parameter from the address.
 */
function handleCarriedVisitor(request: NextRequest): NextResponse | null {
  if (!request.nextUrl.searchParams.has(CARRY_PARAM)) return null
  const clean = request.nextUrl.clone()
  clean.searchParams.delete(CARRY_PARAM)
  const response = NextResponse.redirect(clean, 307)
  const carried = carriedVisitor(request)
  if (carried && !request.cookies.get(VISITOR_COOKIE)?.value) setVisitorCookie(response, carried, true)
  return response
}

/**
 * Decides the locale before the page renders.
 *
 * Without this the client would pick a locale in an effect and the first paint
 * would be English for everyone — a visible flash for three quarters of the
 * supported languages. Reading `Accept-Language` and the CDN's country header
 * here means the server and the first client render already agree.
 *
 * Only sets the cookie when there is nothing there yet. An explicit choice made
 * in the UI must not be overwritten on the next navigation.
 */
export async function middleware(request: NextRequest, event: NextFetchEvent) {
  const shared = handleShareLink(request, event) ?? handleCarriedVisitor(request)
  if (shared) return shared

  // BetterAuth handles its own sessions; nothing to check here.
  const response = NextResponse.next()

  if (!request.cookies.get(VISITOR_COOKIE)?.value) setVisitorCookie(response, crypto.randomUUID())

  const countryCode =
    request.headers.get('x-vercel-ip-country') ?? request.headers.get('cf-ipcountry')

  // The root layout no longer reads request headers (so pages can be static),
  // so the country reaches the client through this cookie instead.
  if (countryCode && request.cookies.get(COUNTRY_COOKIE)?.value !== countryCode) {
    response.cookies.set(COUNTRY_COOKIE, countryCode, {
      path: '/',
      maxAge: 60 * 60 * 24,
      sameSite: 'lax',
    })
  }

  const existing = normalizeLocale(request.cookies.get(LOCALE_COOKIE)?.value)
  if (existing) return response

  const locale =
    localeFromAcceptLanguage(request.headers.get('accept-language')) ??
    localeFromCountry(countryCode) ??
    'en'

  response.cookies.set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public (public files)
     * - api (API routes handled by BetterAuth)
     */
    '/((?!_next/static|_next/image|favicon.ico|public|api).*)',
  ],
}
