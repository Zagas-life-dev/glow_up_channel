/**
 * Groups the per-card engagement-status lookups into one request.
 *
 * Each feed card asks for its own like/save state on mount. Sent one by one,
 * that was a GET plus a CORS preflight per card — over a third of all backend
 * traffic. Calls made within WINDOW_MS of each other now go out as a single
 * POST /api/engagement/status/batch.
 *
 * If the backend has no batch route yet (404 — frontend deployed first), the
 * batcher falls back to the old per-card call for the rest of the session.
 */

export type EngagementType = 'opportunities' | 'events' | 'jobs' | 'resources'

export type EngagementStatus = {
  isSaved: boolean
  isLiked: boolean
  hasApplied?: boolean
  isRegistered?: boolean
}

type Pending = {
  type: EngagementType
  id: string
  resolve: (s: EngagementStatus) => void
  reject: (e: unknown) => void
}

/** Returns the map keyed `type:id`, or null when the batch route does not exist. */
export type FetchBatch = (
  items: { type: EngagementType; id: string }[],
) => Promise<Record<string, EngagementStatus> | null>

export type FetchSingle = (type: EngagementType, id: string) => Promise<EngagementStatus>

const WINDOW_MS = 25
const MAX_BATCH = 100

const empty = (): EngagementStatus => ({ isSaved: false, isLiked: false, hasApplied: false, isRegistered: false })

export function createEngagementStatusBatcher(fetchBatch: FetchBatch, fetchSingle: FetchSingle) {
  let queue: Pending[] = []
  let timer: ReturnType<typeof setTimeout> | null = null
  let batchUnsupported = false

  const flush = async () => {
    timer = null
    const all = queue
    queue = []
    for (let i = 0; i < all.length; i += MAX_BATCH) {
      void send(all.slice(i, i + MAX_BATCH))
    }
  }

  const send = async (group: Pending[]) => {
    try {
      const map = await fetchBatch(group.map(({ type, id }) => ({ type, id })))
      if (map === null) {
        batchUnsupported = true
        for (const p of group) fetchSingle(p.type, p.id).then(p.resolve, p.reject)
        return
      }
      for (const p of group) p.resolve(map[`${p.type}:${p.id}`] ?? empty())
    } catch (error) {
      for (const p of group) p.reject(error)
    }
  }

  return function get(type: EngagementType, id: string): Promise<EngagementStatus> {
    if (batchUnsupported) return fetchSingle(type, id)
    return new Promise((resolve, reject) => {
      queue.push({ type, id, resolve, reject })
      if (!timer) timer = setTimeout(flush, WINDOW_MS)
    })
  }
}
