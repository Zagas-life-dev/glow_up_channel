"use client"

import { useCreatorPreview } from "@/lib/creator-preview"
import { useState, useEffect, useMemo, useRef, Suspense } from "react"
import { ConfirmDialog } from "@/components/up/confirm-dialog"
import { toast } from "sonner"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { usePlaylist, Playlist } from "@/contexts/playlist-context"
import { useAuth } from "@/lib/auth-context"
import PlaylistModal from "@/components/playlist-modal"
import { RiAddLine, RiUserAddLine, RiBookmarkLine, RiGlobalLine, RiPlayList2Fill, RiLoader4Line } from "react-icons/ri"
import { Sparkles } from "lucide-react"
import { PageShell } from "@/components/layout/page-shell"
import { SubscriptionsTab } from "@/components/playlists/subscriptions-tab"
import {
  PlaylistCard,
  PlaylistCategoryChips,
  PlaylistHero,
  PlaylistRail,
  type HeroTab,
} from "@/components/playlists/playlist-browse"
import { trackPlaylistDiscover } from "@/lib/tracking"
import { useDiscoverPlaylists } from "@/hooks/use-discover-playlists"
import { queuePlaylistImpression } from "@/lib/playlist-engagement"
import { useTranslation } from "@/lib/i18n/context"
import type { TranslationKey } from "@/lib/i18n/translate"
import { understandQuery } from "@/lib/search/fuzzy"
import { getCategory } from "@/lib/categories"
import { pickedForYou, searchShelf, topCategoriesFor } from "@/lib/playlist-search"
import { rankingProfileFrom } from "@/hooks/use-personalized-ranking"
import { profileUser } from "@/lib/nlp/profile-text"
import PlaylistInvitations from "@/components/playlists/playlist-invitations"

type TabType = "my" | "shared" | "saved" | "public" | "subscriptions"

const TAB_CONFIG: {
  id: TabType
  label: string
  /** Label on phones. */
  short?: string
  count?: (ctx: { playlists: Playlist[]; sharedPlaylists: Playlist[]; savedPlaylists: Playlist[]; subscriptionCount: number }) => number
  authOnly?: boolean
  /** Staff preview only (lib/creator-preview.ts). */
  staffOnly?: boolean
}[] = [
  { id: "public", label: "Discover" },
  { id: "subscriptions", label: "Subscriptions", short: "Subs", count: (c) => c.subscriptionCount, authOnly: true, staffOnly: true },
  { id: "saved", label: "Saved", count: (c) => c.savedPlaylists.length, authOnly: true },
  { id: "my", label: "Mine", count: (c) => c.playlists.length, authOnly: true },
  { id: "shared", label: "Shared", count: (c) => c.sharedPlaylists.length, authOnly: true },
]

const EMPTY_COPY: Record<TabType, { title: string; body: string }> = {
  my: {
    title: "Start your first playlist",
    body: "Group jobs, events, and resources so you can revisit them in one tap.",
  },
  shared: {
    title: "No shared playlists yet",
    body: "When someone invites you to collaborate, it will show up here.",
  },
  saved: {
    title: "Nothing saved yet",
    body: "Save public playlists you love — they will live here for quick access.",
  },
  subscriptions: {
    title: "No subscriptions yet",
    body: "Subscribe to creators to see their new playlists here.",
  },
  public: {
    title: "Nothing in Discover yet",
    body: "Public playlists shared by the community will show up here.",
  },
}

const SEARCH_DEBOUNCE_MS = 250
const GRID = "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4"

function PlaylistsPageInner() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const {
    playlists,
    sharedPlaylists,
    savedPlaylists,
    isLoading: isLibraryLoading,
    deletePlaylist,
    fetchPlaylists,
    fetchSavedPlaylists,
    isPlaylistSaved,
    savePlaylist,
    unsavePlaylist,
  } = usePlaylist()
  const { isAuthenticated, isLoading: isAuthLoading, user, normalizedUser } = useAuth()
  const { allowed: creatorPreview } = useCreatorPreview()
  const t = useTranslation()
  const [activeTab, setActiveTab] = useState<TabType>("public")
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingPlaylist, setEditingPlaylist] = useState<Playlist | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [subscriptionCount, setSubscriptionCount] = useState(0)

  // Two versions of the page: a signed-in reader is greeted and gets lists
  // from their own fields first; a visitor gets a nudge to sign in.
  const firstName = isAuthenticated ? (user?.firstName ?? null) : null
  const myCategories = useMemo(
    () => (isAuthenticated ? topCategoriesFor(profileUser(rankingProfileFrom(normalizedUser)).tags) : []),
    [isAuthenticated, normalizedUser],
  )

  // Discover searches on the server; the reader's own shelves filter in place.
  const [searchInput, setSearchInput] = useState(() => searchParams.get("q") ?? "")
  const [activeSearch, setActiveSearch] = useState(searchInput.trim())
  useEffect(() => {
    const timer = setTimeout(() => setActiveSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchInput])
  const understood = useMemo(() => understandQuery(activeSearch), [activeSearch])

  const [category, setCategory] = useState<string | null>(() => {
    const id = searchParams.get("cat")
    return getCategory(id) ? id : null
  })

  const isDiscover = activeTab === "public"
  const discover = useDiscoverPlaylists(user?._id ?? "anon", isDiscover, activeSearch, category)
  const isLoading = isDiscover ? discover.isLoading && discover.playlists.length === 0 : isLibraryLoading
  const cardsRef = useRef<HTMLDivElement | null>(null)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const tabParam = searchParams.get("tab")
    if (tabParam === "my" || tabParam === "shared" || tabParam === "saved" || tabParam === "subscriptions") {
      // Wait for sign-in to load, or a shared ?tab= link bounces to Discover.
      if (isAuthLoading) return
      if (isAuthenticated && (tabParam !== "subscriptions" || creatorPreview)) {
        setActiveTab(tabParam as TabType)
      } else {
        setActiveTab("public")
        router.replace("/playlists")
      }
      return
    }
    setActiveTab("public")
    if (tabParam !== null && tabParam !== "public") {
      router.replace("/playlists")
    }
  }, [searchParams, isAuthenticated, isAuthLoading, creatorPreview, router])

  useEffect(() => {
    if (isAuthenticated) {
      fetchPlaylists()
      fetchSavedPlaylists()
    }
  }, [fetchPlaylists, fetchSavedPlaylists, isAuthenticated])

  /** Infinite scroll: ask for the next page a screen before the end. */
  const { loadMore } = discover
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!isDiscover || !sentinel) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore()
      },
      { rootMargin: "600px 0px" },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [isDiscover, loadMore, discover.playlists.length])

  /**
   * Impressions: a card counts as seen once half of it has been on screen. These are
   * the denominator of open rate in the ranking, so only Discover reports them — the
   * reader's own shelves are not somewhere a list competes for attention.
   */
  useEffect(() => {
    const root = cardsRef.current
    if (!isDiscover || !root) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const id = (entry.target as HTMLElement).dataset.playlistId
          if (id) queuePlaylistImpression(id)
          observer.unobserve(entry.target)
        }
      },
      { threshold: 0.5 },
    )
    root.querySelectorAll<HTMLElement>("[data-playlist-id]").forEach((card) => observer.observe(card))
    return () => observer.disconnect()
  }, [isDiscover, discover.playlists])

  /** Browsing Discover. trackPlaylistDiscover throttles itself. */
  useEffect(() => {
    if (activeTab === "public") trackPlaylistDiscover()
  }, [activeTab])

  const [confirmingDelete, setConfirmingDelete] = useState<Playlist | null>(null)

  const performDelete = async (playlist: Playlist) => {
    setDeletingId(playlist._id)
    try {
      await deletePlaylist(playlist._id)
      toast.success("Playlist deleted")
    } catch (err) {
      console.error("Error deleting playlist:", err)
      toast.error("Failed to delete playlist")
    } finally {
      setDeletingId(null)
      setConfirmingDelete(null)
    }
  }

  const currentPlaylists = useMemo((): Playlist[] => {
    switch (activeTab) {
      case "my":
        return searchShelf(playlists, understood)
      case "shared":
        return searchShelf(sharedPlaylists, understood)
      case "saved":
        return searchShelf(savedPlaylists, understood)
      case "public":
        return discover.playlists
      default:
        return []
    }
  }, [activeTab, playlists, sharedPlaylists, savedPlaylists, discover.playlists, understood])

  // Tab, term and category ride in the URL, so back from a list returns here.
  const playlistsUrl = (tab: TabType, term: string, cat: string | null) => {
    const params = new URLSearchParams()
    if (tab !== "public") params.set("tab", tab)
    if (term) params.set("q", term)
    if (cat && tab === "public") params.set("cat", cat)
    const qs = params.toString()
    return qs ? `/playlists?${qs}` : "/playlists"
  }

  const setTab = (tab: TabType) => {
    setActiveTab(tab)
    router.replace(playlistsUrl(tab, activeSearch, category))
  }

  const pickCategory = (id: string | null) => {
    setCategory(id)
    if (activeTab !== "public") setActiveTab("public")
    router.replace(playlistsUrl("public", activeSearch, id), { scroll: false })
  }

  useEffect(() => {
    if ((searchParams.get("q") ?? "") === activeSearch) return
    router.replace(playlistsUrl(activeTab, activeSearch, category), { scroll: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the debounced term changes
  }, [activeSearch])

  const isOwner = (playlist: Playlist) => {
    if (!user || !playlist.createdBy) return false
    return user._id === playlist.createdBy._id || user.email === playlist.createdBy.email
  }

  const toggleSave = async (playlist: Playlist) => {
    const saved = isPlaylistSaved(playlist._id)
    try {
      if (saved) await unsavePlaylist(playlist._id)
      else await savePlaylist(playlist._id)
      // Keep the card's count in step without refetching the feed.
      discover.patch(playlist._id, (p) => ({
        ...p,
        saveCount: Math.max(0, (p.saveCount ?? 0) + (saved ? -1 : 1)),
      }))
    } catch (err) {
      console.error(err)
    }
  }

  const countCtx = { playlists, sharedPlaylists, savedPlaylists, subscriptionCount }
  const heroTabs: HeroTab[] = TAB_CONFIG.filter(
    (tab) => !(tab.authOnly && !isAuthenticated) && !(tab.staffOnly && !creatorPreview),
  ).map((tab) => ({ id: tab.id, label: tab.label, short: tab.short, count: tab.count?.(countCtx) }))

  const narrowed = Boolean(activeSearch) || (isDiscover && Boolean(category))
  const landing = isDiscover && !narrowed
  const picks = useMemo(
    () => (landing ? pickedForYou(discover.playlists, myCategories) : []),
    [landing, discover.playlists, myCategories],
  )
  const activeCategory = getCategory(category)

  const empty = activeSearch
    ? { title: `No playlists match “${activeSearch}”`, body: "Try a different word, another category, or another tab." }
    : isDiscover && activeCategory
      ? { title: `No ${activeCategory.label} playlists yet`, body: "Pick another category, or make the first one." }
      : EMPTY_COPY[activeTab]

  const renderCard = (playlist: Playlist, index: number, className?: string) => {
    const canManage = activeTab === "my" && isOwner(playlist)
    const showSave = !canManage && isAuthenticated && activeTab !== "shared"
    return (
      <PlaylistCard
        key={playlist._id}
        playlist={playlist}
        index={index}
        className={className}
        trackImpression={isDiscover}
        byline={
          activeTab !== "my" && playlist.createdBy
            ? playlist.createdBy.firstName || playlist.createdBy.email?.split("@")[0] || null
            : null
        }
        reason={isDiscover && playlist.reason ? t(`reasons.${playlist.reason}` as TranslationKey) : null}
        saved={isPlaylistSaved(playlist._id)}
        onToggleSave={showSave ? () => toggleSave(playlist) : undefined}
        onEdit={canManage ? () => setEditingPlaylist(playlist) : undefined}
        onDelete={canManage ? () => setConfirmingDelete(playlist) : undefined}
        deleting={deletingId === playlist._id}
        onPickCategory={pickCategory}
      />
    )
  }

  const resultCount = `${currentPlaylists.length}${isDiscover && discover.hasMore ? "+" : ""}`

  return (
    <PageShell fullWidth className="relative font-sans">
      <div className="mx-auto max-w-5xl pb-10">
        <PlaylistHero
          value={searchInput}
          onChange={setSearchInput}
          tabs={heroTabs}
          tab={activeTab}
          onTab={(id) => setTab(id as TabType)}
          firstName={firstName}
          categoryCounts={discover.categoryCounts}
          onPickCategory={(id) => pickCategory(id)}
          onCreate={isAuthenticated ? () => setShowCreateModal(true) : undefined}
          compact={Boolean(activeSearch)}
          placeholder={
            activeTab === "subscriptions"
              ? "Search your creators…"
              : activeTab === "public"
                ? undefined
                : `Search ${activeTab === "my" ? "your" : activeTab} playlists…`
          }
        />

        <div ref={cardsRef}>
          {/* Discover landing, signed in: lists from the reader's own fields. */}
          {landing && picks.length > 0 ? (
            <PlaylistRail kicker="From your fields" title={`Picked for you${firstName ? `, ${firstName}` : ""}`}>
              {picks.map((playlist, i) => renderCard(playlist, i, "w-[42vw] max-w-[200px] shrink-0 snap-start sm:w-48"))}
            </PlaylistRail>
          ) : null}

          {/* Discover landing, signed out: what signing in changes. */}
          {landing && !isAuthLoading && !isAuthenticated ? (
            <div className="mt-5 flex flex-col gap-3 rounded-up-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-up-orange-tint">
                <Sparkles className="h-5 w-5 text-up-orange-ink" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-foreground">Get playlists picked for you</p>
                <p className="text-sm text-muted-foreground">
                  Sign in to save lists, make your own, and see the ones from your fields first.
                </p>
              </div>
              <Link
                href="/login?callbackUrl=%2Fplaylists"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-up-solid px-5 text-sm font-bold text-up-on-solid"
              >
                Sign in
              </Link>
            </div>
          ) : null}

          {isDiscover ? (
            <div className="mt-5">
              <PlaylistCategoryChips counts={discover.categoryCounts} value={category} onChange={pickCategory} />
            </div>
          ) : null}

          <main className="pt-4">
            {isAuthenticated ? <PlaylistInvitations highlight={searchParams.get("invite")} /> : null}
            {activeTab !== "subscriptions" && !isLoading ? (
              narrowed ? (
                <div className="mb-4">
                  <h2 className="font-display text-xl font-bold text-foreground">
                    {resultCount} {currentPlaylists.length === 1 ? "playlist" : "playlists"}
                    {activeSearch ? <> for “{activeSearch}”</> : null}
                    {isDiscover && activeCategory ? <> in {activeCategory.label}</> : null}
                  </h2>
                  {understood.corrected ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      Including results for{" "}
                      <button
                        type="button"
                        onClick={() => setSearchInput(understood.corrected ?? "")}
                        className="font-semibold text-up-orange-ink underline-offset-2 hover:underline"
                      >
                        {understood.corrected}
                      </button>
                    </p>
                  ) : null}
                </div>
              ) : landing && currentPlaylists.length > 0 ? (
                <h2 className="mb-4 font-display text-xl font-bold text-foreground">Trending on UP</h2>
              ) : null
            ) : null}

            {activeTab === "subscriptions" ? (
              <SubscriptionsTab search={activeSearch} onCount={setSubscriptionCount} />
            ) : isLoading ? (
              <div className={GRID} aria-busy="true">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="aspect-square w-full rounded-up-xl bg-up-fill" />
                    <div className="mt-2.5 h-4 w-4/5 rounded-full bg-up-fill" />
                    <div className="mt-2 h-3 w-1/2 rounded-full bg-up-hairline" />
                  </div>
                ))}
              </div>
            ) : currentPlaylists.length === 0 ? (
              <div className="mx-auto mt-6 max-w-sm animate-fade-in-up rounded-up-xl border border-dashed border-border bg-card px-6 py-14 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-up-md bg-up-fill">
                  {activeTab === "shared" ? (
                    <RiUserAddLine className="h-5 w-5 text-muted-foreground" />
                  ) : activeTab === "saved" ? (
                    <RiBookmarkLine className="h-5 w-5 text-muted-foreground" />
                  ) : activeTab === "public" ? (
                    <RiGlobalLine className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <RiPlayList2Fill className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <h2 className="font-display text-lg font-bold text-foreground">{empty.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{empty.body}</p>
                {narrowed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("")
                      pickCategory(null)
                    }}
                    className="mt-5 min-h-11 rounded-full px-5 text-sm font-bold text-up-orange-ink hover:bg-up-orange-tint"
                  >
                    Clear search
                  </button>
                ) : isAuthenticated && (activeTab === "my" || activeTab === "public") ? (
                  <Button type="button" onClick={() => setShowCreateModal(true)} className="mt-6 h-11 px-6">
                    <RiAddLine className="mr-2 h-4 w-4" />
                    Create playlist
                  </Button>
                ) : null}
              </div>
            ) : (
              <>
                <div className={GRID}>{currentPlaylists.map((playlist, index) => renderCard(playlist, index))}</div>

                {isDiscover ? (
                  <div ref={sentinelRef} className="flex min-h-16 items-center justify-center py-6" aria-live="polite">
                    {discover.isLoadingMore ? (
                      <RiLoader4Line className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading more playlists" />
                    ) : discover.error ? (
                      <button
                        type="button"
                        onClick={discover.reload}
                        className="min-h-11 rounded-full px-4 text-sm font-bold text-up-orange-ink hover:bg-up-orange-tint"
                      >
                        Try again
                      </button>
                    ) : !discover.hasMore && currentPlaylists.length > 20 ? (
                      <p className="text-[13px] text-muted-foreground">You&apos;ve reached the end — refresh for a new mix.</p>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}
          </main>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmingDelete)}
        onOpenChange={(open) => !open && setConfirmingDelete(null)}
        title="Delete this playlist?"
        description={
          confirmingDelete
            ? `"${confirmingDelete.name}" and its ${confirmingDelete.itemCount || 0} ${confirmingDelete.itemCount === 1 ? "item" : "items"} will be removed${confirmingDelete.collaborators?.length ? ` for you and ${confirmingDelete.collaborators.length} ${confirmingDelete.collaborators.length === 1 ? "collaborator" : "collaborators"}` : ""}. This can't be undone.`
            : undefined
        }
        confirmLabel="Delete playlist"
        busyLabel="Deleting…"
        busy={Boolean(confirmingDelete && deletingId === confirmingDelete._id)}
        onConfirm={() => (confirmingDelete ? performDelete(confirmingDelete) : undefined)}
      />

      <PlaylistModal
        isOpen={showCreateModal || editingPlaylist !== null}
        onClose={() => {
          setShowCreateModal(false)
          setEditingPlaylist(null)
        }}
        editPlaylist={editingPlaylist || undefined}
      />
    </PageShell>
  )
}

export default function PlaylistsPage() {
  return (
    <Suspense fallback={null}>
      <PlaylistsPageInner />
    </Suspense>
  )
}
