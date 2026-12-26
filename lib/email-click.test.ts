// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const ID = "6b2a00000000000000000001"

describe("reportEmailClick", () => {
  const fetchMock = vi.fn(async (..._args: unknown[]) => new Response("{}"))
  let allowed = true

  beforeEach(() => {
    vi.resetModules()
    fetchMock.mockClear()
    allowed = true
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "https://api.test")
    vi.stubGlobal("fetch", fetchMock)
    vi.doMock("@/lib/consent", () => ({ statsAllowed: () => allowed }))
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })
  const land = async (path: string) => {
    window.history.replaceState(null, "", path)
    ;(await import("@/lib/traffic")).reportEmailClick()
  }

  it("reports the send and cleans the address", async () => {
    await land(`/jobs/1?utm_source=email&en=${ID}#top`)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/email/clicked")
    expect((fetchMock.mock.calls[0][1] as RequestInit).body).toBe(JSON.stringify({ n: ID }))
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/jobs/1?utm_source=email#top")
  })

  it("sends nothing for a bad id, no id, or statistics turned off", async () => {
    await land("/?en=nope")
    await land("/jobs/1")
    allowed = false
    await land(`/?en=${ID}`)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(window.location.search).toBe("")
  })
})
