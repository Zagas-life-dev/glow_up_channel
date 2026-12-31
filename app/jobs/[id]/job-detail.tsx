"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import { Button } from '@/components/ui/button'
import {
  RiExternalLinkLine,
  RiMoneyDollarCircleLine,
  RiTimeLine,
  RiBriefcaseLine,
} from 'react-icons/ri'
import EngagementActions from '@/components/engagement-actions'
import GuestApplyButton from '@/components/guest-apply-button'
import ContentDetailSkeleton from '@/components/skeletons/content-detail-skeleton'
import ErrorState from '@/components/error-state'
import AddToPlaylistModal from '@/components/add-to-playlist-modal'
import { ListingHero } from '@/components/content-detail/listing-hero'
import { ListingPage } from '@/components/content-detail/listing-page'
import { ListingPlaylists } from '@/components/content-detail/listing-playlists'
import { CompanyLogoBadge } from '@/components/content-detail/company-logo-badge'
import { MoreLikeThis } from '@/components/content-detail/more-like-this'
import { Recommended } from '@/components/content-detail/recommended'
import {
  BulletList,
  CheckCard,
  ClosingNote,
  DetailProse,
  Fact,
  FactList,
  Fold,
  FoldList,
  Lead,
  TagRow,
  WhyCard,
} from '@/components/content-detail/sections'
import {
  applyHost,
  closingLine,
  formatDate,
  formatShortDate,
  locationLine,
} from '@/lib/content-detail/format'
import { jobFacts, placeNeedsMore, readable } from '@/lib/content-detail/facts'
import { listingReminder } from '@/lib/content-detail/reminder'
import { useContentRanking, useSimilarContent } from '@/hooks/use-content-detail'
import { cleanUrl } from '@/lib/url-utils'
import { useAuth } from '@/lib/auth-context'
import { trackApply, trackContentView } from '@/lib/tracking'
import ApiClient from '@/lib/api-client'
import { formatListingPrice } from '@/lib/currency/listing-price'
import { useOptionalTracker } from '@/contexts/tracker-context'
import { markValueMoment } from '@/lib/push-ask'
import { AddToCalendar } from '@/components/add-to-calendar'

type JobPageProps = {
  id: string
  /**
   * The listing as the server fetched it for this request. Rendering from it
   * puts the whole page in the first HTML, which is what crawlers and AI
   * readers that do not run JavaScript get. Null when that fetch failed.
   */
  initialJob: any | null
}

/**
 * Pay as one line, e.g. "₦450,000 / mo". Null when the listing omits it.
 *
 * Takes the whole job rather than `job.pay`: legacy documents keep the figure
 * under `pay`, newer ones under `pricing`, and the shared reader knows both.
 * The old version also defaulted a missing currency to NGN, which quietly
 * relabelled every scraped USD salary as naira.
 */
function payLine(job: any): string | null {
  return formatListingPrice(job ?? {}, null, null).primary
}

function JobPageContent({ id, initialJob }: JobPageProps) {
  const { isAuthenticated } = useAuth()
  const [job, setJob] = useState<any>(initialJob)
  const [loading, setLoading] = useState(!initialJob)
  const [error, setError] = useState(false)
  const [showPlaylistModal, setShowPlaylistModal] = useState(false)
  const promotionClickSent = useRef(false)
  const tracker = useOptionalTracker()

  /**
   * The rail and phone-bar Apply buttons are the same exit through two entry
   * points, so they share one handler — including arming the honesty tracker,
   * which has to happen before the browser leaves for the listing.
   */
  const handleApplyClick = useCallback(() => {
    ApiClient.recordPromotionClick(id, 'job', 'apply').catch(() => {})
    ApiClient.recordApply('job', id).catch(() => {})
    trackApply('job', id)
    markValueMoment('apply', id)
    void tracker?.startTracking('job', id, 'apply_button')
  }, [id, tracker])

  const getJob = useCallback(async (quiet = false) => {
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
        void ApiClient.recordFeedContentView('job', id, 'detail_page')
        if (isAuthenticated) trackContentView('job', id)
        return
      }
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/jobs/${id}`, { cache: 'no-store' })
      if (!response.ok) { if (!quiet) setError(true); return }
      const result = await response.json()
      if (!result.success) { if (!quiet) setError(true); return }
      setJob(result.data.job)
      // Report the view. The GET above no longer increments anything — it fires for
      // server renders, prefetches and crawlers alike — so this beacon is what counts,
      // deduplicated server-side to one view per viewer per day. Signed-out visitors
      // count too; only the recommender needs an account.
      void ApiClient.recordFeedContentView('job', id, 'detail_page')
      if (isAuthenticated) trackContentView('job', id)
    } catch { if (!quiet) setError(true) } finally { setLoading(false) }
  }, [id, isAuthenticated])

  useEffect(() => { if (id) getJob(Boolean(initialJob)) }, [id, getJob, initialJob])

  useEffect(() => {
    if (!isAuthenticated || !id || !job || promotionClickSent.current) return
    promotionClickSent.current = true
    ApiClient.recordPromotionClick(id, 'job', 'view').catch(() => {})
  }, [isAuthenticated, id, job])

  const { reasons, match, personalised } = useContentRanking(job)
  const similar = useSimilarContent('jobs', job, {
    getDeadline: (row) => row?.dates?.applicationDeadline,
  })

  if (loading) return <ContentDetailSkeleton />
  if (error || !job) {
    return (
      <div className="min-h-screen bg-page pb-20">
        <ErrorState isNetworkError onRetry={() => getJob()} />
      </div>
    )
  }

  const host = applyHost(job.url)
  const place = locationLine(job.location)
  const deadline = job.dates?.applicationDeadline

  const closing = closingLine(deadline)
  const pay = payLine(job)

  const reminder = listingReminder({ path: `/jobs/${job._id}`, title: job.title, deadline })
  const gets: string[] = Array.isArray(job.benefits) ? job.benefits : []

  const subtitle = [job.company, personalised && match !== null ? `${match}% match` : null]
    .filter(Boolean)
    .join(' · ')

  const asks = (Array.isArray(job.requirements) ? job.requirements : [])
    .filter((text: unknown): text is string => typeof text === 'string' && text.trim() !== '')
    .map((text: string) => ({ text }))

  const applyButton = !job.url ? (
    <p className="py-4 text-center text-sm text-muted-foreground">
      No application link on this listing yet.
    </p>
  ) : !isAuthenticated ? (
    <GuestApplyButton kind="job" id={id} href={cleanUrl(job.url)} label={host ? `Apply on ${host}` : 'Apply now'} />
  ) : (
    <Button asChild size="lg" className="h-14 w-full rounded-full text-base font-bold">
      <a
        href={cleanUrl(job.url)}
        data-outbound="apply"
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleApplyClick}
      >
        <span className="truncate">{host ? `Apply on ${host}` : 'Apply now'}</span>
        <RiExternalLinkLine className="h-4 w-4 flex-shrink-0" aria-hidden />
      </a>
    </Button>
  )

  return (
    <ListingPage
      kind="job"
      id={id}
      hero={<ListingHero item={{ ...job, type: 'job' }} site={host} />}
      title={job.title}
      subtitle={subtitle}
      logo={<CompanyLogoBadge job={{ ...job, type: 'job' }} />}
      facts={jobFacts(job)}
      action={applyButton}
      showActionBar={Boolean(job.url)}
      playlists={<ListingPlaylists type="job" id={String(job._id)} />}
      actionNote={closing ? <ClosingNote line={closing} /> : 'No closing date published. Check the source before you plan around it.'}
      engagement={
        <EngagementActions
          variant="panel"
          type="jobs"
          id={id}
          likeCount={job.metrics?.likeCount ?? 0}
          metrics={job.metrics}
          onAddToPlaylist={() => setShowPlaylistModal(true)}
          reminder={reminder ? <AddToCalendar variant="button" item={reminder} /> : null}
        />
      }
      next={
        <>
          <Recommended kind="job" id={job._id} />
          <MoreLikeThis kind="job" items={similar} />
        </>
      }
      channels={<EngagementActions variant="channels" type="jobs" id={id} />}
      overlays={
        <>
          <AddToPlaylistModal
            isOpen={showPlaylistModal}
            onClose={() => setShowPlaylistModal(false)}
            item={{
              _id: job._id,
              title: job.title,
              type: 'job',
              company: job.company,
              description: job.description,
            }}
            onItemAddedToPlaylist={() => {
              void ApiClient.recordFeedPlaylistAdd('job', job._id)
            }}
          />

        </>
      }
    >
      <CheckCard title="Does this fit you?" items={asks} />
      {asks.length === 0 && job.description && <Lead>{job.description}</Lead>}

      <FoldList>
        {(gets.length > 0 || pay || job.experienceLevel || job.dates?.startDate) && (
          <Fold label="What you get">
            <FactList>
              {pay && <Fact icon={RiMoneyDollarCircleLine} label="Pay">{pay}</Fact>}
              {job.jobType && <Fact icon={RiBriefcaseLine} label="Type">{readable(job.jobType)}</Fact>}
              {job.experienceLevel && <Fact icon={RiBriefcaseLine} label="Level">{readable(job.experienceLevel)}</Fact>}
              {job.dates?.startDate && <Fact icon={RiTimeLine} label="Start">{formatDate(job.dates.startDate)}</Fact>}
            </FactList>
            {gets.length > 0 && (
              <div className="mt-3 first:mt-0">
                <BulletList items={gets} />
              </div>
            )}
          </Fold>
        )}

        {job.description && (
          <Fold label="About the role">
            <DetailProse>{job.description}</DetailProse>
            {job.tags?.length > 0 && <TagRow tags={job.tags} className="mt-4" />}
          </Fold>
        )}

        {/* The boxes name one place; this is for the others and the street. */}
        {placeNeedsMore(job.location) && !job.location.isRemote && (
          <Fold label="Location">
            <p className="text-[15px] text-muted-foreground">
              {place}
              {job.location.address && <span className="mt-1 block">{job.location.address}</span>}
            </p>
          </Fold>
        )}

        {personalised && (
          <Fold label="Why you're seeing this">
            <WhyCard bare reasons={reasons} match={match} />
          </Fold>
        )}
      </FoldList>
    </ListingPage>
  )
}

export default function JobDetail(props: JobPageProps) {
  return <JobPageContent {...props} />
}
