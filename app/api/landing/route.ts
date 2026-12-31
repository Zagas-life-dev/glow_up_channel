import { NextResponse, type NextRequest } from "next/server"
import { getLanding, getSentence } from "@/lib/landing/build"
import { parsePick } from "@/lib/landing/words"

/**
 * GET /api/landing            everything the landing page shows
 * GET /api/landing?words=1.2.0 the cards for one sentence
 *
 * Public listings only. Held at the edge, so most taps never reach the backend.
 */
export async function GET(request: NextRequest) {
  const words = request.nextUrl.searchParams.get("words")
  const headers = { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" }
  try {
    if (words === null) {
      const data = await getLanding()
      if (data) return NextResponse.json(data, { headers })
    } else {
      const pick = parsePick(words)
      if (!pick) return NextResponse.json({ message: "Unknown sentence" }, { status: 400 })
      return NextResponse.json({ cards: await getSentence(pick) }, { headers })
    }
  } catch (error) {
    console.error("landing route:", error instanceof Error ? error.message : error)
  }
  return NextResponse.json({ message: "Listings are not available" }, { status: 503, headers: { "Cache-Control": "no-store" } })
}
