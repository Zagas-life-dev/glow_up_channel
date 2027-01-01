"use client"

/**
 * Playlists: the same shelves as the feeds, for lists people put together.
 *
 *   /playlists              every shelf, with "your lists" on top
 *   /playlists?cat=remote   one shelf or category, opened
 *   /playlists?tab=saved    one of the reader's own collections
 *   /playlists?q=grants     search, open with that typed
 */

import { Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import type { IconType } from "react-icons"
import { RiAddLine, RiArrowLeftLine, RiArrowRightSLine, RiBookmarkFill, RiGroupLine, RiPlayList2Fill, RiUserHeartLine } from "react-icons/ri"
import { EMPTY_SEARCH, FeedSearchBar, FeedSearchButton, Sentence, isSearching, type FeedSearchState } from "@/components/feed/feed-search"
import { BLEED } from "@/components/feed/shelf-parts"
import { PageShell } from "@/components/layout/page-shell"
import PlaylistModal from "@/components/playlist-modal"
import PlaylistInvitations from "@/components/playlists/playlist-invitations"
import { ListCard, ListCardSkeleton, ListGrid, ListShelves, OpenListShelf, type ListActions } from "@/components/playlists/playlist-shelves"
import { SubscriptionsTab } from "@/components/playlists/subscriptions-tab"
import { ConfirmDialog } from "@/components/up/confirm-dialog"
import { Button } from "@/components/ui/button"
import { usePlaylist, type Playlist } from "@/contexts/playlist-context"
import { useClosingSoon } from "@/hooks/use-closing-soon"
import { rankingProfileFrom } from "@/hooks/use-personalized-ranking"
import { usePlaylistPool, useServerMatches } from "@/hooks/use-playlist-pool"
import { useAuth } from "@/lib/auth-context"
import { useCreatorPreview } from "@/lib/creator-preview"
import { NO_WORDS, matchWords, pickWord } from "@/lib/feed-shelves"
import { profileUser } from "@/lib/nlp/profile-text"
import { searchShelf, topCategoriesFor } from "@/lib/playlist-search"
import { isListShelf, listHas, listWordLabel, listWordOptions, readyLists } from "@/lib/playlist-shelves"
import { understandQuery } from "@/lib/search/fuzzy"
import { trackPlaylistDiscover } from "@/lib/tracking"
import { cn } from "@/lib/utils"

type Collection = "saved" | "my" | "shared" | "subscriptions"

const COLLECTIONS: Record<Collection, { title: string; icon: IconType; tone: string; empty: string; hint: string }> = {
  saved: {
    title: "Saved",
    icon: RiBookmarkFill,
    tone: "bg-[#0B1233] text-up-orange dark:bg-white/10",
    empty: "Nothing saved yet",
    hint: "Save a playlist you like and it will be here.",
  },
  my: {
    title: "Made by you",
    icon: RiPlayList2Fill,
    tone: "bg-up-orange text-[#0B1233]",
    empty: "Start your first playlist",
    hint: "Group jobs, events and resources so you can come back to them in one tap.",
  },
  shared: {
    title: "Shared",
    icon: RiGroupLine,
    tone: "bg-[#D6FF3F] text-[#0B1233]",
    empty: "No shared playlists yet",
    hint: "When someone invites you to a list, it will be here.",
  },
  subscriptions: {
    title: "Following",
    icon: RiUserHeartLine,
    tone: "bg-[#0B1233] text-up-orange dark:bg-white/10",
    empty: "",
    hint: "",
  },
}
const isCollection = (id: string | null): id is Collection => id !== null && id in COLLECTIONS

const listsWord = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "list" : "lists"}`

function YourLists({ counts, following, onOpen }: { counts: Record<"saved" | "my" | "shared", number>; following: boolean; onOpen: (id: Collection) => void }) {
  const tiles: [Collection, string][] = [
    ["saved", listsWord(counts.saved)],
    ["my", listsWord(counts.my)],
    ["shared", listsWord(counts.shared)],
    ...(following ? ([["subscriptions", "Creators you follow"]] as [Collection, string][]) : []),
  ]
  return (
    <section aria-label="Your lists" className={cn("grid grid-cols-2 gap-2 md:gap-3", following ? "md:grid-cols-4" : "md:grid-cols-3")}>
      {tiles.map(([id, line]) => {
        const { title, icon: Icon, tone } = COLLECTIONS[id]
        return (
          <button
            key={id}
            type="button"
            onClick={() => onOpen(id)}
            className="flex h-14 items-center gap-2.5 overflow-hidden rounded-up-md border border-border bg-card pr-2.5 text-left transition-colors last:odd:col-span-2 hover:border-up-border-hover md:h-16 md:last:odd:col-span-1"
          >
            <span className={cn("grid h-full w-[54px] shrink-0 place-items-center", tone)}>
              <Icon className="h-[21px] w-[21px]" aria-hidden />
            </span>
            <span className="min-w-0 text-[13.5px] font-bold leading-tight text-foreground md:text-[15px]">
              {title}
              <span className="block truncate text-[12px] font-semibold text-muted-foreground md:text-[13px]">{line}</span>
            </span>
          </button>
        )
      })}
    </section>
  )
}

function Empty({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="py-14 text-center">
      <p className="font-display text-[18px] font-bold text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[15px] text-muted-foreground">{body}</p>
      {children}
    </div>
  )
}

function PlaylistsPageInner() {
  const params = useSearchParams()
  const router = useRouter()
  const { playlists, sharedPlaylists, savedPlaylists, isLoading: libraryLoading, deletePlaylist, fetchPlaylists, fetchSavedPlaylists, isPlaylistSaved, savePlaylist, unsavePlaylist } =
    usePlaylist()
  const { isAuthenticated, isLoading: authLoading, user, normalizedUser } = useAuth()
  const { allowed: creatorPreview } = useCreatorPreview()

  // Where the page is comes from the address, so the phone's back button works.
  const tab = params.get("tab")
  const allowed = isAuthenticated && isCollection(tab) && (tab !== "subscriptions" || creatorPreview)
  const collection = allowed ? tab : null
  const cat = params.get("cat")
  const shelf = !collection && isListShelf(cat) ? cat : null
  useEffect(() => {
    // Wait for sign-in to load, or a shared ?tab= link bounces to all playlists.
    if (!authLoading && isCollection(tab) && !allowed) router.replace("/playlists")
  }, [authLoading, tab, allowed, router])

  const pool = usePlaylistPool(user?._id ?? "anon")
  const { patch } = pool
  const closing = useClosingSoon()
  const mine = useMemo(() => (isAuthenticated ? topCategoriesFor(profileUser(rankingProfileFrom(normalizedUser)).tags) : []), [isAuthenticated, normalizedUser])
  const context = useMemo(() => ({ closing, mine }), [closing, mine])

  useEffect(() => {
    if (!isAuthenticated) return
    void fetchPlaylists()
    void fetchSavedPlaylists()
  }, [isAuthenticated, fetchPlaylists, fetchSavedPlaylists])
  /** Browsing Discover. trackPlaylistDiscover throttles itself. */
  useEffect(() => {
    if (!collection) trackPlaylistDiscover()
  }, [collection])

  // ---- Search: null while closed.
  const [search, setSearch] = useState<FeedSearchState | null>(() => {
    const q = params.get("q")?.trim()
    return q ? { text: q, words: NO_WORDS } : null
  })
  const text = search?.text.trim() ?? ""
  // What was typed rides in the address, so back from a list returns to it.
  useEffect(() => {
    const url = new URL(window.location.href)
    if ((url.searchParams.get("q") ?? "") === text) return
    if (text) url.searchParams.set("q", text)
    else url.searchParams.delete("q")
    window.history.replaceState(window.history.state, "", url)
  }, [text])
  const openSearch = () => {
    setSearch(EMPTY_SEARCH)
    window.scrollTo(0, 0)
  }

  const serverIds = useServerMatches(collection ? "" : text)
  const lists = pool.lists
  const found = useMemo(() => {
    if (!lists || !isSearching(search)) return null
    const inWords = matchWords(lists, search.words, listHas)
    if (!text) return inWords
    // The page's own matches first, then lists that only match by what is inside them.
    const own = searchShelf(inWords, text)
    const have = new Set(own.map((list) => list._id))
    const byId = new Map(inWords.map((list) => [list._id, list]))
    return [...own, ...serverIds.flatMap((id) => (have.has(id) ? [] : (byId.get(id) ?? [])))]
  }, [lists, search, text, serverIds])
  const corrected = text ? understandQuery(text).corrected : null

  const go = useCallback((query: string) => router.push(query ? `/playlists?${query}` : "/playlists"), [router])
  const open = (id: string) => {
    setSearch(null)
    go(`cat=${encodeURIComponent(id)}`)
  }

  // ---- Making, editing, saving
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Playlist | null>(null)
  const [deleting, setDeleting] = useState<Playlist | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const create = () => (isAuthenticated ? setCreating(true) : router.push("/login?callbackUrl=%2Fplaylists"))

  const remove = async (list: Playlist) => {
    setBusyId(list._id)
    try {
      await deletePlaylist(list._id)
      toast.success("Playlist deleted")
    } catch (error) {
      console.error("Error deleting playlist:", error)
      toast.error("Failed to delete playlist")
    } finally {
      setBusyId(null)
      setDeleting(null)
    }
  }
  const toggleSave = async (list: Playlist) => {
    const saved = isPlaylistSaved(list._id)
    try {
      if (saved) await unsavePlaylist(list._id)
      else await savePlaylist(list._id)
      patch(list._id, (was) => ({ ...was, saveCount: Math.max(0, (was.saveCount ?? 0) + (saved ? -1 : 1)) }))
    } catch (error) {
      console.error(error)
    }
  }
  const actions: ListActions = { isSaved: (list) => isPlaylistSaved(list._id), onSave: isAuthenticated ? toggleSave : undefined }
  const owns = (list: Playlist) => Boolean(user && list.createdBy && (user._id === list.createdBy._id || user.email === list.createdBy.email))
  const actionsIn = (list: Playlist): ListActions =>
    collection === "my" && owns(list)
      ? { isSaved: actions.isSaved, onEdit: setEditing, onDelete: setDeleting }
      : { isSaved: actions.isSaved, onSave: collection === "saved" ? toggleSave : undefined }

  const mineNow = collection === "my" ? playlists : collection === "shared" ? sharedPlaylists : collection === "saved" ? savedPlaylists : []
  const shownMine = text ? searchShelf(mineNow, text) : mineNow

  const title = collection ? COLLECTIONS[collection].title : "Playlists"
  const skeletons = (n: number) => Array.from({ length: n }, (_, i) => <ListCardSkeleton key={i} fill />)

  return (
    <PageShell fullWidth className="font-sans">
      <div data-no-season-corner="" className={cn(BLEED, "sticky top-0 z-30 flex h-16 items-center gap-2 bg-up-bar pt-[env(safe-area-inset-top,0px)] backdrop-blur-xl [box-sizing:content-box]")}>
        {collection && !search ? (
          <button
            type="button"
            onClick={() => go("")}
            aria-label="Back to all playlists"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-up-fill text-foreground hover:bg-up-orange-tint"
          >
            <RiArrowLeftLine className="h-[21px] w-[21px]" aria-hidden />
          </button>
        ) : null}
        <h1 className={cn("min-w-0 flex-1 truncate font-display text-[21px] font-bold text-foreground md:text-[26px]", search && "sr-only")}>{title}</h1>
        {search ? (
          <FeedSearchBar
            feed={collection === "subscriptions" ? "creators" : collection ? "these lists" : "playlists"}
            text={search.text}
            onText={(next) => setSearch({ ...search, text: next })}
            onClose={() => setSearch(null)}
          />
        ) : (
          <>
            <FeedSearchButton feed="playlists" onOpen={openSearch} />
            <button
              type="button"
              onClick={create}
              aria-label="New playlist"
              className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-up-orange text-[14.5px] font-bold text-[#0B1233] transition-transform active:scale-95 md:px-5"
            >
              <RiAddLine className="h-[21px] w-[21px]" aria-hidden />
              <span className="hidden md:inline">New playlist</span>
            </button>
          </>
        )}
      </div>

      {collection ? (
        <main className="pt-2">
          {collection === "subscriptions" ? (
            <SubscriptionsTab search={text} />
          ) : libraryLoading && mineNow.length === 0 ? (
            <ListGrid>{skeletons(6)}</ListGrid>
          ) : shownMine.length > 0 ? (
            <ListGrid>
              {shownMine.map((list) => (
                <ListCard key={list._id} list={list} actions={actionsIn(list)} fill busy={busyId === list._id} />
              ))}
            </ListGrid>
          ) : text ? (
            <Empty title={`Nothing here matches “${text}”`} body="Try another word." />
          ) : (
            <Empty title={COLLECTIONS[collection].empty} body={COLLECTIONS[collection].hint}>
              <Button type="button" onClick={collection === "my" ? create : () => go("")} className="mt-5 h-11 px-6">
                {collection === "my" ? "Create playlist" : "Browse playlists"}
              </Button>
            </Empty>
          )}
        </main>
      ) : !lists ? (
        pool.failed ? (
          <Empty title="Couldn't load playlists" body="Check your connection and try again.">
            <Button type="button" onClick={pool.retry} className="mt-5 h-11 px-6">
              Try again
            </Button>
          </Empty>
        ) : (
          <main className="pt-2" aria-busy="true" aria-label="Loading playlists">
            <ListGrid>{skeletons(12)}</ListGrid>
          </main>
        )
      ) : (
        <main>
          {/* Drops down and pushes everything under it. */}
          <div
            inert={!search}
            className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out", search ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}
          >
            <div className={cn("min-h-0 overflow-hidden", BLEED)}>
              <div className="pt-1">
                <PlaylistSentence lists={lists} search={search ?? EMPTY_SEARCH} onSearch={setSearch} count={(found ?? lists).length} />
              </div>
            </div>
          </div>

          {found ? (
            found.length > 0 ? (
              <>
                {corrected ? (
                  <p className="mb-3 text-[14px] text-muted-foreground">
                    Showing results for <b className="text-foreground">{corrected}</b>
                  </p>
                ) : null}
                <ListGrid>
                  {found.map((list) => (
                    <ListCard key={list._id} list={list} actions={actions} fill counted />
                  ))}
                </ListGrid>
              </>
            ) : (
              <Empty title="No playlist like that yet" body="Change one word above, or make it yourself.">
                <button type="button" onClick={() => setSearch(EMPTY_SEARCH)} className="mt-3 min-h-11 px-4 text-[15px] font-bold text-up-orange-ink underline underline-offset-[3px]">
                  Start over
                </button>
              </Empty>
            )
          ) : shelf ? (
            <OpenListShelf key={shelf} id={shelf} lists={lists} context={context} actions={actions} onBack={() => go("")} />
          ) : (
            <ListShelves
              lists={lists}
              context={context}
              actions={actions}
              onOpen={open}
              onCreate={create}
              chips={!search}
              beforeShelves={
                <>
                  {isAuthenticated ? <PlaylistInvitations highlight={params.get("invite")} /> : null}
                  {isAuthenticated ? (
                    <YourLists
                      counts={{ saved: savedPlaylists.length, my: playlists.length, shared: sharedPlaylists.length }}
                      following={creatorPreview}
                      onOpen={(id) => {
                        setSearch(null)
                        go(`tab=${id}`)
                      }}
                    />
                  ) : authLoading ? null : (
                    <Link
                      href="/login?callbackUrl=%2Fplaylists"
                      className="flex min-h-14 items-center gap-3 rounded-up-md border border-border bg-card px-4 py-2.5 text-[14px] font-bold leading-snug text-foreground transition-colors hover:border-up-border-hover md:text-[15px]"
                    >
                      <RiBookmarkFill className="h-5 w-5 shrink-0 text-up-orange-ink" aria-hidden />
                      Sign in to save lists and make your own
                      <RiArrowRightSLine className="ml-auto h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  )}
                </>
              }
            />
          )}
        </main>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(isOpen) => !isOpen && setDeleting(null)}
        title="Delete this playlist?"
        description={
          deleting
            ? `"${deleting.name}" and its ${deleting.itemCount || 0} ${deleting.itemCount === 1 ? "item" : "items"} will be removed${deleting.collaborators?.length ? ` for you and ${deleting.collaborators.length} ${deleting.collaborators.length === 1 ? "collaborator" : "collaborators"}` : ""}. This can't be undone.`
            : undefined
        }
        confirmLabel="Delete playlist"
        busyLabel="Deleting…"
        busy={Boolean(deleting && busyId === deleting._id)}
        onConfirm={() => (deleting ? remove(deleting) : undefined)}
      />
      <PlaylistModal
        isOpen={creating || editing !== null}
        onClose={() => {
          setCreating(false)
          setEditing(null)
        }}
        editPlaylist={editing || undefined}
      />
    </PageShell>
  )
}

function PlaylistSentence({ lists, search, onSearch, count }: { lists: Playlist[]; search: FeedSearchState; onSearch: (search: FeedSearchState) => void; count: number }) {
  const { words } = search
  const ready = useMemo(() => readyLists(lists), [lists])
  return (
    <Sentence
      words={words}
      label={(i) => listWordLabel(i, words[i])}
      options={(i) => listWordOptions(lists, words, i)}
      onPick={(i, id) => onSearch({ ...search, words: pickWord(lists, words, i, id, listHas) })}
      count={count}
      countLabel={count === 1 ? "playlist" : "playlists"}
      onReset={isSearching(search) ? () => onSearch(EMPTY_SEARCH) : null}
      ready={ready.map((row) => {
        const on = row.words.every((id, i) => id === words[i])
        return { key: row.words.join(), label: row.label, count: row.count, on, onPick: () => onSearch({ ...search, words: on ? NO_WORDS : row.words }) }
      })}
    />
  )
}

export default function PlaylistsPage() {
  return (
    <Suspense fallback={null}>
      <PlaylistsPageInner />
    </Suspense>
  )
}
