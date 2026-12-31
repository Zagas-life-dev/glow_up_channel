"use client"

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react'
import { useAuth } from '@/lib/auth-context'
import {
  trackPlaylistCreate,
  trackPlaylistDelete,
  trackPlaylistEdit,
  trackPlaylistItemRemove,
  trackPlaylistSave,
  trackCollaboratorInvite,
  trackInvitationRespond,
} from '@/lib/tracking'

/**
 * What a playlist may hold. Mirrors PLAYLIST_ITEM_TYPES on the backend.
 *
 * `gift` is deliberately in this union and deliberately absent from the feed,
 * share, and promotion unions elsewhere: a gift can sit in someone's list but
 * can never be pushed onto a feed or promoted. The backend also strips gift
 * items from playlists read by signed-out visitors, so a shared public list
 * never exposes one.
 */
export type PlaylistContentType = 'opportunity' | 'job' | 'event' | 'resource' | 'gift'

export interface PlaylistItem {
  _id: string
  contentId: string
  title: string
  contentType: PlaylistContentType
  company?: string
  organization?: string
  author?: string
  description?: string
  location?: string
  addedAt: string
  addedBy?: {
    _id: string
    email: string
    firstName?: string
  }
}

export interface Collaborator {
  _id: string
  userId?: string
  email: string
  firstName?: string
  role: 'editor' | 'viewer'
  status: 'pending' | 'accepted' | 'declined'
  invitedAt: string
  acceptedAt?: string
}

export interface PlaylistInvitation {
  _id: string
  playlistId: string
  playlistName: string
  invitedBy: {
    _id: string
    email: string
    firstName?: string
  }
  role: 'editor' | 'viewer'
  invitedAt: string
}

export interface Playlist {
  _id: string
  name: string
  description: string
  hashtags: string[]
  isPublic: boolean
  items: PlaylistItem[]
  createdBy: {
    _id: string
    email: string
    firstName?: string
  }
  collaborators: Collaborator[]
  createdAt: string
  updatedAt: string
  itemCount: number
  saveCount?: number
  /**
   * Engagement counters. Everyone gets views and likes (saves are `saveCount`);
   * owners and collaborators also get shares, impressions and click-throughs.
   */
  metrics?: PlaylistMetrics
  coverImage?: string | null
  /** Up to four pictures of listings inside, flyers first. */
  coverImages?: string[]
  isSaved?: boolean
  /** Whether the signed-in viewer has liked it. Absent when signed out. */
  isLiked?: boolean
  /** Saved and the bell is on: the viewer gets this list's updates. */
  bell?: boolean
  /** Public, not a group, not the Saved list: can be subscribed to. */
  subscribable?: boolean
  /** Playlist subscribers (saves while public). */
  subscriberCount?: number
  /** The creator's own subscriber count. */
  creatorSubscriberCount?: number
  /** Groups only. */
  isGroup?: boolean
  myRole?: "owner" | "editor" | "viewer" | null
  memberCount?: number
  /** Owners and editors only, while the link is live. */
  inviteLink?: { token: string; expiresAt: string }
  myStatusVisible?: boolean | null
  /** Discover only: the 0–100 rank score and the one-line reason it was shown. */
  score?: number
  reason?: "matchesInterests" | "popular" | "justPosted" | null
  /** Discover only: browse category ids (lib/categories), strongest first. */
  categories?: string[]
}

export interface PlaylistMetrics {
  viewCount?: number
  likeCount?: number
  saveCount?: number
  shareCount?: number
  impressionCount?: number
  clickCount?: number
}

/**
 * Locate the account's permanent "Saved" playlist among its own playlists — the list the
 * bookmark button on feed cards writes into. It is identified by its reserved name; a
 * backend-side flag is honoured too if one is ever returned, and a `Saved…` prefix is the
 * last resort so a renamed-in-place list still resolves.
 */
export function findSavedPlaylist<T extends { name?: string }>(playlists: T[]): T | undefined {
  const normalized = (name?: string) => (name ?? '').trim().toLowerCase()
  return (
    playlists.find((p) => normalized(p.name) === 'saved') ??
    playlists.find((p) => {
      const flags = p as { isDefault?: boolean; isSystem?: boolean; slug?: string; type?: string }
      return flags.slug === 'saved' || flags.type === 'saved' || flags.isSystem === true || flags.isDefault === true
    }) ??
    playlists.find((p) => normalized(p.name).startsWith('saved'))
  )
}

interface PlaylistContextType {
  playlists: Playlist[]
  publicPlaylists: Playlist[]
  sharedPlaylists: Playlist[]
  savedPlaylists: Playlist[]
  invitations: PlaylistInvitation[]
  isLoading: boolean
  error: string | null
  createPlaylist: (data: CreatePlaylistData) => Promise<Playlist>
  updatePlaylist: (id: string, data: Partial<CreatePlaylistData>) => Promise<Playlist>
  deletePlaylist: (id: string) => Promise<void>
  /** Upload (or replace) a playlist's cover image. Owner or editor only. Resolves to the hosted URL. */
  uploadPlaylistCover: (id: string, file: File) => Promise<string>
  /** Remove the cover image, falling back to the generated art. */
  removePlaylistCover: (id: string) => Promise<void>
  addToPlaylist: (playlistId: string, item: AddToPlaylistItem) => Promise<void>
  removeFromPlaylist: (playlistId: string, itemId: string) => Promise<void>
  inviteCollaborator: (playlistId: string, email: string, role: 'editor' | 'viewer') => Promise<void>
  removeCollaborator: (playlistId: string, collaboratorId: string) => Promise<void>
  /** Accepts, refreshes Mine/Saved, and says where the list landed: viewer → Saved, editor → Mine. */
  acceptInvitation: (playlistId: string) => Promise<{ playlistId: string; role: 'editor' | 'viewer' }>
  declineInvitation: (playlistId: string) => Promise<void>
  savePlaylist: (playlistId: string) => Promise<void>
  unsavePlaylist: (playlistId: string) => Promise<void>
  isPlaylistSaved: (playlistId: string) => boolean
  fetchPlaylists: () => Promise<void>
  fetchPublicPlaylists: () => Promise<void>
  fetchInvitations: () => Promise<void>
  fetchSavedPlaylists: () => Promise<void>
  getPlaylistById: (id: string) => Promise<Playlist | null>
  canEditPlaylist: (playlist: Playlist) => boolean
}

/** Optional rows for POST /api/playlists — same shape as add-item, persisted with `addedBy` from the creator. */
export interface PlaylistCreateInitialItem {
  contentId: string
  contentType: PlaylistContentType
  title: string
  company?: string | null
  organization?: string | null
  author?: string | null
  description?: string | null
}

export interface CreatePlaylistData {
  name: string
  description: string
  hashtags: string[]
  isPublic: boolean
  /** A group: private, invited members, invite link, activity feed, shared tracking. */
  isGroup?: boolean
  /** Up to 100 items; duplicates by contentId return 409. */
  items?: PlaylistCreateInitialItem[]
}

interface AddToPlaylistItem {
  _id: string
  title: string
  type: PlaylistContentType
  company?: string
  organization?: string
  author?: string
  description?: string
}

const PlaylistContext = createContext<PlaylistContextType | undefined>(undefined)

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080'

export function PlaylistProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth()
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [publicPlaylists, setPublicPlaylists] = useState<Playlist[]>([])
  const [sharedPlaylists, setSharedPlaylists] = useState<Playlist[]>([])
  const [savedPlaylists, setSavedPlaylists] = useState<Playlist[]>([])
  const [invitations, setInvitations] = useState<PlaylistInvitation[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const getAuthHeaders = useCallback((): HeadersInit => {
    const token = localStorage.getItem('accessToken')
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
    return headers
  }, [])

  // Fetch user's own playlists
  const fetchPlaylists = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setPlaylists([])
      setSharedPlaylists([])
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      if (!API_BASE_URL) {
        console.warn('Backend URL not configured, skipping playlists fetch')
        setError('Backend not configured')
        return
      }

      // Own and shared playlists are independent, so fetch them together.
      const [myResponse, sharedResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/api/playlists/my`, { headers: getAuthHeaders() }),
        fetch(`${API_BASE_URL}/api/playlists/shared`, { headers: getAuthHeaders() }),
      ])

      if (myResponse.ok) {
        const myData = await myResponse.json()
        if (myData.success) {
          setPlaylists(myData.data.playlists || [])
        }
      } else {
        console.warn(`Failed to fetch own playlists: ${myResponse.status} ${myResponse.statusText}`)
      }

      if (sharedResponse.ok) {
        const sharedData = await sharedResponse.json()
        if (sharedData.success) {
          setSharedPlaylists(sharedData.data.playlists || [])
        }
      } else {
        console.warn(`Failed to fetch shared playlists: ${sharedResponse.status} ${sharedResponse.statusText}`)
      }
    } catch (err) {
      console.error('Error fetching playlists:', err)
      setError('Failed to load playlists')
      setPlaylists([])
      setSharedPlaylists([])
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated, user, getAuthHeaders])

  // Fetch public playlists
  const fetchPublicPlaylists = useCallback(async () => {
    // Don't set global loading state for public playlists (non-critical)
    try {
      // Check if API_BASE_URL is available
      if (!API_BASE_URL) {
        console.warn('Backend URL not configured, skipping public playlists fetch')
        return
      }

      const response = await fetch(`${API_BASE_URL}/api/playlists/public?limit=50`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      // Check if response is ok before parsing JSON
      if (!response.ok) {
        console.warn(`Failed to fetch public playlists: ${response.status} ${response.statusText}`)
        return
      }

      const data = await response.json()
      
      if (data.success) {
        setPublicPlaylists(data.data.playlists || [])
      }
    } catch (err) {
      // Silently handle network errors - public playlists are not critical
      // Only log in development
      if (process.env.NODE_ENV === 'development') {
        console.warn('Error fetching public playlists (non-critical):', err)
      }
      // Set empty array on error to prevent UI issues
      setPublicPlaylists([])
    }
  }, [])

  // Fetch pending invitations
  const fetchInvitations = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setInvitations([])
      return
    }

    try {
      if (!API_BASE_URL) {
        console.warn('Backend URL not configured, skipping invitations fetch')
        return
      }

      const response = await fetch(`${API_BASE_URL}/api/playlists/invitations`, {
        headers: getAuthHeaders()
      })

      if (!response.ok) {
        console.warn(`Failed to fetch invitations: ${response.status} ${response.statusText}`)
        return
      }

      const data = await response.json()
      
      if (data.success) {
        setInvitations(data.data.invitations || [])
      }
    } catch (err) {
      console.error('Error fetching invitations:', err)
      setInvitations([])
    }
  }, [isAuthenticated, user, getAuthHeaders])

  // Fetch saved playlists
  const fetchSavedPlaylists = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setSavedPlaylists([])
      return
    }

    try {
      if (!API_BASE_URL) {
        console.warn('Backend URL not configured, skipping saved playlists fetch')
        return
      }

      const response = await fetch(`${API_BASE_URL}/api/playlists/saved`, {
        headers: getAuthHeaders()
      })

      if (!response.ok) {
        console.warn(`Failed to fetch saved playlists: ${response.status} ${response.statusText}`)
        return
      }

      const data = await response.json()
      
      if (data.success) {
        setSavedPlaylists(data.data.playlists || [])
      }
    } catch (err) {
      console.error('Error fetching saved playlists:', err)
      setSavedPlaylists([])
    }
  }, [isAuthenticated, user, getAuthHeaders])

  // Save a playlist
  const savePlaylist = useCallback(async (playlistId: string): Promise<void> => {
    if (!isAuthenticated) throw new Error('Must be logged in to save a playlist')

    const response = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/save`, {
      method: 'POST',
      headers: getAuthHeaders()
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to save playlist')
    }

    trackPlaylistSave(playlistId)

    // Refresh saved playlists
    await fetchSavedPlaylists()
  }, [isAuthenticated, getAuthHeaders, fetchSavedPlaylists])

  // Unsave a playlist
  const unsavePlaylist = useCallback(async (playlistId: string): Promise<void> => {
    if (!isAuthenticated) throw new Error('Must be logged in to unsave a playlist')

    const response = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/unsave`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to unsave playlist')
    }

    // Refresh saved playlists
    await fetchSavedPlaylists()
  }, [isAuthenticated, getAuthHeaders, fetchSavedPlaylists])

  // Check if a playlist is saved
  const isPlaylistSaved = useCallback((playlistId: string): boolean => {
    return savedPlaylists.some(p => p._id === playlistId)
  }, [savedPlaylists])

  // Create a new playlist
  const createPlaylist = useCallback(async (data: CreatePlaylistData): Promise<Playlist> => {
    if (!isAuthenticated) throw new Error('Must be logged in to create a playlist')

    const payload = { ...data }

    // Same-origin Next route proxies to the backend with a canonical body (avoids CORS / dev URL mismatches).
    const response = await fetch('/api/playlists', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    })

    let result: { success?: boolean; message?: string; data?: { playlist: Playlist } }
    try {
      result = await response.json()
    } catch {
      const err = new Error(`Invalid response from server (${response.status})`) as Error & { status: number }
      err.status = response.status
      throw err
    }

    if (!result.success || !result.data) {
      const err = new Error(result.message || 'Failed to create playlist') as Error & { status: number }
      err.status = response.status
      throw err
    }

    // Primary tier: making a playlist is a deliberate act and counts on its own.
    trackPlaylistCreate(result.data.playlist._id)

    // Refresh playlists
    await fetchPlaylists()
    
    return result.data.playlist
  }, [isAuthenticated, getAuthHeaders, fetchPlaylists])

  // Update a playlist
  const updatePlaylist = useCallback(async (id: string, data: Partial<CreatePlaylistData>): Promise<Playlist> => {
    const payload: Record<string, unknown> = { ...data }

    const response = await fetch(`/api/playlists/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    })

    let result: { success?: boolean; message?: string; data?: { playlist: Playlist } }
    try {
      result = await response.json()
    } catch {
      const err = new Error(`Invalid response from server (${response.status})`) as Error & { status: number }
      err.status = response.status
      throw err
    }

    if (!result.success || !result.data) {
      const err = new Error(result.message || 'Failed to update playlist') as Error & { status: number }
      err.status = response.status
      throw err
    }

    trackPlaylistEdit(id)

    // Refresh playlists
    await fetchPlaylists()
    
    return result.data.playlist
  }, [getAuthHeaders, fetchPlaylists])

  // Delete a playlist
  const deletePlaylist = useCallback(async (id: string): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/api/playlists/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to delete playlist')
    }

    trackPlaylistDelete(id)

    // Refresh playlists
    await fetchPlaylists()
  }, [getAuthHeaders, fetchPlaylists])

  // Cover image. Multipart, so the JSON Content-Type from getAuthHeaders is left
  // off and the browser sets the boundary itself.
  const uploadPlaylistCover = useCallback(async (id: string, file: File): Promise<string> => {
    const token = localStorage.getItem('accessToken')
    const body = new FormData()
    body.append('cover', file)
    const response = await fetch(`${API_BASE_URL}/api/playlists/${encodeURIComponent(id)}/cover`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body,
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result?.success) {
      throw new Error(result?.message || 'Failed to upload cover')
    }
    await fetchPlaylists()
    return result.data.coverImage as string
  }, [fetchPlaylists])

  const removePlaylistCover = useCallback(async (id: string): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/api/playlists/${encodeURIComponent(id)}/cover`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result?.success) {
      throw new Error(result?.message || 'Failed to remove cover')
    }
    await fetchPlaylists()
  }, [getAuthHeaders, fetchPlaylists])

  // Check if user can edit a playlist
  const canEditPlaylist = useCallback((playlist: Playlist): boolean => {
    if (!user) return false
    
    // Owner can always edit
    if (playlist.createdBy._id === user._id || playlist.createdBy.email === user.email) {
      return true
    }

    // Check if user is a collaborator with editor role
    const collaborator = playlist.collaborators?.find(
      c => (c.userId === user._id || c.email === user.email) && c.status === 'accepted'
    )
    
    return collaborator?.role === 'editor'
  }, [user])

  // Add item to playlist
  const addToPlaylist = useCallback(async (playlistId: string, item: AddToPlaylistItem): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/items`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        contentId: item._id,
        contentType: item.type,
        title: item.title,
        company: item.company,
        organization: item.organization,
        author: item.author,
        description: item.description
      })
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to add item to playlist')
    }

    // Refresh playlists
    await fetchPlaylists()
  }, [getAuthHeaders, fetchPlaylists])

  // Remove item from playlist
  const removeFromPlaylist = useCallback(async (playlistId: string, itemId: string): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/items/${itemId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to remove item from playlist')
    }

    trackPlaylistItemRemove(playlistId)

    // Refresh playlists
    await fetchPlaylists()
  }, [getAuthHeaders, fetchPlaylists])

  // Invite collaborator
  const inviteCollaborator = useCallback(async (playlistId: string, email: string, role: 'editor' | 'viewer'): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/collaborators`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ email, role })
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to send invitation')
    }

    trackCollaboratorInvite(playlistId)

    // Refresh playlists
    await fetchPlaylists()
  }, [getAuthHeaders, fetchPlaylists])

  // Remove collaborator
  const removeCollaborator = useCallback(async (playlistId: string, collaboratorId: string): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/collaborators/${collaboratorId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to remove collaborator')
    }

    // Refresh playlists
    await fetchPlaylists()
  }, [getAuthHeaders, fetchPlaylists])

  // Accept invitation
  const acceptInvitation = useCallback(async (playlistId: string): Promise<{ playlistId: string; role: 'editor' | 'viewer' }> => {
    const response = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/accept`, {
      method: 'POST',
      headers: getAuthHeaders()
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to accept invitation')
    }

    trackInvitationRespond(playlistId)

    // Refresh data: editors find it in Mine, viewers in Saved.
    await Promise.all([fetchPlaylists(), fetchSavedPlaylists(), fetchInvitations()])
    return { playlistId: result.data?.playlistId || playlistId, role: result.data?.role === 'viewer' ? 'viewer' : 'editor' }
  }, [getAuthHeaders, fetchPlaylists, fetchSavedPlaylists, fetchInvitations])

  // Decline invitation
  const declineInvitation = useCallback(async (playlistId: string): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/decline`, {
      method: 'POST',
      headers: getAuthHeaders()
    })
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to decline invitation')
    }

    trackInvitationRespond(playlistId)

    // Refresh invitations
    await fetchInvitations()
  }, [getAuthHeaders, fetchInvitations])

  // Get playlist by ID
  const getPlaylistById = useCallback(async (id: string): Promise<Playlist | null> => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/playlists/${id}`, {
        headers: getAuthHeaders(),
        // Receives the signed device cookie before the view beacon fires, so a
        // first-time visitor's one view can count toward unique viewers.
        credentials: 'include'
      })

      const result = await response.json()

      if (response.status === 403) {
        const err = Object.assign(new Error(result?.message || 'You do not have access to this playlist'), { status: 403 })
        throw err
      }

      if (result.success) {
        return result.data.playlist
      }

      return null
    } catch (err) {
      if ((err as { status?: number })?.status === 403) throw err
      console.error('Error fetching playlist:', err)
      return null
    }
  }, [getAuthHeaders])

  // Load playlists on mount
  useEffect(() => {
    if (isAuthenticated) {
      fetchPlaylists()
      fetchInvitations()
      fetchSavedPlaylists()
    } else {
      setPlaylists([])
      setSharedPlaylists([])
      setSavedPlaylists([])
      setInvitations([])
    }
    // Public playlists are not loaded here: the list is ~470 KB of JSON and only
    // the post composer reads it, so it calls fetchPublicPlaylists itself.
  }, [isAuthenticated, fetchPlaylists, fetchInvitations, fetchSavedPlaylists])

  return (
    <PlaylistContext.Provider value={{
      playlists,
      publicPlaylists,
      sharedPlaylists,
      savedPlaylists,
      invitations,
      isLoading,
      error,
      createPlaylist,
      updatePlaylist,
      deletePlaylist,
      uploadPlaylistCover,
      removePlaylistCover,
      addToPlaylist,
      removeFromPlaylist,
      inviteCollaborator,
      removeCollaborator,
      acceptInvitation,
      declineInvitation,
      savePlaylist,
      unsavePlaylist,
      isPlaylistSaved,
      fetchPlaylists,
      fetchPublicPlaylists,
      fetchInvitations,
      fetchSavedPlaylists,
      getPlaylistById,
      canEditPlaylist
    }}>
      {children}
    </PlaylistContext.Provider>
  )
}

export function usePlaylist() {
  const context = useContext(PlaylistContext)
  if (context === undefined) {
    throw new Error('usePlaylist must be used within a PlaylistProvider')
  }
  return context
}
