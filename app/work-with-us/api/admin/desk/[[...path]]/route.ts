import { NextResponse } from "next/server"

import { backendUrl } from "../../../../server/api"

/**
 * Pass-through to the backend's desk routes (latest-glowup-channel
 * controllers/workWithUsDeskController.js): verdicts, drafts, one-time sends
 * and leads. The admin check and the send lock both live in the backend, on the
 * token forwarded here; this host holds no secret and sends nothing itself.
 *
 *   GET  /work-with-us/api/admin/desk/leads
 *   POST /work-with-us/api/admin/desk          save drafts / verdict / special
 *   POST /work-with-us/api/admin/desk/send     send one reply, at most once
 */
const ALLOWED = new Set(["", "send", "leads"])

async function forward(request: Request, path: string[] | undefined) {
  const header = request.headers.get("authorization") ?? ""
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : ""
  if (!token) return NextResponse.json({ error: "Sign in with an admin account to do this." }, { status: 401 })

  const sub = (path ?? []).join("/")
  if (!ALLOWED.has(sub)) return NextResponse.json({ error: "Not found" }, { status: 404 })

  let base: string
  try {
    base = backendUrl()
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 503 })
  }

  const url = new URL(request.url)
  const target = `${base}/api/work-with-us/desk${sub ? `/${sub}` : ""}${url.search}`
  let response: Response
  try {
    response = await fetch(target, {
      method: request.method,
      cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      ...(request.method === "POST" && { body: await request.text() }),
    })
  } catch {
    return NextResponse.json({ error: "Could not reach the backend. Nothing was sent." }, { status: 503 })
  }
  const json = await response.json().catch(() => null)
  if (!response.ok && !json?.data) {
    return NextResponse.json({ error: json?.message || `The backend refused that (HTTP ${response.status})` }, { status: response.status })
  }
  // Send outcomes (already_sent, held …) come back with their data so the page can say why.
  return NextResponse.json(json?.data ?? json, { status: response.status })
}

type Ctx = { params: Promise<{ path?: string[] }> }

export async function GET(request: Request, { params }: Ctx) {
  return forward(request, (await params).path)
}

export async function POST(request: Request, { params }: Ctx) {
  return forward(request, (await params).path)
}
