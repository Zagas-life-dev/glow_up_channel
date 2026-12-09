"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  RiExternalLinkLine,
  RiMapPinLine,
  RiMoneyDollarCircleLine,
  RiTimeLine,
  RiBriefcaseLine,
  RiAddLine,
} from 'react-icons/ri'
import { toast } from 'sonner'
import EngagementActions from '@/components/engagement-actions'
import GuestApplyButton from '@/components/guest-apply-button'
import ContentDetailSkeleton from '@/components/skeletons/content-detail-skeleton'
import ErrorState from '@/components/error-state'
import AddToPlaylistModal from '@/components/add-to-playlist-modal'
import { ListingPlaylists } from '@/components/content-detail/listing-playlists'
import { DetailHero } from '@/components/content-detail/detail-hero'
import { ContentDetailShell } from '@/components/content-detail/detail-shell'
import {
  BulletList,
  DetailProse,
  DetailSection,
  Fact,
  FactList,
  SimilarList,
  TagRow,
  WhyCard,
} from '@/components/content-detail/sections'
import {
  applyHost,
  composeTiles,
  deadlineTile,
  formatDate,
  formatShortDate,
  locationLine,
  type StatTile,
} from '@/lib/content-detail/format'
import { useContentRanking, useSimilarContent } from '@/hooks/use-content-detail'
import { cleanUrl } from '@/lib/url-utils'
import { useAuth } from '@/lib/auth-context'
import { trackApply, trackContentView } from '@/lib/tracking'
import ApiClient from '@/lib/api-client'
import { formatListingPrice } from '@/lib/currency/listing-price'
import { useOptionalTracker } from '@/contexts/tracker-context'
import { markValueMoment } from '@/lib/push-ask'
import { shareOrCopy } from "@/lib/share-links"
import { DeadlineNote } from '@/components/add-to-calendar'
import { getSiteUrl } from '@/lib/site-url'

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

/**
 * The three numbers worth reading before anything else.
 *
 * Built only from what the listing actually carries, so a sparse scraped record
 * renders fewer tiles rather than confident-looking guesses.
 */
function buildStatTiles(job: any): StatTile[] {
  const optional: StatTile[] = []

  const pay = payLine(job)
  if (pay) optional.push({ label: 'Pay', value: pay })

  if (job.jobType) optional.push({ label: 'Type', value: String(job.jobType) })

  const place = locationLine(job.location)
  if (place) optional.push({ label: 'Where', value: place })

  if (job.experienceLevel) {
    optional.push({ label: 'Level', value: String(job.experienceLevel) })
  }

  return composeTiles(optional, deadlineTile(job.dates?.applicationDeadline))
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

  const handleShare = useCallback(async () => {
    if (typeof window === 'undefined' || !id) return
    // A fresh attributed link per share (lib/share-links), never the address bar.
    const used = await shareOrCopy({
      path: `/jobs/${id}`,
      contentType: 'job',
      contentId: String(id),
      title: job?.title ?? 'Job',
    })
    if (used === 'copy') toast.success('Link copied')
  }, [job, id])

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

  const eyebrow = [
    String(job.jobType || 'Job'),
    deadline ? `Apply by ${formatShortDate(deadline)}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const subtitle = [job.company, place].filter(Boolean).join(' · ')
  const tiles = buildStatTiles(job)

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

  const addToPlaylistButton = isAuthenticated ? (
    <button
      type="button"
      onClick={() => setShowPlaylistModal(true)}
      className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full border-[1.5px] border-border bg-card text-foreground transition-colors hover:border-up-border-hover"
      aria-label="Add to a playlist"
    >
      <RiAddLine className="h-5 w-5" aria-hidden />
    </button>
  ) : null

  const similarRows = similar.map((row) => {
    const rowAny = row as any
    const closes = rowAny.dates?.applicationDeadline
    const meta = [payLine(rowAny), closes ? `closes ${formatShortDate(closes)}` : null]
      .filter(Boolean)
      .join(' · ')
    return { _id: row._id, title: String(rowAny.title ?? 'Untitled'), meta: meta || null }
  })

  return (
    <ContentDetailShell
      hero={
        <DetailHero
          eyebrow={eyebrow}
          title={job.title}
          flyer={((job as { image?: string | null }).image) ? { url: (job as { image?: string | null }).image as string, site: applyHost(job.url) } : null}
          subtitle={subtitle}
          tiles={tiles}
          accent="orange"
          onShare={handleShare}
        />
      }
      action={applyButton}
      secondaryAction={addToPlaylistButton}
      playlists={<ListingPlaylists type="job" id={String(job._id)} addButton={addToPlaylistButton} />}
      guestGate={id ? { kind: 'job', id } : undefined}
      actionNote={deadline ? <DeadlineNote label={`Closes ${formatDate(deadline)}`} item={{ title: `Deadline: ${job.title}`, url: `${getSiteUrl()}/jobs/${job._id}`, start: deadline, allDay: true }} /> : null}
      rail={
        similarRows.length > 0 ? (
          <div className="rounded-[1.5rem] border border-border/70 bg-card/60 p-5">
            <SimilarList items={similarRows} basePath="/jobs" label="Similar, also open" />
          </div>
        ) : null
      }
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
      {personalised && (
        <WhyCard
          reasons={reasons}
          match={match}
          caveat={
            !deadline
              ? 'No closing date published — check the source before you plan around it.'
              : null
          }
        />
      )}

      {job.tags?.length > 0 && <TagRow tags={job.tags} />}

      {job.description && (
        <DetailSection label="About the role">
          <DetailProse>{job.description}</DetailProse>
        </DetailSection>
      )}

      {job.requirements?.length > 0 && (
        <DetailSection label="Requirements">
          <BulletList items={job.requirements} />
        </DetailSection>
      )}

      {job.benefits?.length > 0 && (
        <DetailSection label="What you get">
          <BulletList items={job.benefits} />
        </DetailSection>
      )}

      {(job.pay?.amount || job.jobType || job.experienceLevel) && (
        <DetailSection label="The offer">
          <FactList>
            {job.pay?.amount && (
              <Fact icon={RiMoneyDollarCircleLine} label="Pay">
                {payLine(job)}
              </Fact>
            )}
            {job.jobType && (
              <Fact icon={RiBriefcaseLine} label="Type">
                <span className="capitalize">{job.jobType}</span>
              </Fact>
            )}
            {job.experienceLevel && (
              <Fact icon={RiBriefcaseLine} label="Level">
                <span className="capitalize">{job.experienceLevel}</span>
              </Fact>
            )}
          </FactList>
        </DetailSection>
      )}

      {deadline && (
        <DetailSection label="Important dates">
          <FactList>
            <Fact icon={RiTimeLine} label="Deadline">{formatDate(deadline)}</Fact>
            {job.dates?.startDate && (
              <Fact icon={RiTimeLine} label="Start">{formatDate(job.dates.startDate)}</Fact>
            )}
          </FactList>
        </DetailSection>
      )}

      {job.location && typeof job.location === 'object' && !job.location.isRemote && (
        <DetailSection label="Location">
          <p className="text-[15px] text-muted-foreground">
            {place || '—'}
            {job.location.address && <span className="mt-1 block">{job.location.address}</span>}
          </p>
        </DetailSection>
      )}

      {job.location?.isRemote && (
        <DetailSection label="Location">
          <FactList>
            <Fact icon={RiMapPinLine} label="Remote">Open to anyone</Fact>
          </FactList>
        </DetailSection>
      )}

      {/* Phones read the related list inline; desktop gets it in the rail. */}
      <SimilarList
        items={similarRows}
        basePath="/jobs"
        label="Similar, also open"
        className="lg:hidden"
      />

      {id && (
        <div className="border-t border-border/60 pt-4">
          <EngagementActions
            type="jobs"
            id={id}
            likeCount={job.metrics?.likeCount ?? 0}
          />
        </div>
      )}
    </ContentDetailShell>
  )
}

export default function JobDetail(props: JobPageProps) {
  return <JobPageContent {...props} />
}
