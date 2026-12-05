/**
 * Tracking list #17: no fingerprinting and no third-party cookies.
 *
 * UP's own tracking runs on first-party cookies (lib/attribution-cookies) and
 * our own backend. This fails the build if an ad or analytics tag, or a
 * fingerprinting library, is added to the app. Google sign-in is the one
 * outside script, and only loads when someone signs in.
 * PostHog and Clarity (#44, #47) are the deliberate exceptions: loaded from their
 * own hosts only after consent (components/analytics/replay-host.tsx).
 */
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const ROOTS = ["app", "components", "lib", "hooks"]
const BANNED = [
  /fingerprintjs|@fingerprint|clientjs|canvas\.toDataURL\([^)]*\).*hash/i,
  /googletagmanager\.com|google-analytics\.com|gtag\(/i,
  /connect\.facebook\.net|fbq\(/i,
  /doubleclick\.net|adservice\.google|hotjar\.com|static\.ads-twitter|analytics\.tiktok|snap\.licdn/i,
  /youtube\.com\/embed/i, // use youtube-nocookie.com
]
const ALLOWED_SCRIPT_HOSTS = ["accounts.google.com"]

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return name === "node_modules" ? [] : files(p)
    return /\.(tsx?|jsx?)$/.test(name) && !/\.test\./.test(name) ? [p] : []
  })
}

const all = ROOTS.flatMap((r) => files(join(process.cwd(), r)))

describe("privacy guard", () => {
  it("has no ad tags, analytics tags or fingerprinting", () => {
    const hits = all.flatMap((f) => {
      const src = readFileSync(f, "utf8")
      return BANNED.filter((re) => re.test(src)).map((re) => `${f}: ${re}`)
    })
    expect(hits).toEqual([])
  })

  it("loads outside scripts only from allowed hosts", () => {
    const hits = all.flatMap((f) => {
      const src = readFileSync(f, "utf8")
      return [...src.matchAll(/(?:src\s*[=:]\s*|SRC\s*=\s*)["'`](https?:\/\/[^"'`/]+)[^"'`]*\.js[^"'`]*["'`]/g)]
        .map((m) => new URL(m[1]).host)
        .filter((h) => !ALLOWED_SCRIPT_HOSTS.includes(h))
        .map((h) => `${f}: ${h}`)
    })
    expect(hits).toEqual([])
  })
})
