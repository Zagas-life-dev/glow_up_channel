import type { ViewerSource } from "@/components/resource/ResourceViewer"
import ApiClient from "@/lib/api-client"
import { trackResourceProgress } from "@/lib/tracking"

/** A resource, read through the resource content proxy. Its file is fetched once, however many readers draw it. */
export function resourceSource(resourceId: string): ViewerSource {
  let file: Promise<Blob> | null = null
  return {
    id: resourceId,
    loadContent: () =>
      (file ??= ApiClient.getResourceContentBlob(resourceId).catch((error: unknown) => {
        file = null
        throw error
      })),
    loadProgress: async () => {
      const progress = await ApiClient.getResourceProgress(resourceId)
      return progress?.page ?? null
    },
    saveProgress: (page, pageCount) => {
      ApiClient.saveResourceProgress(resourceId, page, pageCount ?? undefined).catch(() => {})
      // Secondary tier, throttled to once a minute inside trackResourceProgress:
      // page turns fire far too often to report raw, and a minute of sustained
      // reading is the unit that actually means someone sat down with the thing.
      trackResourceProgress(resourceId)
    },
  }
}
