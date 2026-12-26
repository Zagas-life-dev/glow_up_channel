import { NextRequest, NextResponse, after } from "next/server"

/**
 * GET /api/email/open?n=<send id>: the 1x1 image at the end of marketing emails.
 *
 * Always answers with the image, then tells the backend (POST /api/email/opened),
 * which counts each email once. A bad id or a slow backend never shows as a
 * broken picture in someone's inbox.
 */
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64")

export async function GET(request: NextRequest) {
  const n = request.nextUrl.searchParams.get("n") || ""
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/$/, "")
  if (backend && /^[a-f0-9]{24}$/i.test(n)) {
    after(async () => {
      await fetch(`${backend}/api/email/opened`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ n }),
      }).catch(() => undefined)
    })
  }
  return new NextResponse(new Uint8Array(GIF), {
    headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" },
  })
}
