"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  RiExternalLinkLine,
  RiCalendarLine,
  RiTimeLine,
  RiGroupLine,
  RiCheckboxCircleLine,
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
  ClosingNote,
  DetailProse,
  DetailSection,
  Fact,
  FactList,
  Fold,
  FoldList,
  SimilarList,
  TagRow,
  WhyCard,
} from '@/components/content-detail/sections'
import {
  closingLine,
  formatDate,
  formatDateTime,
  formatShortDate,
  locationLine,
  applyHost,
} from '@/lib/content-detail/format'
import { useContentRanking, useSimilarContent } from '@/hooks/use-content-detail'
import { cleanUrl } from '@/lib/url-utils'
import { useAuth } from '@/lib/auth-context'
import { trackApply, trackContentView } from '@/lib/tracking'
import ApiClient from '@/lib/api-client'
import { formatListingPrice } from '@/lib/currency/listing-price'
import { useOptionalTracker } from '@/contexts/tracker-context'
import { markValueMoment } from '@/lib/push-ask'
import { AddToCalendar } from '@/components/add-to-calendar'
import { getSiteUrl } from '@/lib/site-url'

type EventPageProps = {
  id: string
  /**
   * The listing as the server fetched it for this request. Rendering from it
   * puts the whole page in the first HTML, which is what crawlers and AI
   * readers that do not run JavaScript get. Null when that fetch failed.
   */
  initialEvent: any | null
}

const ACCENT_ICON = 'text-up-orange-ink'

/** The registration deadline, or the start date when there is no separate one. */
function closingDate(event: any): string | undefined {
  return event?.dates?.registrationDeadline || event?.dates?.startDate || undefined
}

/** "₦5,000", "Free", or null when the listing says neither. */
function priceLine(event: any): string | null {
  // Formatted through the shared reader: a missing currency used to default to
  // NGN, which relabelled every event priced in cedi or shillings as naira.
  if (event.isPaid && event.price) return formatListingPrice(event, null, null).primary ?? 'Paid'
  if (event.isPaid) return 'Paid'
  return event.isPaid === false || !event.price ? 'Free' : null
}

function EventPageContent({ id, initialEvent }: EventPageProps) {
  const { isAuthenticated } = useAuth()
  const [event, setEvent] = useState<any>(initialEvent)
  const [loading, setLoading] = useState(!initialEvent)
  const [error, setError] = useState(false)
  const [showPlaylistModal, setShowPlaylistModal] = useState(false)
  const promotionClickSent = useRef(false)
  const tracker = useOptionalTracker()

  /**
   * Shared by the rail and phone-bar register buttons.
   *
   * Registering is an exit like any other, so it arms the tracker too — the
   * question on the way back just becomes "did you register?" rather than
   * "did you get it in?".
   */
  const handleRegisterClick = useCallback(() => {
    ApiClient.recordPromotionClick(id, 'event', 'apply').catch(() => {})
    // Registering for an event is this page's apply.
    trackApply('event', id)
    markValueMoment('apply', id)
    void tracker?.startTracking('event', id, 'register_button')
  }, [id, tracker])

  const getEvent = useCallback(async (quiet = false) => {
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
        void ApiClient.recordFeedContentView('event', id, 'detail_page')
        if (isAuthenticated) trackContentView('event', id)
        return
      }
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/events/${id}`, { cache: 'no-store' })
      if (!response.ok) { if (!quiet) setError(true); return }
      const result = await response.json()
      if (!result.success) { if (!quiet) setError(true); return }
      setEvent(result.data.event)
      // Report the view. The GET above no longer increments anything — it fires for
      // server renders, prefetches and crawlers alike — so this beacon is what counts,
      // deduplicated server-side to one view per viewer per day. Signed-out visitors
      // count too; only the recommender needs an account.
      void ApiClient.recordFeedContentView('event', id, 'detail_page')
      if (isAuthenticated) trackContentView('event', id)
    } catch { if (!quiet) setError(true) } finally { setLoading(false) }
  }, [id, isAuthenticated])

  useEffect(() => { if (id) getEvent(Boolean(initialEvent)) }, [id, getEvent, initialEvent])

  useEffect(() => {
    if (!isAuthenticated || !id || !event || promotionClickSent.current) return
    promotionClickSent.current = true
    ApiClient.recordPromotionClick(id, 'event', 'view').catch(() => {})
  }, [isAuthenticated, id, event])

  const { reasons, match, personalised } = useContentRanking(event)
  const similar = useSimilarContent('events', event, { getDeadline: (row) => closingDate(row) })

  if (loading) return <ContentDetailSkeleton />
  if (error || !event) {
    return (
      <div className="min-h-screen bg-page pb-20">
        <ErrorState isNetworkError onRetry={() => getEvent()} />
      </div>
    )
  }

  const registrationUrl =
    event.url || event.registrationLink || event.externalUrl || event.externalLink

  const isRegistrationOpen = () => {
    if (!event.dates?.registrationDeadline) return true
    return new Date(event.dates.registrationDeadline) > new Date()
  }

  const registrationOpen = isRegistrationOpen()
  const host = applyHost(registrationUrl)
  const place = locationLine(event.location)

  const timeZone = event.dates?.timezone
  // What the line under the button counts down to: registration while it is open, then the start.
  const registrationDate = registrationOpen ? event.dates?.registrationDeadline : null
  const countsTo = registrationDate
    ? closingLine(registrationDate, { open: 'Registration closes', closed: 'Registration closed', timeZone })
    : closingLine(event.dates?.startDate, { open: 'Starts', closed: 'Started', timeZone })

  const subtitle = [
    event.organizer,
    place,
    // Said here only when the line under the button is about registration.
    registrationDate && event.dates?.startDate ? `Starts ${formatShortDate(event.dates.startDate, timeZone)}` : null,
    priceLine(event),
    personalised && match !== null ? `${match}% match` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const registerButton = !registrationUrl ? (
    <p className="py-4 text-center text-sm text-muted-foreground">
      No registration link on this listing yet.
    </p>
  ) : !registrationOpen ? (
    <p className="py-4 text-center text-sm text-muted-foreground">
      Registration closed {formatDate(event.dates.registrationDeadline, event.dates.timezone)}.
    </p>
  ) : !isAuthenticated ? (
    <GuestApplyButton kind="event" id={id} href={cleanUrl(registrationUrl)} label={host ? `Register on ${host}` : 'Register'} wallLabel="Sign in to register" />
  ) : (
    <Button asChild size="lg" className="h-14 w-full rounded-full text-base font-bold">
      <a
        href={cleanUrl(registrationUrl)}
        data-outbound="apply"
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleRegisterClick}
      >
        <span className="truncate">{host ? `Register on ${host}` : 'Register'}</span>
        <RiExternalLinkLine className="h-4 w-4 flex-shrink-0" aria-hidden />
      </a>
    </Button>
  )

  const similarRows = similar.map((row) => {
    const rowAny = row as any
    const starts = rowAny.dates?.startDate
    return {
      _id: row._id,
      title: String(rowAny.title ?? 'Untitled'),
      date: starts ? formatShortDate(starts) : null,
    }
  })

  return (
    <ContentDetailShell
      report={{ contentType: "event", contentId: id }}
      hero={
        <DetailHero
          compact
          title={event.title}
          flyer={((event as { image?: string | null }).image) ? { url: (event as { image?: string | null }).image as string, site: applyHost(registrationUrl) } : null}
          subtitle={subtitle}
        />
      }
      action={registerButton}
      showActionBar={Boolean(registrationUrl) && registrationOpen}
      playlists={<ListingPlaylists type="event" id={String(event._id)} />}
      actionNote={countsTo ? <ClosingNote line={countsTo} /> : 'No start date published. Check the source before you plan around it.'}
      engagement={
        <EngagementActions
          variant="panel"
          type="events"
          id={id}
          likeCount={event.metrics?.likeCount ?? 0}
          metrics={event.metrics}
          onAddToPlaylist={() => setShowPlaylistModal(true)}
          reminder={
            registrationDate ? (
              <AddToCalendar
                variant="button"
                item={{ title: `Register: ${event.title}`, url: `${getSiteUrl()}/events/${event._id}`, start: registrationDate, allDay: true }}
              />
            ) : event.dates?.startDate ? (
              <AddToCalendar
                variant="button"
                item={{ title: event.title, url: `${getSiteUrl()}/events/${event._id}`, start: event.dates.startDate, end: event.dates.endDate ?? null }}
              />
            ) : null
          }
        />
      }
      rail={
        similarRows.length > 0 ? (
          <div className="rounded-[1.5rem] border border-border/70 bg-card/60 p-5">
            <SimilarList items={similarRows} basePath="/events" label="Similar, also open" />
          </div>
        ) : null
      }
      overlays={
        <>
          <AddToPlaylistModal
            isOpen={showPlaylistModal}
            onClose={() => setShowPlaylistModal(false)}
            item={{
              _id: event._id,
              title: event.title,
              type: 'event',
              organization: event.organizer,
              description: event.description,
            }}
            onItemAddedToPlaylist={() => {
              void ApiClient.recordFeedPlaylistAdd('event', event._id)
            }}
          />

        </>
      }
    >
      {(event.dates?.startDate || event.dates?.endDate || event.dates?.registrationDeadline) && (
        <DetailSection label="Schedule">
          <FactList>
            {event.dates.startDate && (
              <Fact icon={RiCalendarLine} label="Start" iconClassName={ACCENT_ICON}>
                {formatDateTime(event.dates.startDate, event.dates.timezone)}
              </Fact>
            )}
            {event.dates.endDate && (
              <Fact icon={RiCalendarLine} label="End" iconClassName={ACCENT_ICON}>
                {formatDateTime(event.dates.endDate, event.dates.timezone)}
              </Fact>
            )}
            {event.dates.registrationDeadline && (
              <Fact icon={RiTimeLine} label="Registration" iconClassName={ACCENT_ICON}>
                {formatDateTime(event.dates.registrationDeadline, event.dates.timezone)}
                {!registrationOpen && (
                  <Badge className="ml-2 border-0 bg-up-fill text-[10px] text-muted-foreground">Closed</Badge>
                )}
              </Fact>
            )}
            {event.dates.timezone && (
              <Fact icon={RiTimeLine} label="Timezone" iconClassName={ACCENT_ICON}>
                {event.dates.timezone}
              </Fact>
            )}
          </FactList>
        </DetailSection>
      )}

      {/* Events rarely carry requirements to lead with, so the description stays open. */}
      <FoldList>
        {event.description && (
          <Fold label="About this event" defaultOpen>
            <DetailProse>{event.description}</DetailProse>
            {event.tags?.length > 0 && <TagRow tags={event.tags} className="mt-4" />}
          </Fold>
        )}

        {event.agenda && (
          <Fold label="Agenda">
            {typeof event.agenda === 'string' ? (
              <DetailProse>{event.agenda}</DetailProse>
            ) : Array.isArray(event.agenda) ? (
              <ul className="space-y-2 text-[15px]">
                {event.agenda.map((item: any, i: number) => (
                  <li key={i} className="flex gap-2.5">
                    <RiTimeLine className={`mt-0.5 h-4 w-4 flex-shrink-0 ${ACCENT_ICON}`} aria-hidden />
                    <div className="min-w-0">
                      {item.time && (
                        <span className="font-medium text-foreground">{item.time} — </span>
                      )}
                      <span className="text-muted-foreground">{item.title || item}</span>
                      {item.description && (
                        <p className="mt-0.5 text-[13px] text-muted-foreground">{item.description}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </Fold>
        )}

        {/* Ingested records often carry these objects with every field empty; an
            empty heading, or "0 attending", reads as a fact to crawlers. */}
        {(event.requirements?.ageRange ||
          event.requirements?.skillLevel ||
          event.requirements?.prerequisites?.length > 0 ||
          event.requirements?.equipment?.length > 0) && (
          <Fold label="Requirements">
            <FactList>
              {event.requirements.ageRange && (
                <Fact icon={RiGroupLine} label="Age" iconClassName={ACCENT_ICON}>
                  {event.requirements.ageRange}
                </Fact>
              )}
              {event.requirements.skillLevel && (
                <Fact icon={RiCheckboxCircleLine} label="Skill" iconClassName={ACCENT_ICON}>
                  {event.requirements.skillLevel}
                </Fact>
              )}
              {event.requirements.prerequisites?.length > 0 && (
                <Fact icon={RiCheckboxCircleLine} label="Prerequisites" iconClassName={ACCENT_ICON}>
                  {event.requirements.prerequisites.join(', ')}
                </Fact>
              )}
              {event.requirements.equipment?.length > 0 && (
                <Fact icon={RiCheckboxCircleLine} label="Equipment" iconClassName={ACCENT_ICON}>
                  {event.requirements.equipment.join(', ')}
                </Fact>
              )}
            </FactList>
          </Fold>
        )}

        {(event.capacity?.maxAttendees > 0 || event.capacity?.currentAttendees > 0 || event.capacity?.isFull) && (
          <Fold label="Capacity">
            <p className="text-[15px] text-muted-foreground">
              {[
                event.capacity.maxAttendees > 0 ? `Max ${event.capacity.maxAttendees}` : null,
                event.capacity.currentAttendees > 0 ? `${event.capacity.currentAttendees} attending` : null,
              ].filter(Boolean).join(' · ')}
              {event.capacity.isFull && (
                <Badge className="ml-2 border-0 bg-up-fill text-[10px] text-muted-foreground">Full</Badge>
              )}
            </p>
          </Fold>
        )}

        {/* Place and price are in the header; a street address is the part that is not. */}
        {event.location?.address && !event.location.isRemote && (
          <Fold label="Location">
            <p className="text-[15px] text-muted-foreground">
              {place}
              <span className="mt-1 block">{event.location.address}</span>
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
        basePath="/events"
        label="Similar, also open"
        className="lg:hidden"
      />

      {id && <EngagementActions variant="channels" type="events" id={id} />}
    </ContentDetailShell>
  )
}

export default function EventDetail(props: EventPageProps) {
  return <EventPageContent {...props} />
}
