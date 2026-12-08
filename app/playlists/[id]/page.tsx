import type { Playlist } from "@/contexts/playlist-context"
import { getPublicPlaylist } from "@/lib/content-metadata"
import PlaylistDetailClient from "./playlist-detail-client"

/**
 * Server shell for a playlist.
 *
 * The layout already fetches the public copy for the metadata and JSON-LD (and the
 * HTML waits on it), so the page reuses that same fetch (React cache) to render the
 * title, cover and items in the first HTML. Before this the client page fetched the
 * list again after hydration and showed a skeleton until then: p75 LCP was 5.7 s.
 * The client still refetches with the viewer's token for the fields only they have
 * (liked, saved, bell, role, edit rights).
 */
export default async function PlaylistDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const initialPlaylist = (await getPublicPlaylist(id)) as Playlist | null
  return <PlaylistDetailClient initialPlaylist={initialPlaylist} />
}
