"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import { Button } from '@/components/ui/button'
import {
  RiExternalLinkLine,
  RiCalendarLine,
  RiMapPinLine,
  RiTimeLine,
} from 'react-icons/ri'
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
  CheckCard,
  ClosingNote,
  DetailProse,
  Fact,
  FactList,
  Fold,
  FoldList,
  SimilarList,
  TrustBar,
  WhyCard,
} from '@/components/content-detail/sections'
import {
  applyHost,
  closingLine,
  formatDate,
  formatShortDate,
  locationLine,
  money,
  whoCanApply,
} from '@/lib/content-detail/format'
import { useContentRanking, useSimilarContent } from '@/hooks/use-content-detail'
import { cleanUrl } from '@/lib/url-utils'
import { useAuth } from '@/lib/auth-context'
import { trackApply, trackContentView } from '@/lib/tracking'
import ApiClient from '@/lib/api-client'
import { useOptionalTracker } from '@/contexts/tracker-context'
import { markValueMoment } from '@/lib/push-ask'
import { AddToCalendar } from '@/components/add-to-calendar'
import { getSiteUrl } from '@/lib/site-url'

type OpportunityPageProps = {
  id: string
  /**
   * The listing as the server fetched it for this request. Rendering from it
   * puts the whole page in the first HTML, which is what crawlers and AI
   * readers that do not run JavaScript get. Null when that fetch failed.
   */
  initialOpportunity: any | null
}

/** The nouns "About this …" can use; anything else a scraper sends reads as "opportunity". */
const NOUNS = ['scholarship', 'grant', 'fellowship', 'internship', 'competition', 'accelerator', 'bootcamp', 'award']

function OpportunityPageContent({ id, initialOpportunity }: OpportunityPageProps) {
  const { isAuthenticated } = useAuth()
  const tracker = useOptionalTracker()
  const [opportunity, setOpportunity] = useState<any>(initialOpportunity)
  const [loading, setLoading] = useState(!initialOpportunity)
  const [error, setError] = useState(false)
  const [showPlaylistModal, setShowPlaylistModal] = useState(false)
  const promotionClickSent = useRef(false)

  const getOpportunity = useCallback(async (quiet = false) => {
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
        void ApiClient.recordFeedContentView('opportunity', id, 'detail_page')
        if (isAuthenticated) trackContentView('opportunity', id)
        return
      }
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/opportunities/${id}`, { cache: 'no-store' })
      if (!response.ok) { if (!quiet) setError(true); return }
      const result = await response.json()
      if (!result.success) { if (!quiet) setError(true); return }
      setOpportunity(result.data.opportunity)
      // Report the view. The GET above no longer increments anything — it fires for
      // server renders, prefetches and crawlers alike — so this beacon is what counts,
      // deduplicated server-side to one view per viewer per day. Signed-out visitors
      // count too; only the recommender needs an account.
      void ApiClient.recordFeedContentView('opportunity', id, 'detail_page')
      if (isAuthenticated) trackContentView('opportunity', id)
    } catch { if (!quiet) setError(true) } finally { setLoading(false) }
  }, [id, isAuthenticated])

  useEffect(() => { if (id) getOpportunity(Boolean(initialOpportunity)) }, [id, getOpportunity, initialOpportunity])

  // Record promoted click once per page load when signed in (backend applies daily cap)
  useEffect(() => {
    if (!isAuthenticated || !id || !opportunity || promotionClickSent.current) return
    promotionClickSent.current = true
    ApiClient.recordPromotionClick(id, 'opportunity', 'view').catch(() => {})
  }, [isAuthenticated, id, opportunity])

  const { reasons, match, personalised } = useContentRanking(opportunity)
  const similar = useSimilarContent('opportunities', opportunity, {
    getDeadline: (row) => row?.dates?.applicationDeadline,
  })

  if (loading) return <ContentDetailSkeleton />
  if (error || !opportunity) {
    return (
      <div className="min-h-screen bg-page pb-20">
        <ErrorState isNetworkError onRetry={() => getOpportunity()} />
      </div>
    )
  }

  const applyUrl =
    opportunity.url ||
    opportunity.applicationLink ||
    opportunity.application_link ||
    opportunity.externalUrl ||
    opportunity.externalLink
  const host = applyHost(applyUrl)

  const place = locationLine(opportunity.location)
  const subtitle = [
    opportunity.organization || opportunity.provider,
    place,
    money(opportunity.financial) ?? (opportunity.financial?.isPaid ? 'Funded' : null),
    personalised && match !== null ? `${match}% match` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const deadline = opportunity.dates?.applicationDeadline
  const closing = closingLine(deadline)
  const noun = NOUNS.find((n) => n === String(opportunity.type || opportunity.category || '').toLowerCase()) ?? 'opportunity'

  const eligibility = opportunity.eligibility || opportunity.requirements?.other || null

  const checks = whoCanApply(opportunity)
  // Unlabelled points are the eligibility text itself, already shown in full.
  const eligibilityInCard = checks.length > 0 && !checks[0].label
  // Listings with no clean points open with the full text instead of only headings.
  const openText = checks.length === 0

  // Trust signals render only when the backend actually sends them — an unchecked
  // link must never be shown as a checked one.
  const linkCheckedAt = opportunity.linkCheckedAt || opportunity.lastCheckedAt
  const isVerified = opportunity.isVerified ?? opportunity.verified
  const scamReports = opportunity.scamReportCount ?? opportunity.reportCount
  const trustParts = [
    linkCheckedAt ? `Link checked ${formatShortDate(linkCheckedAt)}` : null,
    isVerified === true ? 'verified' : null,
    typeof scamReports === 'number' ? `${scamReports} scam reports` : null,
  ].filter(Boolean) as string[]

  const applyButton = applyUrl ? (
    !isAuthenticated ? (
      <GuestApplyButton kind="opportunity" id={id} href={cleanUrl(applyUrl)} label={host ? `Apply on ${host}` : 'Apply now'} />
    ) : (
      <Button asChild size="lg" className="h-14 w-full rounded-full text-base font-bold">
        <a
          href={cleanUrl(applyUrl)}
          data-outbound="apply"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            ApiClient.recordPromotionClick(id, 'opportunity', 'apply').catch(() => {})
            ApiClient.recordApply('opportunity', id).catch(() => {})
            trackApply('opportunity', id)
            markValueMoment('apply', id)
            // Arms the honesty tracker: this is the last moment the platform can
            // see anything, so the exit is recorded before the browser leaves.
            void tracker?.startTracking('opportunity', id, 'apply_button')
          }}
        >
          <span className="truncate">{host ? `Apply on ${host}` : 'Apply now'}</span>
          <RiExternalLinkLine className="h-4 w-4 flex-shrink-0" aria-hidden />
        </a>
      </Button>
    )
  ) : (
    <p className="py-4 text-center text-sm text-muted-foreground">
      No application link on this listing yet.
    </p>
  )

  const similarRows = similar.map((row) => {
    const rowAny = row as any
    const closes = rowAny.dates?.applicationDeadline
    return {
      _id: row._id,
      title: String(rowAny.title ?? 'Untitled'),
      meta: money(rowAny.financial),
      date: closes ? formatShortDate(closes) : null,
    }
  })

  return (
    <ContentDetailShell
      report={{ contentType: "opportunity", contentId: id }}
      hero={
        <DetailHero
          compact
          title={opportunity.title}
          flyer={((opportunity as { image?: string | null }).image) ? { url: (opportunity as { image?: string | null }).image as string, site: applyHost(applyUrl) } : null}
          subtitle={subtitle}
        />
      }
      action={applyButton}
      showActionBar={Boolean(applyUrl)}
      playlists={<ListingPlaylists type="opportunity" id={String(opportunity._id)} />}
      actionNote={closing ? <ClosingNote line={closing} /> : 'No closing date published. Check the source before you plan around it.'}
      engagement={
        <EngagementActions
          variant="panel"
          type="opportunities"
          id={id}
          likeCount={opportunity.metrics?.likeCount ?? 0}
          metrics={opportunity.metrics}
          onAddToPlaylist={() => setShowPlaylistModal(true)}
          reminder={
            closing && deadline ? (
              <AddToCalendar
                variant="button"
                item={{ title: `Deadline: ${opportunity.title}`, url: `${getSiteUrl()}/opportunities/${opportunity._id}`, start: deadline, allDay: true }}
              />
            ) : null
          }
        />
      }
      rail={
        similarRows.length > 0 ? (
          <div className="rounded-[1.5rem] border border-border/70 bg-card/60 p-5">
            <SimilarList items={similarRows} basePath="/opportunities" label="Similar, also open" />
          </div>
        ) : null
      }
      overlays={
        <>
          <AddToPlaylistModal
            isOpen={showPlaylistModal}
            onClose={() => setShowPlaylistModal(false)}
            item={{
              _id: opportunity._id,
              title: opportunity.title,
              type: 'opportunity',
              organization: opportunity.organization || opportunity.provider,
              description: opportunity.description,
            }}
            onItemAddedToPlaylist={() => {
              void ApiClient.recordFeedPlaylistAdd('opportunity', opportunity._id)
            }}
          />

        </>
      }
    >
      <CheckCard title="Who can apply" items={checks} />

      <TrustBar parts={trustParts} />

      <FoldList>
        {opportunity.description && (
          <Fold label={`About this ${noun}`} defaultOpen={openText}>
            <DetailProse>{opportunity.description}</DetailProse>
          </Fold>
        )}

        {eligibility && !eligibilityInCard && (
          <Fold label="Eligibility, word for word from the source" defaultOpen={openText}>
            <DetailProse>{eligibility}</DetailProse>
          </Fold>
        )}

        {opportunity.financial?.benefits?.length > 0 && (
          <Fold label="What you get">
            <BulletList items={opportunity.financial.benefits} />
          </Fold>
        )}

        {/* The deadline is under the action already; this is for the rest. */}
        {(opportunity.dates?.startDate || opportunity.dates?.endDate || opportunity.dates?.duration) && (
          <Fold label="Important dates">
            <FactList>
              {deadline && <Fact icon={RiTimeLine} label="Deadline">{formatDate(deadline)}</Fact>}
              {opportunity.dates.startDate && (
                <Fact icon={RiCalendarLine} label="Start">{formatDate(opportunity.dates.startDate)}</Fact>
              )}
              {opportunity.dates.endDate && (
                <Fact icon={RiCalendarLine} label="End">{formatDate(opportunity.dates.endDate)}</Fact>
              )}
              {opportunity.dates.duration && (
                <Fact icon={RiTimeLine} label="Duration">{opportunity.dates.duration}</Fact>
              )}
            </FactList>
          </Fold>
        )}

        {/* The place is in the header; a street address is the part that is not. */}
        {opportunity.location?.address && (
          <Fold label="Location">
            <p className="text-[15px] text-muted-foreground">
              {place}
              <span className="mt-1 block">{opportunity.location.address}</span>
            </p>
          </Fold>
        )}

        {personalised && (
          <Fold label="Why you're seeing this">
            <WhyCard bare reasons={reasons} match={match} />
          </Fold>
        )}
      </FoldList>

      {/* Phones read the related list inline; desktop gets it in the rail. */}
      <SimilarList
        items={similarRows}
        basePath="/opportunities"
        label="Similar, also open"
        className="lg:hidden"
      />

      {id && <EngagementActions variant="channels" type="opportunities" id={id} />}
    </ContentDetailShell>
  )
}

export default function OpportunityDetail(props: OpportunityPageProps) {
  return <OpportunityPageContent {...props} />
}
