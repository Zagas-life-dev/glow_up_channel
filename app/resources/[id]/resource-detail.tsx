"use client"

/**
 * Resource detail: a reader, not a listing.
 *
 * The other three detail pages exist to send someone off to apply, so they
 * share ContentDetailShell (poster hero, sticky action rail). A resource is
 * read here, so this page has its own layout: a compact header that says what
 * the thing is and where you got to, the reader straight under it, and the
 * description, facts and "more like this" after the read.
 *
 * Guests see a locked preview with one sign-up button instead of three
 * scattered "Sign in to read" prompts.
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

// PDF viewer relies on browser-only APIs (pdf.js); load it client-side only.
const ResourceViewer = dynamic(() => import('@/components/resource/ResourceViewer'), {
  ssr: false,
  loading: () => (
    <div className="rounded-up-xl border border-border bg-card py-24 text-center text-sm text-muted-foreground">
      Opening the reader…
    </div>
  ),
})
// Excel / CSV resources: the backend sends cells, this draws the table.
const SheetViewer = dynamic(() => import('@/components/resource/SheetViewer'), {
  ssr: false,
  loading: () => (
    <div className="rounded-up-xl border border-border bg-card py-24 text-center text-sm text-muted-foreground">
      Opening the sheet…
    </div>
  ),
})
import {
  RiArrowLeftLine,
  RiExternalLinkLine,
  RiDownloadLine,
  RiAddLine,
  RiLockLine,
  RiBookOpenLine,
  RiFileTextLine,
  RiTimeLine,
  RiUserLine,
  RiCalendarLine,
  RiArrowRightLine,
  RiShareLine,
} from 'react-icons/ri'
import { toast } from 'sonner'
import EngagementActions from '@/components/engagement-actions'
import ContentDetailSkeleton from '@/components/skeletons/content-detail-skeleton'
import ErrorState from '@/components/error-state'
import AddToPlaylistModal from '@/components/add-to-playlist-modal'
import { ListingPlaylists } from '@/components/content-detail/listing-playlists'
import { SectionLabel, WhyCard } from '@/components/content-detail/sections'
import { SeasonalHeroDecor } from '@/components/seasonal/seasonal-hero-decor'
import { applyHost, formatDate } from '@/lib/content-detail/format'
import { useContentRanking, useSimilarContent } from '@/hooks/use-content-detail'
import { useGoBack } from '@/lib/navigation/in-app-history'
import { cleanUrl } from '@/lib/url-utils'
import { useAuth } from '@/lib/auth-context'
import { trackApply, trackContentView } from '@/lib/tracking'
import ApiClient from '@/lib/api-client'
import { useOptionalTracker } from '@/contexts/tracker-context'
import { shareOrCopy } from "@/lib/share-links"
import { cn } from '@/lib/utils'

type ResourcePageProps = {
  id: string
  /**
   * The listing as the server fetched it for this request. Rendering from it
   * puts the whole page in the first HTML, which is what crawlers and AI
   * readers that do not run JavaScript get. Null when that fetch failed.
   */
  initialResource: any | null
}

/** Descriptions longer than this start folded behind "Read more". */
const ABOUT_FOLD_CHARS = 420

/** Counts below this read as "nobody uses this" and are left off the page. */
const SOCIAL_PROOF_MIN = 10

const FORMAT_LABEL: Record<string, string> = {
  pdf: 'PDF',
  doc: 'Word doc',
  docx: 'Word doc',
  ppt: 'Slides',
  pptx: 'Slides',
  xlsx: 'Excel sheet',
  csv: 'CSV sheet',
  jpeg: 'Image',
  jpg: 'Image',
  png: 'Image',
  webp: 'Image',
  gif: 'Image',
  avif: 'Image',
}

const SHEET_TYPES = new Set(['xlsx', 'csv'])

function formatLabel(fileType?: string | null): string | null {
  if (!fileType) return null
  return FORMAT_LABEL[fileType.toLowerCase()] ?? fileType.toUpperCase()
}

function compactCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`
  return String(n)
}

/** "27-page PDF", "PDF", "Slides", or null when nothing is known. */
function describeFile(resource: any): string | null {
  const format = formatLabel(resource.fileType)
  const pages = typeof resource.pageCount === 'number' && resource.pageCount > 0 ? resource.pageCount : null
  if (format && pages) return `${pages}-page ${format}`
  if (pages) return `${pages} pages`
  return format
}

function ResourcePageContent({ id, initialResource }: ResourcePageProps) {
  const { isAuthenticated } = useAuth()
  const goBack = useGoBack('/resources')
  const [resource, setResource] = useState<any>(initialResource)
  const [loading, setLoading] = useState(!initialResource)
  const [error, setError] = useState(false)
  const [showPlaylistModal, setShowPlaylistModal] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [progress, setProgress] = useState<{ page: number; pageCount: number | null } | null>(null)
  const promotionClickSent = useRef(false)
  const readerRef = useRef<HTMLDivElement | null>(null)
  const tracker = useOptionalTracker()

  /**
   * Only the off-platform resources arm the tracker.
   *
   * A file resource is read in the in-app viewer — the user never leaves, so
   * there is no return to catch and no honest question to ask. The backend
   * enforces this too and answers tracked:false for those, but not sending the
   * call at all saves the round trip.
   */
  const handleResourceOpen = useCallback(() => {
    void tracker?.startTracking('resource', id, 'resource_link')
    // The conversion event for a resource, and the counterpart of the `apply`
    // the other three detail pages record on their CTA. Opening the resource is
    // what a promoter is buying here, and without this a promoted resource
    // reported views and nothing else — so its campaign looked like it was
    // converting at zero however well it was actually doing. The backend
    // no-ops when the content is not promoted.
    if (isAuthenticated && id) {
      ApiClient.recordPromotionClick(id, 'resource', 'apply').catch(() => {})
      // Opening the resource is this page's apply.
      trackApply('resource', id)
    }
  }, [id, tracker, isAuthenticated])

  const getResource = useCallback(async (quiet = false) => {
    if (!id) return
    if (!quiet) {
      setLoading(true)
      setError(false)
    }
    try {
      if (quiet) {
        // The server already rendered this listing (ISR, 5 min). Re-downloading it
        // here only refreshed the counts and cost a ~300 ms no-store request per
        // view; the view beacon is the part that matters.
        void ApiClient.recordFeedContentView('resource', id, 'detail_page')
        if (isAuthenticated) trackContentView('resource', id)
        return
      }
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/resources/${id}`, { cache: 'no-store' })
      if (!response.ok) { if (!quiet) setError(true); return }
      const result = await response.json()
      if (!result.success) { if (!quiet) setError(true); return }
      setResource(result.data.resource)
      // Report the view. The GET above no longer increments anything — it fires for
      // server renders, prefetches and crawlers alike — so this beacon is what counts,
      // deduplicated server-side to one view per viewer per day. Signed-out visitors
      // count too; only the recommender needs an account.
      void ApiClient.recordFeedContentView('resource', id, 'detail_page')
      if (isAuthenticated) trackContentView('resource', id)
    } catch { if (!quiet) setError(true) } finally { setLoading(false) }
  }, [id, isAuthenticated])

  useEffect(() => { if (id) getResource(Boolean(initialResource)) }, [id, getResource, initialResource])

  useEffect(() => {
    if (!isAuthenticated || !id || !resource || promotionClickSent.current) return
    promotionClickSent.current = true
    ApiClient.recordPromotionClick(id, 'resource', 'view').catch(() => {})
  }, [isAuthenticated, id, resource])

  const isFileResource = Boolean(resource) && (resource.resourceType === 'file' || resource.hasFile === true)
  const isSheet = isFileResource && SHEET_TYPES.has(String(resource?.fileType ?? '').toLowerCase())

  // Where the reader got to last time, for the header's progress bar and the
  // "Continue reading" button. The viewer restores the page on its own; this
  // only tells the reader before they scroll.
  useEffect(() => {
    if (!isAuthenticated || !isFileResource || isSheet || !id) return
    let cancelled = false
    ApiClient.getResourceProgress(id)
      .then((p) => { if (!cancelled && p && p.page > 1) setProgress({ page: p.page, pageCount: p.pageCount }) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [isAuthenticated, isFileResource, isSheet, id])

  const { reasons, match, personalised } = useContentRanking(resource)
  const similar = useSimilarContent('resources', resource)

  const handleShare = useCallback(async () => {
    if (typeof window === 'undefined' || !id) return
    // A fresh attributed link per share (lib/share-links), never the address bar.
    const used = await shareOrCopy({
      path: `/resources/${id}`,
      contentType: 'resource',
      contentId: String(id),
      title: resource?.title ?? 'Resource',
    })
    if (used === 'copy') toast.success('Link copied')
  }, [resource, id])

  const scrollToReader = useCallback(() => {
    readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    // Hand keyboard focus to the viewer so arrow keys turn pages straight away.
    const viewer = readerRef.current?.querySelector<HTMLElement>('[tabindex="0"]')
    viewer?.focus({ preventScroll: true })
  }, [])

  /** Uploader allowed downloads: save the original file (.pdf, .docx, .xlsx…). */
  const handleDownload = useCallback(async () => {
    if (!id || !resource || downloading) return
    const type = String(resource.fileType ?? '').toLowerCase()
    const ext = type ? `.${type === 'jpeg' ? 'jpg' : type}` : ''
    const base = String(resource.title ?? 'resource').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || 'resource'
    setDownloading(true)
    try {
      await ApiClient.downloadResourceFile(id, `${base}${ext}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Download failed')
    } finally {
      setDownloading(false)
    }
  }, [id, resource, downloading])

  if (loading) return <ContentDetailSkeleton />
  if (error || !resource) {
    return (
      <div className="min-h-screen bg-page pb-20">
        <ErrorState isNetworkError onRetry={() => getResource()} />
      </div>
    )
  }

  /**
   * Where "Open" points for a link resource.
   *
   * Premium resources route through the payment link; a plain link resource
   * goes straight to the file. Uploaded files have no outbound link at all.
   */
  const accessUrl = resource.paymentLink || (!isFileResource ? resource.fileUrl : null)
  const host = applyHost(accessUrl)
  const signInHref = `/login?callbackUrl=${encodeURIComponent(`/resources/${id}`)}`
  const signUpHref = `/signup?callbackUrl=${encodeURIComponent(`/resources/${id}`)}`

  const fileSummary = isFileResource ? describeFile(resource) : null
  const category = resource.category ? String(resource.category) : 'Resource'
  const views = typeof resource.metrics?.viewCount === 'number' ? resource.metrics.viewCount : 0
  const saves = typeof resource.metrics?.saveCount === 'number' ? resource.metrics.saveCount : 0
  const progressTotal = progress?.pageCount ?? resource.pageCount ?? null
  const progressPct = progress && progressTotal ? Math.min(100, Math.round((progress.page / progressTotal) * 100)) : null

  const description: string = typeof resource.description === 'string' ? resource.description.trim() : ''
  const aboutFolds = description.length > ABOUT_FOLD_CHARS
  const tags: string[] = Array.isArray(resource.tags) ? resource.tags.filter(Boolean) : []

  /** Header chips: what it is, at a glance. */
  const chips = [
    category,
    fileSummary,
    resource.duration ? String(resource.duration) : null,
    resource.isPremium ? 'Premium' : 'Free',
  ].filter(Boolean) as string[]

  /** The one primary action, whatever kind of resource this is. */
  const primary: { label: string; href?: string; external?: boolean; onClick?: () => void } | null =
    isFileResource
      ? isAuthenticated
        ? { label: isSheet ? 'View the sheet' : progress ? `Continue reading · page ${progress.page}` : 'Start reading', onClick: scrollToReader }
        : { label: isSheet ? 'Sign up free to view' : 'Sign up free to read', href: signUpHref }
      : accessUrl
        ? isAuthenticated
          ? { label: host ? `Open on ${host}` : 'Open resource', href: cleanUrl(accessUrl), external: true, onClick: handleResourceOpen }
          : { label: 'Sign in to open', href: signInHref }
        : null

  const primaryButton = (className?: string) => {
    if (!primary) return null
    const inner = (
      <>
        <span className="truncate">{primary.label}</span>
        {primary.external ? (
          <RiExternalLinkLine className="h-4 w-4 flex-shrink-0" aria-hidden />
        ) : (
          <RiArrowRightLine className="h-4 w-4 flex-shrink-0" aria-hidden />
        )}
      </>
    )
    const base = cn('h-12 rounded-full px-6 text-[15px] font-bold', className)
    if (primary.href && primary.external) {
      return (
        <Button asChild size="lg" className={base}>
          <a href={primary.href} target="_blank" rel="noopener noreferrer" onClick={primary.onClick}>{inner}</a>
        </Button>
      )
    }
    if (primary.href) {
      return (
        <Button asChild size="lg" className={base}>
          <Link href={primary.href}>{inner}</Link>
        </Button>
      )
    }
    return (
      <Button type="button" size="lg" className={base} onClick={primary.onClick}>{inner}</Button>
    )
  }

  const addToPlaylistButton = isAuthenticated ? (
    <button
      type="button"
      onClick={() => setShowPlaylistModal(true)}
      className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full border-[1.5px] border-border bg-card text-foreground transition-colors hover:border-up-border-hover"
      aria-label="Add to a playlist"
      title="Add to a playlist"
    >
      <RiAddLine className="h-5 w-5" aria-hidden />
    </button>
  ) : null

  const downloadHref = isAuthenticated && !isFileResource && resource.fileUrl ? resource.fileUrl : null
  /** Uploaded file whose uploader switched downloads on. */
  const canDownloadFile = isFileResource && resource.allowDownload === true

  /** "At a glance" rows; each shows only when the listing has it. */
  const facts: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }[] = [
    { icon: RiBookOpenLine, label: 'Type', value: category },
    ...(formatLabel(resource.fileType) ? [{ icon: RiFileTextLine, label: 'Format', value: formatLabel(resource.fileType)! }] : []),
    ...(typeof resource.pageCount === 'number' && resource.pageCount > 0 ? [{ icon: RiFileTextLine, label: 'Pages', value: String(resource.pageCount) }] : []),
    ...(resource.duration ? [{ icon: RiTimeLine, label: 'Length', value: String(resource.duration) }] : []),
    ...(isFileResource ? [{ icon: RiDownloadLine, label: 'Download', value: canDownloadFile ? 'Allowed' : 'View only' }] : []),
    ...(resource.author ? [{ icon: RiUserLine, label: 'By', value: String(resource.author) }] : []),
    ...(resource.createdAt ? [{ icon: RiCalendarLine, label: 'Added', value: formatDate(resource.createdAt) }] : []),
  ]

  const socialProof = [
    views >= SOCIAL_PROOF_MIN ? `${compactCount(views)} views` : null,
    saves >= SOCIAL_PROOF_MIN ? `${compactCount(saves)} saves` : null,
  ].filter(Boolean).join(' · ')

  const similarRows = similar.slice(0, 6).map((row) => {
    const rowAny = row as any
    return {
      _id: String(row._id),
      title: String(rowAny.title ?? 'Untitled'),
      meta: [rowAny.category ? String(rowAny.category) : null, describeFile(rowAny)].filter(Boolean).join(' · '),
    }
  })

  /** Shown when the reader is (or would be) on the page but isn't open to this visitor. */
  const lockedPreview = (
    <div className="relative overflow-hidden rounded-up-xl border border-border bg-up-fill">
      {/* Faux pages: says "document" at a glance without showing any of it. */}
      <div aria-hidden className="pointer-events-none flex justify-center gap-4 px-6 pt-10 opacity-70 [filter:blur(1.5px)]">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={cn(
              'h-[230px] w-[170px] shrink-0 rounded-[6px] bg-card p-4 shadow-[0_6px_24px_rgba(11,18,51,0.12)]',
              i === 1 ? 'translate-y-0' : 'hidden translate-y-4 sm:block',
            )}
          >
            <div className="h-3 w-2/3 rounded bg-up-orange/70" />
            <div className="mt-4 space-y-2">
              {Array.from({ length: 9 }).map((_, j) => (
                <div key={j} className="h-1.5 rounded bg-muted-foreground/25" style={{ width: `${[92, 100, 84, 96, 70, 100, 88, 94, 60][j]}%` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-page via-page/80 to-transparent" />
      <div className="relative -mt-24 flex flex-col items-center px-6 pb-10 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-up-lead text-up-on-navy">
          <RiLockLine className="h-5 w-5" aria-hidden />
        </span>
        <p className="mt-4 font-display text-xl font-bold text-foreground">
          {fileSummary ? `${isSheet ? 'View' : 'Read'} this ${fileSummary} free on UP` : 'Read this free on UP'}
        </p>
        <p className="mt-1.5 max-w-sm text-[15px] text-muted-foreground">
          Make a free account to open it here, pick up where you left off and save it for later.
        </p>
        <div className="mt-5 flex w-full max-w-xs flex-col gap-2.5">
          <Button asChild size="lg" className="h-12 rounded-full text-[15px] font-bold">
            <Link href={signUpHref}>Sign up free</Link>
          </Button>
          <Link href={signInHref} className="text-sm font-semibold text-muted-foreground hover:text-foreground">
            I have an account · <span className="text-up-orange-ink">Sign in</span>
          </Link>
        </div>
      </div>
    </div>
  )

  /** A link resource has nothing to read here; a clear card says where it goes. */
  const linkCard = accessUrl ? (
    <div className="flex flex-col gap-4 rounded-up-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between lg:p-6">
      <div className="flex min-w-0 items-center gap-4">
        <span className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-up-lg bg-up-orange-tint text-up-orange-ink">
          <RiExternalLinkLine className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-bold text-foreground">
            {resource.isPremium ? 'Paid resource' : 'Hosted on another site'}
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {host ? `Opens ${host} in a new tab` : 'Opens in a new tab'}
          </p>
        </div>
      </div>
      <div className="flex flex-shrink-0 gap-2.5">
        {primaryButton('w-full sm:w-auto')}
        {downloadHref && (
          <Button asChild variant="outline" size="lg" className="h-12 rounded-full px-5">
            <a href={downloadHref} download aria-label="Download">
              <RiDownloadLine className="h-4 w-4" aria-hidden />
            </a>
          </Button>
        )}
      </div>
    </div>
  ) : null

  // Phones: one pinned button when the main action isn't already on screen.
  // Signed-in file readers don't need it — the reader is the page.
  const showMobileBar = Boolean(primary) && !(isFileResource && isAuthenticated)

  return (
    <div className="min-h-screen bg-page pb-28 lg:pb-16">
      <div className="mx-auto w-full max-w-5xl lg:px-8 lg:pt-8">
        {/* ---------- Header ---------- */}
        <header className="relative overflow-hidden bg-up-lead text-up-on-navy lg:rounded-[28px] dark:lg:shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
          <span aria-hidden className="pointer-events-none absolute -right-14 -top-14 h-[120px] w-[170px] -rotate-[8deg] rounded-up-xl bg-up-orange lg:-right-8 lg:h-[140px] lg:w-[210px]" />
          <span aria-hidden className="pointer-events-none absolute -top-9 right-8 z-[1] h-[64px] w-[84px] rotate-[7deg] rounded-up-lg bg-up-lime lg:right-24" />
          <SeasonalHeroDecor />

          <div className="relative z-[2] px-5 pb-7 pt-3 lg:px-9 lg:pb-8 lg:pt-7">
            <div className="flex items-center justify-between gap-3 pr-[130px] lg:pr-[240px]">
              <button
                type="button"
                onClick={goBack}
                className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] transition-colors hover:bg-white/[0.14]"
                aria-label="Go back"
              >
                <RiArrowLeftLine className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <ul className="mt-6 flex flex-wrap gap-2" aria-label="About this resource">
              {chips.map((chip, i) => (
                <li
                  key={chip}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold first-letter:uppercase',
                    i === 0 ? 'bg-up-orange text-up-navy' : 'bg-white/[0.08] text-up-on-navy',
                  )}
                >
                  {chip}
                </li>
              ))}
            </ul>

            <h1 className="mt-3.5 max-w-3xl font-display text-[28px] font-bold leading-[1.15] [overflow-wrap:anywhere] lg:text-[38px]">
              {resource.title}
            </h1>
            <p className="mt-2.5 text-[15px] text-up-on-navy/70">
              {[resource.author ? `By ${resource.author}` : null, resource.createdAt ? `Added ${formatDate(resource.createdAt)}` : null, socialProof || null]
                .filter(Boolean)
                .join(' · ')}
            </p>

            {progressPct !== null && progress && (
              <div className="mt-5 max-w-md">
                <div className="flex justify-between text-xs font-semibold text-up-on-navy/70">
                  <span>Your progress</span>
                  <span>Page {progress.page}{progressTotal ? ` of ${progressTotal}` : ''}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.12]">
                  <div className="h-full rounded-full bg-up-lime" style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {primaryButton()}
              {addToPlaylistButton && (
                <div className="[&>button]:border-white/20 [&>button]:bg-white/[0.08] [&>button]:text-up-on-navy">
                  {addToPlaylistButton}
                </div>
              )}
              {canDownloadFile && isAuthenticated && (
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-white/[0.08] px-5 text-sm font-bold transition-colors hover:bg-white/[0.14] disabled:opacity-60"
                >
                  <RiDownloadLine className="h-4 w-4" aria-hidden /> {downloading ? 'Downloading…' : 'Download'}
                </button>
              )}
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white/[0.08] px-5 text-sm font-bold transition-colors hover:bg-white/[0.14]"
              >
                <RiShareLine className="h-4 w-4" aria-hidden /> Share
              </button>
            </div>
          </div>
        </header>

        <div className="space-y-10 px-5 pt-6 lg:px-0 lg:pt-8">
          {/* ---------- The read ---------- */}
          <section ref={readerRef} aria-label="Reader" className="scroll-mt-4">
            {isFileResource
              ? isAuthenticated
                ? isSheet ? (
                  <SheetViewer resourceId={id} />
                ) : (
                  <ResourceViewer
                    resourceId={id}
                    fileType={resource.fileType ?? null}
                    initialPageCount={resource.pageCount ?? null}
                  />
                )
                : lockedPreview
              : linkCard}
          </section>

          {/* ---------- About + at a glance ---------- */}
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12">
            <div className="min-w-0 space-y-8">
              {description && (
                <section className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-foreground">About this resource</h2>
                  <div className="relative">
                    <p
                      className={cn(
                        'max-w-[65ch] whitespace-pre-wrap text-[17px] leading-[1.7] text-foreground [overflow-wrap:anywhere]',
                        aboutFolds && !aboutOpen && 'line-clamp-6',
                      )}
                    >
                      {description}
                    </p>
                  </div>
                  {aboutFolds && (
                    <button
                      type="button"
                      onClick={() => setAboutOpen((o) => !o)}
                      className="text-sm font-bold text-up-orange-ink hover:underline"
                      aria-expanded={aboutOpen}
                    >
                      {aboutOpen ? 'Show less' : 'Read more'}
                    </button>
                  )}
                </section>
              )}

              {tags.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Tags">
                  {tags.map((tag) => (
                    <li key={tag} className="rounded-full border border-border bg-card px-3 py-1 text-[13px] font-medium text-muted-foreground">
                      #{tag}
                    </li>
                  ))}
                </ul>
              )}

              {personalised && <WhyCard reasons={reasons} match={match} />}
            </div>

            <aside className="space-y-5">
              <section className="rounded-up-xl border border-border bg-card p-5">
                <SectionLabel>At a glance</SectionLabel>
                <dl className="mt-3 divide-y divide-border/70">
                  {facts.map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-center gap-3 py-2.5 text-[15px]">
                      <Icon className="h-4 w-4 flex-shrink-0 text-up-orange-ink" aria-hidden />
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="ml-auto min-w-0 truncate text-right font-semibold capitalize text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <div className="rounded-up-xl border border-border bg-card p-5 empty:hidden">
                <ListingPlaylists type="resource" id={String(resource._id)} addButton={addToPlaylistButton} />
              </div>
            </aside>
          </div>

          {/* ---------- Engage ---------- */}
          {id && (
            <section className="flex flex-col gap-4 rounded-up-xl bg-up-orange-tint p-5 sm:flex-row sm:items-center sm:justify-between lg:p-6">
              <div>
                <p className="font-display text-lg font-bold text-foreground">Found this useful?</p>
                <p className="text-sm text-muted-foreground">
                  {isAuthenticated ? 'Like it, save it, or send it to someone who needs it.' : 'Send it to someone who needs it.'}
                </p>
              </div>
              <EngagementActions type="resources" id={id} likeCount={resource.metrics?.likeCount ?? 0} />
            </section>
          )}

          {/* ---------- More like this ---------- */}
          {similarRows.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-bold text-foreground">More like this</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {similarRows.map((row) => (
                  <li key={row._id}>
                    <Link
                      href={`/resources/${row._id}`}
                      className="group flex h-full gap-3 rounded-up-xl border border-border bg-card p-4 transition-colors hover:border-up-border-hover"
                    >
                      <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-up-lg bg-up-lime-tint text-foreground">
                        <RiBookOpenLine className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-2 font-semibold leading-snug text-foreground [overflow-wrap:anywhere] group-hover:text-up-orange-ink">
                          {row.title}
                        </span>
                        {row.meta && <span className="mt-1 block text-[13px] capitalize text-muted-foreground">{row.meta}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {showMobileBar && (
        <div className="sticky bottom-0 z-30 mt-8 border-t border-border bg-up-bar backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-[680px] items-center gap-3 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {addToPlaylistButton}
            <div className="min-w-0 flex-1">{primaryButton('w-full')}</div>
          </div>
        </div>
      )}

      <AddToPlaylistModal
        isOpen={showPlaylistModal}
        onClose={() => setShowPlaylistModal(false)}
        item={{
          _id: resource._id,
          title: resource.title,
          type: 'resource',
          author: resource.author,
          description: resource.description,
        }}
        onItemAddedToPlaylist={() => {
          void ApiClient.recordFeedPlaylistAdd('resource', resource._id)
        }}
      />
    </div>
  )
}

export default function ResourceDetail(props: ResourcePageProps) {
  return <ResourcePageContent {...props} />
}
