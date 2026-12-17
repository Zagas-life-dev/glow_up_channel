// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { SESSION_IDLE_MS, landingSource, nextSession } from "./traffic"

const CHROME = "Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36"
const SITE = "https://up.test"

describe("landingSource", () => {
  it("campaign tags win", () => {
    expect(landingSource(`${SITE}/?utm_source=Newsletter&utm_medium=email&src=share`, "https://google.com/", CHROME)).toEqual({ source: "newsletter", medium: "email" })
    expect(landingSource(`${SITE}/?utm_source=ig_ads`, "", CHROME)).toEqual({ source: "ig_ads", medium: "campaign" })
  })

  it("share links name the app they were opened in", () => {
    expect(landingSource(`${SITE}/jobs/1?src=share`, "", `${CHROME} Instagram 312`)).toEqual({ source: "instagram", medium: "share" })
    expect(landingSource(`${SITE}/jobs/1?src=share`, "https://t.co/abc", CHROME)).toEqual({ source: "x", medium: "share" })
    expect(landingSource(`${SITE}/jobs/1?src=share`, "", CHROME)).toEqual({ source: "link", medium: "share" })
  })

  it("pushes and emails", () => {
    expect(landingSource(`${SITE}/?src=push`, "", CHROME)).toEqual({ source: "push", medium: "push" })
    expect(landingSource(`${SITE}/?src=digest`, "", CHROME)).toEqual({ source: "digest", medium: "email" })
  })

  it("referrers: search, social, email apps, other sites", () => {
    expect(landingSource(`${SITE}/`, "https://www.google.com.ng/", CHROME)).toEqual({ source: "google", medium: "search" })
    expect(landingSource(`${SITE}/`, "https://l.facebook.com/", CHROME)).toEqual({ source: "facebook", medium: "social" })
    expect(landingSource(`${SITE}/`, "android-app://com.google.android.gm/", CHROME)).toEqual({ source: "gmail", medium: "email" })
    expect(landingSource(`${SITE}/`, "https://www.myschool.edu.ng/news", CHROME)).toEqual({ source: "myschool.edu.ng", medium: "referral" })
  })

  it("internal, in-app and direct", () => {
    expect(landingSource(`${SITE}/jobs?src=story`, `${SITE}/`, CHROME)).toBeNull()
    expect(landingSource(`${SITE}/`, "", `${CHROME} [FB_IAB/FB4A;FBAV/450.0]`)).toEqual({ source: "facebook", medium: "social" })
    expect(landingSource(`${SITE}/`, "", CHROME)).toBeNull()
  })
})

describe("nextSession", () => {
  beforeEach(() => localStorage.clear())

  it("keeps one session while active and counts pages", () => {
    const a = nextSession(1000, { source: "google", medium: "search" })
    const b = nextSession(2000, null)
    expect(b.sid).toBe(a.sid)
    expect(b.seq).toBe(2)
    expect(b.source).toBe("google")
  })

  it("starts again after 30 idle minutes, as direct", () => {
    const a = nextSession(1000, { source: "google", medium: "search" })
    const b = nextSession(1000 + SESSION_IDLE_MS + 1, null)
    expect(b.sid).not.toBe(a.sid)
    expect(b).toMatchObject({ seq: 1, source: "direct", medium: "direct" })
  })

  it("starts again when a new source arrives", () => {
    const a = nextSession(1000, { source: "google", medium: "search" })
    const b = nextSession(2000, { source: "whatsapp", medium: "share" })
    expect(b.sid).not.toBe(a.sid)
    expect(nextSession(3000, { source: "whatsapp", medium: "share" }).sid).toBe(b.sid)
  })
})

describe("trackPageView", () => {
  it("reports a page once when called again straight away", async () => {
    localStorage.clear()
    const { trackPageView } = await import("./traffic")
    trackPageView("/a")
    trackPageView("/a")
    trackPageView("/b")
    expect(JSON.parse(localStorage.getItem("up_traffic")!).seq).toBe(2)
  })
})

describe("discovery helpers", () => {
  it("names the place a card is shown", async () => {
    const { cardSurfaceFor } = await import("./traffic")
    expect(cardSurfaceFor(null, "/")).toBe("feed")
    expect(cardSurfaceFor(null, "/jobs")).toBe("listing")
    expect(cardSurfaceFor(null, "/jobs/64f1a2b3c4d5e6f708091a2b")).toBe("related")
    expect(cardSurfaceFor(null, "/playlists/abc")).toBe("playlist")
    document.body.innerHTML = `<div data-card-surface="search" data-search-id="s1"><article id="c"></article></div>`
    expect(cardSurfaceFor(document.getElementById("c"), "/")).toBe("search")
  })

  it("active time stops after 30 s without input", async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}")))
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://backend.test")
    vi.resetModules()
    const t = await import("./traffic")
    const start = Date.now()
    t.trackPageView("/jobs/64f1a2b3c4d5e6f708091a2b")
    t.noteActivity(start + 10_000)
    t.reportPage(start + 120_000) // idle from 10 s: counts 10 s + 30 s grace
    t.flushTraffic()
    const sent = (fetchMock.mock.calls as unknown as [string, RequestInit][]).flatMap(([, init]) => JSON.parse(init.body as string).events)
    const dwell = sent.find((e: { type: string }) => e.type === "dwell")
    expect(dwell).toMatchObject({ ms: 40_000, contentType: "job", contentId: "64f1a2b3c4d5e6f708091a2b" })
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
})

describe("links out and coming back (#28, #30)", () => {
  const setup = async () => {
    localStorage.clear()
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}")))
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://backend.test")
    vi.resetModules()
    const t = await import("./traffic")
    const sent = () => (fetchMock.mock.calls as unknown as [string, RequestInit][]).flatMap(([, init]) => JSON.parse(init.body as string).events)
    return { t, sent }
  }
  const done = () => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  }

  it("keeps only the other site's host", async () => {
    const { outboundHost } = await import("./traffic")
    expect(outboundHost("https://www.Careers.Example.com/apply?token=secret", "https://up.test")).toBe("careers.example.com")
    expect(outboundHost("https://up.test/jobs/1", "https://up.test")).toBeNull()
    expect(outboundHost("/jobs/1", "https://up.test")).toBeNull()
    expect(outboundHost("mailto:hr@example.com", "https://up.test")).toBeNull()
  })

  it("marks apply links and sends no address", async () => {
    const { t, sent } = await setup()
    document.body.innerHTML = `<div data-outbound-type="job" data-outbound-id="64f1a2b3c4d5e6f708091a2b"><a id="go" data-outbound="apply" target="_blank" href="https://jobs.example.com/apply?ref=me">Apply</a></div><a id="x" href="https://blog.example.org/p">Blog</a>`
    const go = document.getElementById("go")!
    go.addEventListener("click", (e) => e.preventDefault())
    document.addEventListener("click", t.handleOutboundClick, true)
    go.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }))
    const x = document.getElementById("x")!
    x.addEventListener("click", (e) => e.preventDefault())
    x.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0, ctrlKey: true }))
    document.removeEventListener("click", t.handleOutboundClick, true)
    const out = sent().filter((e: { type: string }) => e.type === "outbound")
    expect(out).toHaveLength(2)
    expect(out[0]).toMatchObject({ host: "jobs.example.com", via: "apply", contentType: "job", contentId: "64f1a2b3c4d5e6f708091a2b" })
    expect(JSON.stringify(out[0])).not.toContain("ref=me")
    expect(out[1]).toMatchObject({ host: "blog.example.org", via: "link" })
    done()
  })

  it("counts a return only after the tab was really left, once", async () => {
    const { t, sent } = await setup()
    const now = Date.now()
    t.trackOutbound("https://jobs.example.com/a", "apply")
    expect(t.noteReturn("tab", now + 60_000)).toBe(false) // never hidden: did not go
    t.noteHidden()
    expect(t.noteReturn("tab", now + 1_000)).toBe(false) // a mis-tap
    expect(t.noteReturn("tab", now + 90_000)).toBe(true)
    expect(t.noteReturn("tab", now + 95_000)).toBe(false)
    const back = sent().find((e: { type: string }) => e.type === "return")
    expect(back).toMatchObject({ how: "tab" })
    expect(back.awayMs).toBeGreaterThanOrEqual(89_000)
    done()
  })

  it("a later page load counts as revisit; after a day nothing", async () => {
    const { t } = await setup()
    const now = Date.now()
    t.trackOutbound("https://jobs.example.com/a", "apply")
    expect(t.noteReturn("revisit", now + 30 * 60_000)).toBe(true)
    t.trackOutbound("https://jobs.example.com/b", "apply")
    expect(t.noteReturn("revisit", now + 25 * 60 * 60_000)).toBe(false)
    expect(localStorage.getItem("up_out")).toBeNull()
    done()
  })
})

describe("taps, dead clicks and rage clicks (#32-34)", () => {
  const setup = async () => {
    localStorage.clear()
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}")))
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://backend.test")
    vi.resetModules()
    const t = await import("./traffic")
    const sent = () => {
      t.flushTraffic()
      return (fetchMock.mock.calls as unknown as [string, RequestInit][]).flatMap(([, init]) => JSON.parse(init.body as string).events)
    }
    return { t, sent }
  }
  const click = (el: Element, x = 10, y = 10) => new MouseEvent("click", { bubbles: true, button: 0, clientX: x, clientY: y })
  const fire = (t: Awaited<ReturnType<typeof setup>>["t"], el: Element, now: number, x = 10, y = 10) => {
    const e = click(el, x, y)
    Object.defineProperty(e, "target", { value: el })
    t.handleTap(e, now)
  }

  it("labels: what it says, never names, typed text or numbers from inputs", async () => {
    const { tapLabel, tapArea, tapRole } = await import("./traffic")
    document.body.innerHTML = `
      <nav><button id="b"><svg></svg> Save   for later</button></nav>
      <a id="p" href="/profile/abc">Ada Obi</a>
      <a id="t" href="/profile/me" data-track="Your profile">Ada</a>
      <input id="i" name="search" value="my secret query" />
      <div data-private><button id="x">Ada Obi</button></div>
      <div data-feed-card><img id="img" alt="Acme logo" /></div>`
    expect(tapLabel(document.getElementById("b")!)).toBe("Save for later")
    expect(tapArea(document.getElementById("b")!)).toBe("nav")
    expect(tapLabel(document.getElementById("p")!)).toBe("(profile link)")
    expect(tapLabel(document.getElementById("t")!)).toBe("Your profile")
    expect(tapLabel(document.getElementById("i")!)).toBe("search")
    expect(tapLabel(document.getElementById("x")!)).toBe("(button)")
    expect(tapRole(document.getElementById("img")!)).toBe("image")
    expect(tapArea(document.getElementById("img")!)).toBe("card")
  })

  it("counts taps on controls only, and one rage per burst", async () => {
    const { t, sent } = await setup()
    document.body.innerHTML = `<main><button id="b">Apply</button><p id="txt">Some words</p></main>`
    const b = document.getElementById("b")!
    const now = Date.now()
    fire(t, document.getElementById("txt")!, now - 5000, 300, 300)
    fire(t, b, now)
    fire(t, b, now + 200)
    fire(t, b, now + 400)
    fire(t, b, now + 600)
    const ev = sent().filter((e: { type: string }) => e.type === "tap")
    expect(ev.filter((e: { kind: string }) => e.kind === "tap")).toHaveLength(4)
    expect(ev.filter((e: { kind: string }) => e.kind === "rage")).toHaveLength(1)
    expect(ev[0]).toMatchObject({ role: "button", area: "main", label: "Apply" })
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("fast taps on a control made for them (data-tap-repeat) are not rage", async () => {
    const { t, sent } = await setup()
    document.body.innerHTML = `<main><button id="v" data-tap-repeat>Not for me</button></main>`
    const v = document.getElementById("v")!
    const now = Date.now()
    for (let i = 0; i < 5; i++) fire(t, v, now + i * 150)
    const ev = sent().filter((e: { type: string }) => e.type === "tap")
    expect(ev.filter((e: { kind: string }) => e.kind === "rage")).toHaveLength(0)
    expect(ev.filter((e: { kind: string }) => e.kind === "tap")).toHaveLength(5)
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("a share sheet that opened is not a dead click (lib/tap-response)", async () => {
    vi.useFakeTimers()
    const { t, sent } = await setup()
    const { noteTapResponse } = await import("./tap-response")
    document.body.innerHTML = `<button id="share">Share</button>`
    const share = document.getElementById("share")!
    share.addEventListener("click", () => noteTapResponse())
    fire(t, share, Date.now())
    share.dispatchEvent(new MouseEvent("click"))
    vi.advanceTimersByTime(2000)
    expect(sent().filter((e: { kind?: string }) => e.kind === "dead")).toHaveLength(0)
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("a button that changes nothing is a dead click; one that does is not", async () => {
    vi.useFakeTimers()
    const { t, sent } = await setup()
    document.body.innerHTML = `<button id="dead">Broken</button><button id="live">Open</button><div id="panel" hidden></div>`
    document.getElementById("live")!.addEventListener("click", () => document.getElementById("panel")!.removeAttribute("hidden"))
    fire(t, document.getElementById("dead")!, Date.now(), 10, 10)
    await vi.advanceTimersByTimeAsync(1600)
    const live = document.getElementById("live")!
    fire(t, live, Date.now() + 5000, 200, 200)
    live.click()
    await vi.advanceTimersByTimeAsync(1600)
    const dead = sent().filter((e: { kind: string }) => e.kind === "dead")
    expect(dead.map((e: { label: string }) => e.label)).toEqual(["Broken"])
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("a button that opens a native picker (the page loses focus) is not a dead click", async () => {
    vi.useFakeTimers()
    const { t, sent } = await setup()
    document.body.innerHTML = `<button id="photo" aria-label="Change photo">+</button>`
    fire(t, document.getElementById("photo")!, Date.now(), 10, 10)
    window.dispatchEvent(new Event("blur")) // the file picker opened
    await vi.advanceTimersByTimeAsync(1600)
    expect(sent().filter((e: { kind: string }) => e.kind === "dead")).toEqual([])
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("a button that clicks a hidden file input is not a dead click, even with no blur (iOS)", async () => {
    vi.useFakeTimers()
    const { t, sent } = await setup()
    document.body.innerHTML = `<button id="photo" aria-label="Change photo">+</button><input id="file" type="file" hidden />`
    const photo = document.getElementById("photo")!
    photo.addEventListener("click", () => document.getElementById("file")!.click())
    fire(t, photo, Date.now(), 10, 10)
    photo.click()
    await vi.advanceTimersByTimeAsync(1600)
    expect(sent().filter((e: { kind: string }) => e.kind === "dead")).toEqual([])
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("the current settings section and a plain photo are not dead clicks", async () => {
    vi.useFakeTimers()
    const { t, sent } = await setup()
    document.body.innerHTML = `<nav><button id="cur" aria-current="page">Profile</button></nav><img id="pic" alt="" src="x.png" />`
    fire(t, document.getElementById("cur")!, Date.now(), 10, 10)
    fire(t, document.getElementById("pic")!, Date.now() + 5000, 200, 200)
    await vi.advanceTimersByTimeAsync(1600)
    expect(sent().filter((e: { kind: string }) => e.kind === "dead")).toEqual([])
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("the open tab and a button that moves focus are not dead clicks", async () => {
    vi.useFakeTimers()
    const { t, sent } = await setup()
    document.body.innerHTML = `<button role="tab" aria-selected="true" id="tab">Code</button><button id="go">Type it</button><input id="box" />`
    const go = document.getElementById("go")!
    go.addEventListener("click", () => document.getElementById("box")!.focus())
    fire(t, document.getElementById("tab")!, Date.now(), 10, 10)
    fire(t, go, Date.now() + 5000, 200, 200)
    go.click()
    await vi.advanceTimersByTimeAsync(1600)
    expect(sent().filter((e: { kind: string }) => e.kind === "dead")).toHaveLength(0)
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
})

describe("sign-up steps (#37, #38)", () => {
  it("short failure codes, never messages", async () => {
    const { authReason } = await import("./traffic")
    expect(authReason({ status: 429, message: "Too many codes for ada@x.com" })).toBe("http_429")
    expect(authReason(new TypeError("Failed to fetch"))).toBe("network")
    expect(authReason(new Error("kachi@example.com is not allowed"))).toBe("error")
  })

  it("the account step keeps the visitor id from before sign-in", async () => {
    localStorage.clear()
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}")))
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://backend.test")
    vi.resetModules()
    const t = await import("./traffic")
    t.trackAuth("start", { mode: "signup" })
    const before = t.visitorId()
    localStorage.removeItem("up_vid") // what clearAnonId does on sign-in
    t.trackAuth("account", { mode: "signup", method: "code", newUser: true, vid: before })
    const sent = (fetchMock.mock.calls as unknown as [string, RequestInit][]).flatMap(([, init]) => JSON.parse(init.body as string).events)
    const auth = sent.filter((e: { type: string }) => e.type === "auth")
    expect(auth.map((e: { step: string }) => e.step)).toEqual(["start", "account"])
    expect(auth[1].vid).toBe(auth[0].vid)
    expect(JSON.stringify(auth)).not.toContain("@")
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
})

describe("payment steps (#43)", () => {
  it("pressing pay is sent at once, before Paystack opens", async () => {
    localStorage.clear()
    const beacon = vi.fn(() => true)
    Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true })
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://backend.test")
    vi.resetModules()
    const t = await import("./traffic")
    t.trackPay("price_view", { amountNg: 26875, track: "listing" })
    t.trackPay("pay_click", { amountNg: 26875, track: "listing" })
    expect(beacon).toHaveBeenCalledTimes(1)
    const body = JSON.parse(await ((beacon.mock.calls[0] as unknown[])[1] as Blob).text())
    expect(body.events.map((e: { type: string; step: string }) => `${e.type}:${e.step}`)).toEqual(["pay:price_view", "pay:pay_click"])
    expect(body.events[0].vid).toBe(body.events[1].vid)
    vi.unstubAllEnvs()
  })
})

describe("apply return (#45)", () => {
  it("coming back from an apply link tells the survey which listing", async () => {
    localStorage.clear()
    sessionStorage.clear()
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "")
    vi.resetModules()
    const t = await import("./traffic")
    const seen: unknown[] = []
    window.addEventListener(t.APPLY_RETURN_EVENT, (e) => seen.push((e as CustomEvent).detail))
    t.trackOutbound("https://jobs.example.com/apply", "apply", { contentType: "job", contentId: "64f1a2b3c4d5e6f708091a2b" })
    t.noteHidden()
    expect(t.noteReturn("tab", Date.now() + 60_000)).toBe(true)
    expect(seen).toEqual([expect.objectContaining({ via: "apply", contentType: "job", contentId: "64f1a2b3c4d5e6f708091a2b" })])
    expect(t.takeApplyReturn()).toMatchObject({ contentId: "64f1a2b3c4d5e6f708091a2b" })
    expect(t.takeApplyReturn()).toBeNull()
    // An ordinary link out asks nothing.
    t.trackOutbound("https://news.example.com/", "link")
    t.noteHidden()
    t.noteReturn("tab", Date.now() + 60_000)
    expect(seen).toHaveLength(1)
    vi.unstubAllEnvs()
  })
})

describe("one pipeline (#46, #48)", () => {
  it("stamps visitor, session and share code on every event, and sends nothing when stats are off", async () => {
    vi.resetModules()
    vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "https://api.test")
    localStorage.clear()
    document.cookie = "up_ref=Ab3dE6gh; path=/"
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}")))
    vi.stubGlobal("fetch", fetchMock)
    const t = await import("./traffic")
    const { setConsent } = await import("./consent")
    const sent = () => (fetchMock.mock.calls as unknown as [string, RequestInit][]).flatMap(([, init]) => JSON.parse(init.body as string).events)

    t.trackPageView("/jobs")
    t.trackSearch({ q: "nurse", results: 2, tab: "jobs", filters: [], more: false })
    t.flushTraffic()
    const [view, search] = sent()
    expect(view.share).toBe("Ab3dE6gh")
    expect(search.share).toBe("Ab3dE6gh")
    expect(search.vid).toBe(view.vid)
    expect(search.sid).toBe(view.sid)

    fetchMock.mockClear()
    setConsent("denied", "denied")
    t.trackPageView("/events")
    t.flushTraffic()
    expect(sent()).toEqual([])
    document.cookie = "up_ref=; path=/; max-age=0"
    vi.unstubAllEnvs()
  })
})
