"use client"

/**
 * Resource detail, on the same page as the other listings (listing-page.tsx).
 *
 * A document opens as a book: its real pages at the top, and the reader over the page when
 * one is tapped. A sheet or an image is on the page itself. A link opens like a job does.
 * Guests get the picture and one sign-up button.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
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
const BookPages = dynamic(() => import('@/components/resource/book-pages'), {
  ssr: false,
  loading: () => <HeroFrame className="bg-[#141D4A]" />,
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
  RiExternalLinkLine,
  RiDownloadLine,
  RiLockLine,
  RiBookOpenLine,
  RiFileTextLine,
  RiTimeLine,
  RiUserLine,
  RiCalendarLine,
  RiArrowRightLine,
} from 'react-icons/ri'
import { toast } from 'sonner'
import EngagementActions from '@/components/engagement-actions'
import ContentDetailSkeleton from '@/components/skeletons/content-detail-skeleton'
import ErrorState from '@/components/error-state'
import AddToPlaylistModal from '@/components/add-to-playlist-modal'
import { AddToCalendar } from '@/components/add-to-calendar'
import { HeroFrame, ListingHero } from '@/components/content-detail/listing-hero'
import { ListingPage } from '@/components/content-detail/listing-page'
import { ListingPlaylists } from '@/components/content-detail/listing-playlists'
import { MoreLikeThis } from '@/components/content-detail/more-like-this'
import { Recommended } from '@/components/content-detail/recommended'
import { DetailProse, Fact, FactList, Fold, FoldList, Lead, TagRow, WhyCard } from '@/components/content-detail/sections'
import { resourceFacts } from '@/lib/content-detail/facts'
import { listingReminder } from '@/lib/content-detail/reminder'
import { resourceSource } from '@/lib/resources/viewer-source'
import { applyHost, formatDate } from '@/lib/content-detail/format'
import { useContentRanking, useSimilarContent } from '@/hooks/use-content-detail'
import { cleanUrl } from '@/lib/url-utils'
import { useAuth } from '@/lib/auth-context'
import { trackApply, trackContentView } from '@/lib/tracking'
import ApiClient from '@/lib/api-client'
import { useOptionalTracker } from '@/contexts/tracker-context'

type ResourcePageProps = {
  id: string
  /**
   * The listing as the server fetched it for this request. Rendering from it
   * puts the whole page in the first HTML, which is what crawlers and AI
   * readers that do not run JavaScript get. Null when that fetch failed.
   */
  initialResource: any | null
}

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
const IMAGE_TYPES = new Set(['jpeg', 'jpg', 'png', 'webp', 'gif', 'avif'])

function formatLabel(fileType?: string | null): string | null {
  if (!fileType) return null
  return FORMAT_LABEL[fileType.toLowerCase()] ?? fileType.toUpperCase()
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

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
  const [resource, setResource] = useState<any>(initialResource)
  const [loading, setLoading] = useState(!initialResource)
  const [error, setError] = useState(false)
  const [showPlaylistModal, setShowPlaylistModal] = useState(false)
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
  const isImage = isFileResource && IMAGE_TYPES.has(String(resource?.fileType ?? '').toLowerCase())
  const isBook = isFileResource && !isSheet && !isImage

  // One copy of the file for the pages at the top and the reader.
  const file = useMemo(() => {
    const source = resourceSource(id)
    return {
      ...source,
      saveProgress: (page: number, pageCount: number | null) => {
        setProgress({ page, pageCount })
        source.saveProgress?.(page, pageCount)
      },
    }
  }, [id])
  const [bookFailed, setBookFailed] = useState(false)
  /** The page the reader is open at. */
  const [reading, setReading] = useState<number | null>(null)
  const openReader = useCallback((page: number) => {
    // A step in the history, so the phone's back button shuts the reader and not the page.
    window.history.pushState(null, '')
    setReading(page)
  }, [])
  const closeReader = useCallback(() => window.history.back(), [])
  useEffect(() => {
    if (reading === null) return
    const shut = () => setReading(null)
    window.addEventListener('popstate', shut)
    return () => window.removeEventListener('popstate', shut)
  }, [reading])

  // Where the reader got to last time, for the header's progress bar and the
  // "Continue reading" button. The viewer restores the page on its own; this
  // only tells the reader before they scroll.
  useEffect(() => {
    if (!isAuthenticated || !isBook || !id) return
    let cancelled = false
    ApiClient.getResourceProgress(id)
      .then((p) => { if (!cancelled && p && p.page > 1) setProgress({ page: p.page, pageCount: p.pageCount }) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [isAuthenticated, isBook, id])

  const { reasons, match, personalised } = useContentRanking(resource)
  const similar = useSimilarContent('resources', resource)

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
  const progressTotal = progress?.pageCount ?? resource.pageCount ?? null
  const progressPct = progress && progressTotal ? Math.min(100, Math.round((progress.page / progressTotal) * 100)) : null

  const description: string = typeof resource.description === 'string' ? resource.description.trim() : ''
  const tags: string[] = Array.isArray(resource.tags) ? resource.tags.filter(Boolean) : []

  const subtitle = [resource.author ? String(resource.author) : null, personalised && match !== null ? `${match}% match` : null]
    .filter(Boolean)
    .join(' · ')

  /** The one primary action, whatever kind of resource this is. */
  const primary: { label: string; href?: string; external?: boolean; onClick?: () => void } | null =
    isFileResource
      ? isAuthenticated
        ? isBook
          ? { label: progress && progress.page > 1 ? `Continue from page ${progress.page}` : 'Start reading', onClick: () => openReader(progress?.page ?? 1) }
          : { label: isSheet ? 'View the sheet' : 'See the image', onClick: scrollToReader }
        : { label: isSheet ? 'Sign up free to view' : 'Sign up free to read', href: signUpHref }
      : accessUrl
        ? isAuthenticated
          ? { label: host ? `Open on ${host}` : 'Open resource', href: cleanUrl(accessUrl), external: true, onClick: handleResourceOpen }
          : { label: 'Sign in to open', href: signInHref }
        : null

  const primaryInner = primary ? (
    <>
      <span className="truncate">{primary.label}</span>
      {primary.external ? (
        <RiExternalLinkLine className="h-4 w-4 flex-shrink-0" aria-hidden />
      ) : (
        <RiArrowRightLine className="h-4 w-4 flex-shrink-0" aria-hidden />
      )}
    </>
  ) : null
  const downloadHref = isAuthenticated && !isFileResource && resource.fileUrl ? resource.fileUrl : null
  /** Uploaded file whose uploader switched downloads on. */
  const canDownloadFile = isFileResource && resource.allowDownload === true

  /** "At a glance" rows; each shows only when the listing has it. */
  const facts: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }[] = [
    { icon: RiBookOpenLine, label: 'Type', value: capital(category) },
    ...(formatLabel(resource.fileType) ? [{ icon: RiFileTextLine, label: 'Format', value: formatLabel(resource.fileType)! }] : []),
    ...(typeof resource.pageCount === 'number' && resource.pageCount > 0 ? [{ icon: RiFileTextLine, label: 'Pages', value: String(resource.pageCount) }] : []),
    ...(resource.duration ? [{ icon: RiTimeLine, label: 'Length', value: String(resource.duration) }] : []),
    ...(isFileResource ? [{ icon: RiDownloadLine, label: 'Download', value: canDownloadFile ? 'Allowed' : 'View only' }] : []),
    ...(resource.author ? [{ icon: RiUserLine, label: 'By', value: String(resource.author) }] : []),
    ...(resource.createdAt ? [{ icon: RiCalendarLine, label: 'Added', value: formatDate(resource.createdAt) }] : []),
  ]

  const mainButton = primary ? (
    <Button asChild={Boolean(primary.href)} type={primary.href ? undefined : 'button'} size="lg" className="h-14 w-full min-w-0 flex-1 rounded-full text-base font-bold" onClick={primary.onClick}>
      {primary.href && primary.external ? (
        <a href={primary.href} target="_blank" rel="noopener noreferrer">{primaryInner}</a>
      ) : primary.href ? (
        <Link href={primary.href}>{primaryInner}</Link>
      ) : (
        primaryInner
      )}
    </Button>
  ) : (
    <p className="py-4 text-center text-sm text-muted-foreground">No file or link on this resource yet.</p>
  )

  const iconButton =
    'grid h-14 w-14 shrink-0 place-items-center rounded-full border-[1.5px] border-border bg-card text-foreground transition-colors hover:border-up-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-up-orange disabled:opacity-60'
  const download =
    canDownloadFile && isAuthenticated ? (
      <button type="button" onClick={handleDownload} disabled={downloading} aria-label={downloading ? 'Downloading' : 'Download'} title="Download" className={iconButton}>
        <RiDownloadLine className="h-5 w-5" aria-hidden />
      </button>
    ) : downloadHref ? (
      <a href={downloadHref} download aria-label="Download" title="Download" className={iconButton}>
        <RiDownloadLine className="h-5 w-5" aria-hidden />
      </a>
    ) : null
  const actionButton = download ? <div className="flex gap-2.5">{download}{mainButton}</div> : mainButton

  const reminder = listingReminder({ path: `/resources/${resource._id}`, title: resource.title })

  const actionNote = isFileResource
    ? [fileSummary, 'read it here on UP'].filter(Boolean).join(', ')
    : accessUrl
      ? [resource.isPremium ? 'Paid resource.' : null, host ? `Opens ${host} in a new tab.` : 'Opens in a new tab.'].filter(Boolean).join(' ')
      : undefined

  return (
    <ListingPage
      kind="resource"
      id={id}
      hero={
        isBook && isAuthenticated && !bookFailed ? (
          <BookPages source={file} pageCount={resource.pageCount ?? null} onOpen={openReader} onError={() => setBookFailed(true)} />
        ) : (
          <ListingHero item={{ ...resource, type: 'resource' }} site={host} />
        )
      }
      title={resource.title}
      subtitle={subtitle}
      facts={resourceFacts(resource, isFileResource ? 'On UP' : host)}
      action={actionButton}
      showActionBar={Boolean(primary)}
      actionNote={actionNote}
      playlists={<ListingPlaylists type="resource" id={String(resource._id)} />}
      engagement={
        <EngagementActions
          variant="panel"
          type="resources"
          id={id}
          likeCount={resource.metrics?.likeCount ?? 0}
          metrics={resource.metrics}
          onAddToPlaylist={() => setShowPlaylistModal(true)}
          reminder={reminder ? <AddToCalendar variant="button" item={reminder} /> : null}
        />
      }
      next={
        <>
          <Recommended kind="resource" id={resource._id} />
          <MoreLikeThis kind="resource" items={similar} />
        </>
      }
      channels={<EngagementActions variant="channels" type="resources" id={id} />}
      overlays={
        <>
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
          {reading !== null && (
            <ResourceViewer source={file} fileType={resource.fileType ?? null} initialPageCount={resource.pageCount ?? null} startPage={reading} onClose={closeReader} />
          )}
        </>
      }
    >
      {isFileResource && !isAuthenticated && (
        <p className="text-[15px] text-muted-foreground">
          Make a free account to {isSheet || isImage ? 'open it here' : 'read it here and pick up where you left off'}.{' '}
          <Link href={signInHref} className="font-bold text-up-orange-ink underline-offset-2 hover:underline">
            Sign in
          </Link>{' '}
          if you have one.
        </p>
      )}
      {isBook && progress && progress.page > 1 && progressPct !== null && (
        <div>
          <p className="flex justify-between text-[13px] font-bold text-foreground">
            <span>Your progress</span>
            <span className="tabular-nums text-muted-foreground">Page {progress.page} of {progressTotal}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-up-fill">
            <div className="h-full rounded-full bg-up-orange" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      )}
      {isAuthenticated && (isSheet || isImage) && (
        <section ref={readerRef} aria-label={isSheet ? 'Sheet' : 'Image'} className="scroll-mt-4">
          {isSheet ? <SheetViewer resourceId={id} /> : <ResourceViewer resourceId={id} fileType={resource.fileType ?? null} />}
        </section>
      )}

      {description && <Lead>{description}</Lead>}

      <FoldList>
        {description && (
          <Fold label="About this resource">
            <DetailProse>{description}</DetailProse>
            <TagRow tags={tags} className="mt-4" />
          </Fold>
        )}
        <Fold label="At a glance">
          <FactList>
            {facts.map(({ icon, label, value }) => (
              <Fact key={label} icon={icon} label={label}>{value}</Fact>
            ))}
          </FactList>
        </Fold>

        {personalised && (
          <Fold label="Why you're seeing this">
            <WhyCard bare reasons={reasons} match={match} />
          </Fold>
        )}
      </FoldList>
    </ListingPage>
  )
}

export default function ResourceDetail(props: ResourcePageProps) {
  return <ResourcePageContent {...props} />
}
