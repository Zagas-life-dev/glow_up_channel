"use client"

import { useState, useEffect, type ReactNode } from 'react'
import { useAuth } from '@/lib/auth-context'
import ApiClient from '@/lib/api-client'
import { toast } from 'sonner'
import { trackLike, trackSave, trackShare } from '@/lib/tracking'
import { channelHref, shareOrCopy } from '@/lib/share-links'
import { cn } from '@/lib/utils'
import { useReadOnly } from '@/hooks/use-online-status'
import { promptGuestSignUp } from '@/components/sign-up-better-experience-popup'
import type { IntentKind } from '@/lib/pending-intent'
import {
  RiHeartLine,
  RiHeartFill,
  RiBookmarkLine,
  RiBookmarkFill,
  RiShareLine,
  RiWhatsappLine,
  RiTwitterXLine,
  RiTelegramLine,
  RiShareFill,
  RiEyeLine,
  RiListOrdered,
} from 'react-icons/ri'
import { markValueMoment } from '@/lib/push-ask'
import { seenOf } from '@/lib/listing-seen'

const GUEST_KIND: Record<EngagementActionsProps['type'], IntentKind> = {
  opportunities: 'opportunity',
  events: 'event',
  jobs: 'job',
  resources: 'resource',
}

interface EngagementActionsProps {
  type: 'opportunities' | 'events' | 'jobs' | 'resources'
  id: string
  externalUrl?: string
  className?: string
  /** Optional like count to display (e.g. from item.metrics.likeCount) */
  likeCount?: number
  /**
   * "row": every action on one line (resources).
   * "panel": the listing pages. Save and a reminder as buttons, then the public
   * counts (seen, likes, playlists, shares) always in sight, each one tappable.
   * "channels": only the WhatsApp, X and Telegram links, for the end of the read.
   */
  variant?: 'row' | 'panel' | 'channels'
  /** The listing's public counts, for the panel. */
  metrics?: ListingMetrics | null
  /** The panel's second button, e.g. "Remind me". */
  reminder?: ReactNode
  /** Opens the add-to-playlist dialog; guests are asked to sign up instead. */
  onAddToPlaylist?: () => void
}

interface ListingMetrics {
  viewCount?: number
  impressionCount?: number
  seenBeforeTracking?: number
  likeCount?: number
  saveCount?: number
  shareCount?: number
  playlistAddCount?: number
}

interface EngagementStatus {
  isSaved: boolean
  isLiked: boolean
}

export default function EngagementActions({
  type,
  id,
  className = '',
  likeCount: initialLikeCount = 0,
  variant = 'row',
  metrics,
  reminder,
  onAddToPlaylist,
}: EngagementActionsProps) {
  const { isAuthenticated } = useAuth()
  // Offline is read-only. Like, save and post all write to the API and nothing
  // is queued for replay, so they are removed rather than left to fail — Share
  // stays because it is the OS share sheet or the clipboard, neither of which
  // needs the network.
  const readOnly = useReadOnly()
  const [engagementStatus, setEngagementStatus] = useState<EngagementStatus>({
    isSaved: false,
    isLiked: false,
  })
  const [likeCount, setLikeCount] = useState(initialLikeCount)
  const [saveCount, setSaveCount] = useState(metrics?.saveCount ?? 0)
  const [shareCount, setShareCount] = useState(metrics?.shareCount ?? 0)
  const [justShared, setJustShared] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isStatusLoading, setIsStatusLoading] = useState(true)

  useEffect(() => {
    setLikeCount(initialLikeCount)
  }, [initialLikeCount])

  useEffect(() => {
    if (isAuthenticated && variant !== 'channels') {
      loadEngagementStatus()
    } else {
      setIsStatusLoading(false)
    }
  }, [isAuthenticated, id, variant])

  const loadEngagementStatus = async () => {
    try {
      setIsStatusLoading(true)
      const status = await ApiClient.getEngagementStatus(type, id)
      setEngagementStatus(status)
    } catch {
      // ignore
    } finally {
      setIsStatusLoading(false)
    }
  }

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isAuthenticated) {
      promptGuestSignUp(undefined, 'Sign up to like this')
      return
    }

    const promotionContentType =
      type === 'opportunities'
        ? 'opportunity'
        : type === 'events'
          ? 'event'
          : type === 'jobs'
            ? 'job'
            : 'resource'

    try {
      setIsLoading(true)
      if (engagementStatus.isLiked) {
        await ApiClient.unlikeItem(type, id)
        setEngagementStatus((prev) => ({ ...prev, isLiked: false }))
        setLikeCount((c) => Math.max(0, c - 1))
        toast.success('Removed from liked items')
      } else {
        await ApiClient.likeItem(type, id)
        setEngagementStatus((prev) => ({ ...prev, isLiked: true }))
        setLikeCount((c) => c + 1)
        toast.success('Added to liked items')
        trackLike(type === 'opportunities' ? 'opportunity' : type === 'events' ? 'event' : type === 'jobs' ? 'job' : 'resource', id)
        ApiClient.recordPromotionClick(id, promotionContentType, 'like').catch(() => {})
      }
    } catch (error: any) {
      const msg = error?.message || ''
      if (msg.includes('Authentication')) {
        toast.error('Please sign in to like items')
      } else if (
        msg.includes('inactive, unapproved, or expired') ||
        msg.includes('Cannot like inactive') ||
        msg.includes('only like active') ||
        msg.includes('applications are closed') ||
        msg.includes('deadline has passed') ||
        msg.includes('event has ended')
      ) {
        const friendly =
          type === 'jobs'
            ? 'This job is no longer active, is unapproved, or has expired.'
            : 'This item is no longer active.'
        toast.error(friendly)
      } else {
        toast.error(msg || 'Failed to update like')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isAuthenticated) {
      promptGuestSignUp({ action: 'save', kind: GUEST_KIND[type], id }, 'Sign up to save this')
      return
    }

    const promotionContentType =
      type === 'opportunities'
        ? 'opportunity'
        : type === 'events'
          ? 'event'
          : type === 'jobs'
            ? 'job'
            : 'resource'

    try {
      setIsLoading(true)
      if (engagementStatus.isSaved) {
        await ApiClient.unsaveItem(type, id)
        setEngagementStatus((prev) => ({ ...prev, isSaved: false }))
        setSaveCount((c) => Math.max(0, c - 1))
        toast.success('Removed from saved items')
      } else {
        await ApiClient.saveItem(type, id)
        setEngagementStatus((prev) => ({ ...prev, isSaved: true }))
        setSaveCount((c) => c + 1)
        toast.success('Added to saved items')
        trackSave(type === 'opportunities' ? 'opportunity' : type === 'events' ? 'event' : type === 'jobs' ? 'job' : 'resource', id)
        markValueMoment('save')
      }
    } catch (error: any) {
      if (error?.message?.includes('Authentication')) {
        toast.error('Please sign in to save items')
      } else {
        toast.error(error?.message || 'Failed to update save')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const sharePath = type === 'opportunities' ? 'opportunities' : type === 'events' ? 'events' : type === 'jobs' ? 'jobs' : 'resources'
  const shareKind = type === 'opportunities' ? 'opportunity' : type === 'events' ? 'event' : type === 'jobs' ? 'job' : 'resource'

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    // A fresh attributed link per share (lib/share-links).
    const used = await shareOrCopy({ path: `/${sharePath}/${id}`, contentType: shareKind, contentId: String(id), title: 'Share' })
    if (!used) {
      if (typeof navigator !== 'undefined' && !navigator.share) toast.error('Could not copy link')
      return
    }
    if (used === 'copy') toast.success('Link copied')
    trackShare(shareKind, id)
    ApiClient.recordPromotionClick(id, shareKind, 'share').catch(() => {})
    // The panel shows the share count, so its shares count like the feed card's do:
    // once per viewer per day, and the number moves only when the server says so.
    if (variant === 'panel') {
      void ApiClient.recordFeedShare(shareKind, id, 'detail_page').then((counted) => {
        if (counted) setShareCount((c) => c + 1)
      })
    }
    setJustShared(true)
    setTimeout(() => setJustShared(false), 1500)
  }

  // WhatsApp: the link is minted on tap, so every tap gets its own code. Setting
  // href inside the click handler happens before the browser follows it.
  const handleChannel = (channel: 'whatsapp' | 'x' | 'telegram') => (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Page titles read "Title — Org — Place | UP"; the listing title alone is enough here.
    const title = document.title.replace(/\s*\|\s*UP\s*$/, '').split(' — ')[0]
    e.currentTarget.href = channelHref(channel, { path: `/${sharePath}/${id}`, contentType: shareKind, contentId: String(id), text: title })
    trackShare(shareKind, id)
  }

  const channels = (
    <>
      {/* WhatsApp: where most UP links travel. The link unfurls as the listing's
          share card (app/og) and carries its own share code. */}
      <a
        href="https://wa.me/"
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleChannel('whatsapp')}
        aria-label="Share on WhatsApp"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-muted-foreground transition-all hover:text-foreground hover:bg-muted"
      >
        <RiWhatsappLine className="w-4 h-4" aria-hidden />
        <span className={variant === 'channels' ? undefined : 'hidden sm:inline'}>WhatsApp</span>
      </a>

      {/* X and Telegram: each tap mints its own code, like WhatsApp. */}
      <a
        href="https://x.com/"
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleChannel('x')}
        aria-label="Share on X"
        className="inline-flex items-center px-2.5 py-1.5 rounded-lg text-sm font-medium text-muted-foreground transition-all hover:text-foreground hover:bg-muted"
      >
        <RiTwitterXLine className="w-4 h-4" aria-hidden />
      </a>
      <a
        href="https://t.me/"
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleChannel('telegram')}
        aria-label="Share on Telegram"
        className="inline-flex items-center px-2.5 py-1.5 rounded-lg text-sm font-medium text-muted-foreground transition-all hover:text-foreground hover:bg-muted"
      >
        <RiTelegramLine className="w-4 h-4" aria-hidden />
      </a>
    </>
  )

  if (variant === 'channels') {
    return (
      <div className={cn('flex min-h-11 items-center gap-1', className)}>
        <span className="mr-1 text-sm font-medium text-muted-foreground">Share on</span>
        {channels}
      </div>
    )
  }

  if (variant === 'panel') {
    const seen = seenOf(metrics)
    // Not hidden while the reader's own like/save state loads: the counts are public.
    const busy = isLoading || isStatusLoading
    const countButton =
      'inline-flex h-11 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold tabular-nums text-muted-foreground transition-colors hover:bg-up-fill hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-up-orange disabled:opacity-60'
    const SaveIcon = engagementStatus.isSaved ? RiBookmarkFill : RiBookmarkLine
    const LikeIcon = engagementStatus.isLiked ? RiHeartFill : RiHeartLine
    const ShareIcon = justShared ? RiShareFill : RiShareLine

    return (
      <div className={className}>
        {!readOnly || reminder ? (
          <div className="flex gap-2.5 lg:max-w-md [&>*]:min-w-0 [&>*]:flex-1">
            {!readOnly && (
              <button
                type="button"
                onClick={handleSave}
                disabled={busy}
                aria-pressed={engagementStatus.isSaved}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-border bg-card px-4 text-[15px] font-bold text-foreground transition-colors hover:border-up-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-up-orange"
              >
                <SaveIcon className="h-[18px] w-[18px]" aria-hidden />
                {engagementStatus.isSaved ? 'Saved' : 'Save'}
                {saveCount > 0 && (
                  <span className="font-semibold tabular-nums text-muted-foreground" aria-label={`${saveCount.toLocaleString()} saves`}>
                    {saveCount.toLocaleString()}
                  </span>
                )}
              </button>
            )}
            {reminder}
          </div>
        ) : null}

        <div className="mt-2 flex items-center justify-between gap-1 lg:justify-start lg:gap-3">
          {seen > 0 && (
            <span className="inline-flex items-center gap-1.5 pl-1 text-[13px] font-bold tabular-nums text-foreground">
              <RiEyeLine className="h-[18px] w-[18px]" aria-hidden />
              {seen.toLocaleString()} seen
            </span>
          )}
          <div className="flex items-center">
            {!readOnly && (
              <button
                type="button"
                onClick={handleLike}
                disabled={busy}
                aria-pressed={engagementStatus.isLiked}
                aria-label={likeCount > 0 ? `Like, ${likeCount.toLocaleString()} likes` : 'Like'}
                className={cn(countButton, engagementStatus.isLiked && 'text-up-orange-ink [&>svg]:text-up-orange')}
              >
                <LikeIcon className="h-[18px] w-[18px]" aria-hidden />
                {likeCount > 0 && likeCount.toLocaleString()}
              </button>
            )}
            {!readOnly && onAddToPlaylist && (
              <button
                type="button"
                onClick={() =>
                  isAuthenticated
                    ? onAddToPlaylist()
                    : promptGuestSignUp({ action: 'playlist', kind: GUEST_KIND[type], id }, 'Sign up to add this to a playlist')
                }
                aria-label={
                  metrics?.playlistAddCount
                    ? `Add to a playlist, in ${metrics.playlistAddCount.toLocaleString()} playlists`
                    : 'Add to a playlist'
                }
                className={countButton}
              >
                <RiListOrdered className="h-[18px] w-[18px]" aria-hidden />
                {metrics?.playlistAddCount ? metrics.playlistAddCount.toLocaleString() : null}
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              aria-label={shareCount > 0 ? `Share, ${shareCount.toLocaleString()} shares` : 'Share'}
              className={cn(countButton, justShared && 'text-foreground')}
            >
              <ShareIcon className="h-[18px] w-[18px]" aria-hidden />
              {shareCount > 0 && shareCount.toLocaleString()}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (isStatusLoading) {
    return (
      <div className={cn('flex items-center gap-1', className)}>
        <div className="h-9 w-9 rounded-lg bg-muted animate-pulse" />
        <div className="h-9 w-9 rounded-lg bg-muted animate-pulse" />
        <div className="h-9 w-9 rounded-lg bg-muted animate-pulse" />
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {/* Like – same as feed card */}
      {!readOnly && (
      <button
        type="button"
        onClick={handleLike}
        disabled={!isAuthenticated || isLoading}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
          engagementStatus.isLiked
            ? 'text-red-500 bg-red-500/10'
            : 'text-muted-foreground hover:text-red-500 hover:bg-red-500/10'
        )}
      >
        {engagementStatus.isLiked ? (
          <RiHeartFill className="w-4 h-4 text-current" aria-hidden />
        ) : (
          <RiHeartLine className="w-4 h-4" aria-hidden />
        )}
        {likeCount > 0 && <span className="text-xs">{likeCount}</span>}
      </button>
      )}

      {/* Save – same as feed card */}
      {!readOnly && (
      <button
        type="button"
        onClick={handleSave}
        disabled={!isAuthenticated || isLoading}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
          engagementStatus.isSaved
            ? 'text-orange-500 bg-primary/10'
            : 'text-muted-foreground hover:text-orange-500 hover:bg-primary/10'
        )}
      >
        {engagementStatus.isSaved ? (
          <RiBookmarkFill className="w-4 h-4 text-current" aria-hidden />
        ) : (
          <RiBookmarkLine className="w-4 h-4" aria-hidden />
        )}
      </button>
      )}

      {/* Share – same as feed card */}
      <button
        type="button"
        onClick={handleShare}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
          justShared ? 'text-foreground bg-muted' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
        )}
      >
        {justShared ? (
          <RiShareFill className="w-4 h-4" aria-hidden />
        ) : (
          <RiShareLine className="w-4 h-4" aria-hidden />
        )}
      </button>

      {channels}
    </div>
  )
}
