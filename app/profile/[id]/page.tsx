"use client"

/**
 * A member's profile: a card that turns over, then shelves, the same as the feeds.
 *
 *   /profile/:id              the card and every shelf
 *   /profile/:id?tab=saved    everything saved, closing first (your own only)
 *   /profile/:id?tab=gifts    every gift (your own only; the gift popup links here)
 *
 * On your own page: what you saved, one question about what is missing, your lists.
 * On anyone else's: how often their lists were saved and opened, and the lists.
 */

import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import {
  RiArrowLeftLine,
  RiArrowRightSLine,
  RiBarChart2Line,
  RiBookmarkFill,
  RiChat3Line,
  RiHeartLine,
  RiNotification3Line,
  RiPlayList2Fill,
  RiSettings3Line,
  RiShareLine,
  RiTimeLine,
  RiUserLine,
} from "react-icons/ri"
import { BLEED, Row, ShelfHead } from "@/components/feed/shelf-parts"
import GiftList from "@/components/gifts/gift-list"
import { PageShell } from "@/components/layout/page-shell"
import { UnreadBadge } from "@/components/notifications/notification-bell"
import PlaylistModal from "@/components/playlist-modal"
import { ListCard, ListCardSkeleton, MakeYourOwn, type ListActions } from "@/components/playlists/playlist-shelves"
import { MemberCard, type CardNumber } from "@/components/profile/member-card"
import { ProfileAbout } from "@/components/profile/profile-about"
import { ProfileAskCard } from "@/components/profile/profile-ask"
import { EmptyShelf, GiftShelf, ListingShelf, OpenedHead, PlainHead, SavedAll } from "@/components/profile/profile-shelves"
import { ShareCardSheet } from "@/components/profile/share-card-sheet"
import { ShareImpactCard } from "@/components/profile/share-impact-card"
import { WeeklyGoalCard } from "@/components/progress/weekly-goal-card"
import ProfileSkeleton from "@/components/skeletons/profile-skeleton"
import { SubscribeCreatorButton } from "@/components/up/subscribe-creator-button"
import { Button } from "@/components/ui/button"
import { findSavedPlaylist, usePlaylist, type Playlist, type PlaylistItem } from "@/contexts/playlist-context"
import { useListingsFor } from "@/hooks/use-listings-for"
import { useMemberLists } from "@/hooks/use-member-lists"
import { usePlaylistPool } from "@/hooks/use-playlist-pool"
import { useAuth } from "@/lib/auth-context"
import { useCreatorPreview } from "@/lib/creator-preview"
import { dateOf } from "@/lib/feed-shelves"
import { GIFTS_TAB } from "@/lib/gifts/routes"
import { useGoBack } from "@/lib/navigation/in-app-history"
import { formatCount } from "@/lib/playlist-engagement"
import type { CardPicture } from "@/lib/profile/card-image"
import { asListings, closingFirst, isListingItem, lineOf, listTotals, nameOf, type ProfileData } from "@/lib/profile/view"
import type { Progress } from "@/lib/progress"
import { shareOrCopy } from "@/lib/share-links"
import { getCreatorSubscription } from "@/lib/subscriptions"
import { badgeLabel, useUnreadNotifications } from "@/lib/use-unread-notifications"
import { cn } from "@/lib/utils"

const API = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080"
const SAVED_TAB = "saved"

const BAR = "sticky top-0 z-30 mb-2 flex h-16 items-center gap-1.5 bg-up-bar pt-[env(safe-area-inset-top,0px)] backdrop-blur-xl [box-sizing:content-box]"
const ROUND = "relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-up-fill text-foreground transition-colors hover:bg-up-orange-tint"
/** One column on a phone. On a computer the card has the other panels beside it. */
const GRID = "mx-auto grid max-w-[1200px] grid-cols-1 gap-y-7 md:gap-y-9 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-x-8"

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Profile />
    </Suspense>
  )
}

function Profile() {
  const userId = useParams().id as string
  const goBack = useGoBack()
  const [loaded, setLoaded] = useState<{ userId: string; profile: ProfileData | null; isOwner: boolean; error: string | null } | null>(null)

  useEffect(() => {
    let live = true
    const token = localStorage.getItem("accessToken")
    fetch(`${API}/api/profile/${userId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((response) => response.json())
      .then((json: { success?: boolean; message?: string; data?: { profile: ProfileData; isOwner?: boolean } }) => {
        if (!live) return
        if (json.success && json.data) setLoaded({ userId, profile: json.data.profile, isOwner: Boolean(json.data.isOwner), error: null })
        else setLoaded({ userId, profile: null, isOwner: false, error: json.message || "This profile could not be loaded." })
      })
      .catch(() => live && setLoaded({ userId, profile: null, isOwner: false, error: "Check your connection and try again." }))
    return () => {
      live = false
    }
  }, [userId])

  if (!loaded || loaded.userId !== userId) return <ProfileSkeleton />
  if (!loaded.profile)
    return (
      <PageShell fullWidth className="grid min-h-[60vh] place-items-center font-sans">
        <div className="mx-auto max-w-sm text-center">
          <span className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-up-lg bg-up-fill text-muted-foreground">
            <RiUserLine className="h-8 w-8" aria-hidden />
          </span>
          <h1 className="font-display text-[21px] font-bold text-foreground">Profile not found</h1>
          <p className="mt-2 text-[15px] text-muted-foreground">{loaded.error}</p>
          <Button type="button" onClick={goBack} className="mt-6 h-11 px-6">
            Go back
          </Button>
        </div>
      </PageShell>
    )
  return loaded.isOwner ? (
    <Yours profile={loaded.profile} onProfile={(profile) => setLoaded({ ...loaded, profile })} />
  ) : (
    <Theirs profile={loaded.profile} />
  )
}

/** What day it is, kept still while the page is open. */
const useNow = () => useState(() => Date.now())[0]

// ---------------------------------------------------------------- Your own page

function Yours({ profile, onProfile }: { profile: ProfileData; onProfile: (next: ProfileData) => void }) {
  const router = useRouter()
  const tab = useSearchParams().get("tab")
  const path = `/profile/${profile._id}`
  const now = useNow()
  const unread = useUnreadNotifications()
  const { refreshUser } = useAuth()
  const { allowed: creatorPreview } = useCreatorPreview()
  const { playlists, savedPlaylists, isLoading: listsLoading, fetchPlaylists, fetchSavedPlaylists, getPlaylistById, isPlaylistSaved } = usePlaylist()
  const pool = usePlaylistPool(profile._id)

  useEffect(() => {
    void fetchPlaylists()
    void fetchSavedPlaylists()
  }, [fetchPlaylists, fetchSavedPlaylists])

  // ---- What you saved: the account's own "Saved" list, as listings.
  const savedList = useMemo(() => findSavedPlaylist(playlists), [playlists])
  const savedId = savedList?._id
  const savedSize = savedList?.items?.length ?? savedList?.itemCount
  const [savedItems, setSavedItems] = useState<PlaylistItem[] | null>(null)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (!listsLoading) setSettled(true)
  }, [listsLoading])
  useEffect(() => {
    if (!savedId) return
    let live = true
    // The list itself has each listing's picture; the copy among your lists does not.
    getPlaylistById(savedId)
      .catch(() => null)
      .then((full) => live && setSavedItems((full ?? savedList)?.items ?? []))
    return () => {
      live = false
    }
    // Read again when something was saved or removed, not on every new copy of the lists.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedId, savedSize, getPlaylistById])
  const items = useMemo(() => (savedItems ? savedItems.filter(isListingItem) : savedId || !settled ? null : []), [savedItems, savedId, settled])
  const found = useListingsFor(items)
  const saved = useMemo(() => (items && found ? closingFirst(asListings(items, found)) : null), [items, found])

  // ---- Lists
  const lists = useMemo(() => playlists.filter((list) => list._id !== savedId), [playlists, savedId])
  const totals = useMemo(
    () => listTotals(lists.filter((list) => String(list.createdBy?._id ?? list.createdBy) === profile._id)),
    [lists, profile._id],
  )
  // The saved lists come without their covers; the ones loaded for browsing have them.
  const kept = useMemo(() => {
    const known = new Map((pool.lists ?? []).map((list) => [list._id, list]))
    return savedPlaylists.map((list): Playlist => ({ ...known.get(list._id), ...list, coverImages: known.get(list._id)?.coverImages ?? list.coverImages, createdBy: known.get(list._id)?.createdBy ?? list.createdBy }))
  }, [savedPlaylists, pool.lists])
  const actions: ListActions = { isSaved: (list) => isPlaylistSaved(list._id) }

  // ---- Numbers
  const [progress, setProgress] = useState<Progress | null>(null)
  const [opened, setOpened] = useState<{ n: number; shares: number } | null>(null)
  const [subscribers, setSubscribers] = useState<number | null>(null)
  const onOpened = useCallback((n: number, shares: number) => setOpened({ n, shares }), [])
  useEffect(() => {
    let live = true
    getCreatorSubscription(profile._id)
      .then((state) => live && setSubscribers(state.subscriberCount))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [profile._id])
  const shared = Boolean(opened && opened.shares > 0)
  const numbers: CardNumber[] = [
    { n: progress?.level.applies ?? null, label: progress?.level.applies === 1 ? "application sent" : "applications sent" },
    { n: settled ? totals.saves : null, label: totals.saves === 1 ? "save on your lists" : "saves on your lists" },
    shared && opened ? { n: opened.n, label: "opened what you shared" } : { n: subscribers, label: subscribers === 1 ? "subscriber" : "subscribers" },
  ]

  const [sharing, setSharing] = useState(false)
  const [creating, setCreating] = useState(false)
  const name = nameOf(profile, true)
  const picture = useMemo<CardPicture>(() => {
    const level = progress?.level
    return {
      name,
      line: lineOf(profile),
      image: profile.profileImage,
      // A picture that says "0" helps nobody.
      numbers: [
        { n: level?.applies ?? 0, label: level?.applies === 1 ? "application sent" : "applications sent" },
        { n: totals.saves, label: "saves on my lists" },
        { n: subscribers ?? 0, label: subscribers === 1 ? "subscriber" : "subscribers" },
      ]
        .filter((row) => row.n > 0)
        .map((row) => ({ n: formatCount(row.n), label: row.label })),
      level: level
        ? { title: `Level ${level.level} · ${level.name}`, next: level.next ? `${level.next.toGo} to Level ${level.next.level}` : "Top level", share: level.next ? Math.min(1, level.applies / level.next.at) : 1 }
        : null,
    }
  }, [name, profile, progress, totals.saves, subscribers])

  const back = () => router.push(path)
  if (tab === GIFTS_TAB)
    return (
      <PageShell fullWidth className="font-sans">
        <OpenedHead title="Gifts from UP" onBack={back} />
        <div className="max-w-2xl">
          <GiftList />
        </div>
      </PageShell>
    )
  if (tab === SAVED_TAB)
    return (
      <PageShell fullWidth className="font-sans">
        <SavedAll listings={saved} now={now} listHref={savedId ? `/playlists/${savedId}` : "/playlists"} onBack={back} />
      </PageShell>
    )

  return (
    <PageShell fullWidth className="font-sans">
      <div data-no-season-corner="" className={cn(BLEED, BAR)}>
        <h1 className="min-w-0 flex-1 truncate font-display text-[21px] font-bold text-foreground md:text-[26px]">Profile</h1>
        <Link href="/notifications" aria-label={unread > 0 ? `Notifications, ${badgeLabel(unread)} unread` : "Notifications"} title="Notifications" className={ROUND}>
          <RiNotification3Line className="h-[21px] w-[21px]" aria-hidden />
          <UnreadBadge count={unread} className="absolute -right-0.5 -top-0.5 ring-2 ring-up-bar" />
        </Link>
        <Link href="/feedback" aria-label="Talk to UP" title="Talk to UP" className={ROUND}>
          <RiChat3Line className="h-[21px] w-[21px]" aria-hidden />
        </Link>
        <Link href="/profile/settings" aria-label="Settings" title="Settings" className={ROUND}>
          <RiSettings3Line className="h-[21px] w-[21px]" aria-hidden />
        </Link>
      </div>

      {/* A phone reads: card, saved, question, lists. A computer puts the question and goal beside the card. */}
      <main className={GRID}>
        <div className="order-1 min-w-0">
          <MemberCard profile={profile} name={name} isOwner numbers={numbers} level={progress?.level} subscribers={shared ? (subscribers ?? 0) : 0} onShare={() => setSharing(true)} />
        </div>

        <div className="contents lg:order-2 lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
          <ProfileAskCard
            profile={profile}
            onAnswer={(next) => {
              onProfile(next)
              // The feed ranks by these answers.
              void refreshUser()
            }}
            className="order-3 min-w-0 lg:order-none"
          />
          <div className="order-5 min-w-0 space-y-4 lg:order-none">
            <WeeklyGoalCard showLevel={false} onProgress={setProgress} />
            <ShareImpactCard onOpened={onOpened} />
            {creatorPreview ? (
              <Link href="/creator" className="flex min-h-14 items-center gap-3 rounded-up-xl border border-border bg-card px-4 text-[14.5px] font-bold text-foreground transition-colors hover:border-up-border-hover">
                <RiBarChart2Line className="h-5 w-5 shrink-0 text-up-orange-ink" aria-hidden />
                Creator dashboard
                <RiArrowRightSLine className="ml-auto h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="order-2 min-w-0 lg:order-3 lg:col-span-2">
          {items?.length === 0 ? (
            <EmptyShelf icon={<RiBookmarkFill aria-hidden />} title="Saved" body="Tap the bookmark on any listing and it waits for you here, closing first." href="/" action="Find some" />
          ) : (
            <ListingShelf icon={<RiBookmarkFill aria-hidden />} title="Saved, closing first" total={saved?.length ?? items?.length ?? savedList?.itemCount ?? 0} listings={saved} now={now} onOpen={() => router.push(`${path}?tab=${SAVED_TAB}`)} />
          )}
        </div>

        <section className="order-4 min-w-0 lg:col-span-2">
          <ShelfHead icon={<RiPlayList2Fill aria-hidden />} title="Your lists" total={lists.length} onOpen={() => router.push("/playlists?tab=my")} />
          <Row label="Your lists">
            <MakeYourOwn onCreate={() => setCreating(true)} />
            {!settled && lists.length === 0 ? [0, 1, 2].map((i) => <ListCardSkeleton key={i} />) : lists.map((list) => <ListCard key={list._id} list={list} actions={actions} />)}
          </Row>
        </section>

        {kept.length > 0 ? (
          <section className="order-6 min-w-0 lg:col-span-2">
            <ShelfHead icon={<RiHeartLine aria-hidden />} title="Lists you saved" total={kept.length} onOpen={() => router.push("/playlists?tab=saved")} />
            <Row label="Lists you saved">
              {kept.slice(0, 12).map((list) => (
                <ListCard key={list._id} list={list} actions={actions} />
              ))}
            </Row>
          </section>
        ) : null}

        <GiftShelf onOpen={() => router.push(`${path}?tab=${GIFTS_TAB}`)} className="order-7 min-w-0 lg:col-span-2" />
      </main>

      <ShareCardSheet open={sharing} onClose={() => setSharing(false)} card={picture} path={path} />
      <PlaylistModal isOpen={creating} onClose={() => setCreating(false)} />
    </PageShell>
  )
}

// ---------------------------------------------------------------- What others see

function Theirs({ profile }: { profile: ProfileData }) {
  const goBack = useGoBack()
  const now = useNow()
  const { user, isAuthenticated } = useAuth()
  const { isPlaylistSaved, savePlaylist, unsavePlaylist } = usePlaylist()
  const { lists, failed } = useMemberLists(profile._id, user?._id ?? "anon")
  const name = nameOf(profile, false)
  const first = profile.firstName?.trim() || name
  const [subscribers, setSubscribers] = useState<number | null>(null)

  // ---- What is inside their lists, soonest to close first.
  const items = useMemo(() => lists?.flatMap((list) => list.items ?? []).filter(isListingItem) ?? null, [lists])
  const found = useListingsFor(items)
  const closing = useMemo(
    () => (items && found ? closingFirst(asListings(items, found).filter((item) => dateOf(item) !== null)).slice(0, 12) : null),
    [items, found],
  )

  const totals = useMemo(() => listTotals(lists ?? []), [lists])
  // Only what there is: a row of zeros says nothing good about anyone.
  const numbers: CardNumber[] = [
    { n: totals.saves, label: totals.saves === 1 ? "save on their lists" : "saves on their lists" },
    { n: totals.opens, label: totals.opens === 1 ? "list open" : "list opens" },
    { n: subscribers ?? 0, label: subscribers === 1 ? "subscriber" : "subscribers" },
  ].filter((row) => row.n > 0)

  const [bump, setBump] = useState<Record<string, number>>({})
  const toggleSave = async (list: Playlist) => {
    const saved = isPlaylistSaved(list._id)
    try {
      await (saved ? unsavePlaylist(list._id) : savePlaylist(list._id))
      setBump((was) => ({ ...was, [list._id]: (was[list._id] ?? 0) + (saved ? -1 : 1) }))
    } catch {
      toast.error("Could not save that. Try again in a moment.")
    }
  }
  const actions: ListActions = { isSaved: (list) => isPlaylistSaved(list._id), onSave: isAuthenticated ? (list) => void toggleSave(list) : undefined }

  const share = async () => {
    const path = `/profile/${profile._id}`
    const how = await shareOrCopy({ path, contentType: "page", contentId: path, title: `${name} on UP`, text: `${name}'s lists on UP` })
    if (how === "copy") toast.success("Link copied")
  }

  return (
    <PageShell fullWidth className="font-sans">
      <div data-no-season-corner="" className={cn(BLEED, BAR)}>
        <button type="button" onClick={goBack} aria-label="Go back" className={ROUND}>
          <RiArrowLeftLine className="h-[21px] w-[21px]" aria-hidden />
        </button>
        <p data-private aria-hidden className="min-w-0 flex-1 truncate pl-1 font-display text-[21px] font-bold text-foreground md:text-[26px]">
          {first}
        </p>
        <button type="button" onClick={() => void share()} aria-label="Share this profile" title="Share" className={ROUND}>
          <RiShareLine className="h-[21px] w-[21px]" aria-hidden />
        </button>
      </div>

      <main className={GRID}>
        <div className="min-w-0">
          <MemberCard
            profile={profile}
            name={name}
            isOwner={false}
            numbers={numbers}
            subscribe={<SubscribeCreatorButton creatorId={profile._id} onCount={setSubscribers} className="min-w-0 flex-1 [&>a]:h-[46px] [&>a]:w-full [&>button]:h-[46px] [&>button]:w-full" />}
          />
        </div>
        <section className="hidden min-w-0 rounded-[28px] border border-border bg-card p-6 lg:block">
          <h2 className="mb-3 font-display text-[21px] font-bold text-foreground">About {first}</h2>
          <ProfileAbout profile={profile} />
        </section>

        {lists === null || lists.length > 0 ? (
          <section className="min-w-0 lg:col-span-2" aria-busy={lists === null}>
            <PlainHead icon={<RiPlayList2Fill aria-hidden />} title={`${first}'s lists`} count={lists?.length} />
            <Row label={`${first}'s lists`}>
              {lists === null
                ? [0, 1, 2].map((i) => <ListCardSkeleton key={i} />)
                : lists.map((list) => <ListCard key={list._id} list={bump[list._id] ? { ...list, saveCount: Math.max(0, (list.saveCount ?? 0) + bump[list._id]) } : list} actions={actions} counted />)}
            </Row>
          </section>
        ) : (
          <p className="rounded-up-xl border-[1.5px] border-dashed border-border px-4 py-10 text-center text-[15px] text-muted-foreground lg:col-span-2">
            {failed ? "Their lists could not be loaded. Try again in a moment." : `${first} has no public lists yet.`}
          </p>
        )}

        {closing && closing.length > 0 ? (
          <section className="min-w-0 lg:col-span-2">
            <ListingShelf icon={<RiTimeLine aria-hidden />} title={`Closing first in ${first}'s lists`} listings={closing} now={now} />
          </section>
        ) : null}
      </main>
    </PageShell>
  )
}
