import { revalidatePath, revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"
import { LISTING_SEGMENTS, isListingId, isListingKind, listingCacheTag } from "@/lib/listing-cache"

/**
 * Expire the cached public page of one listing right after it is edited, so the
 * change shows on the next visit instead of after the ISR window.
 *
 * Called by ApiClient after a successful save. Only signed-in callers (a Bearer
 * header) are accepted; the worst a caller can do is make one page re-render.
 */
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  if (!request.headers.get("authorization")?.startsWith("Bearer ")) {
    return NextResponse.json({ success: false, message: "Authentication required" }, { status: 401 })
  }

  let body: { kind?: unknown; id?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 })
  }

  const { kind, id } = body ?? {}
  if (!isListingKind(kind) || !isListingId(id)) {
    return NextResponse.json({ success: false, message: "Invalid listing" }, { status: 400 })
  }

  const segment = LISTING_SEGMENTS[kind]
  // expire: 0 drops the fetch now; the default profile would serve the old copy once more.
  revalidateTag(listingCacheTag(segment, id), { expire: 0 })
  revalidatePath(`/${segment}/${id}`)

  return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } })
}
