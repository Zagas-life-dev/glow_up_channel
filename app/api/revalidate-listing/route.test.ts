import { beforeEach, describe, expect, it, vi } from "vitest"

const { revalidateTag, revalidatePath } = vi.hoisted(() => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn() }))
vi.mock("next/cache", () => ({ revalidateTag, revalidatePath }))

import { NextRequest } from "next/server"
import { POST } from "./route"
import { listingCacheTag } from "@/lib/listing-cache"

const ID = "6b180a905c0fd4d98c836d64"

function req(body: unknown, auth = true) {
  return new NextRequest("http://localhost/api/revalidate-listing", {
    method: "POST",
    headers: { "content-type": "application/json", ...(auth && { authorization: "Bearer t" }) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
}

describe("POST /api/revalidate-listing", () => {
  beforeEach(() => {
    revalidateTag.mockClear()
    revalidatePath.mockClear()
  })

  it("expires the data entry the page reads and the page itself", async () => {
    const res = await POST(req({ kind: "opportunity", id: ID }))
    expect(res.status).toBe(200)
    expect(revalidateTag).toHaveBeenCalledWith(`listing:opportunities:${ID}`, { expire: 0 })
    expect(revalidatePath).toHaveBeenCalledWith(`/opportunities/${ID}`)
  })

  it("uses the same tag the server fetch is tagged with", async () => {
    await POST(req({ kind: "event", id: ID }))
    expect(revalidateTag.mock.calls[0][0]).toBe(listingCacheTag("events", ID))
  })

  it("rejects unsigned callers, unknown kinds and bad ids", async () => {
    expect((await POST(req({ kind: "job", id: ID }, false))).status).toBe(401)
    expect((await POST(req({ kind: "post", id: ID }))).status).toBe(400)
    expect((await POST(req({ kind: "job", id: "../x" }))).status).toBe(400)
    expect((await POST(req("not json"))).status).toBe(400)
    expect(revalidateTag).not.toHaveBeenCalled()
  })
})
