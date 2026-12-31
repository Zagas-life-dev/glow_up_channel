import { existsSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { describe, expect, it } from "vitest"
import LOGOS from "./company-logos.json"
import { companyKey, companyLogo, companySite } from "./company-logo"

const script = createRequire(import.meta.url)(path.resolve("scripts/company-logos.cjs")) as { companyKey: (name: string) => string }

describe("companyKey", () => {
  it("reads one company written several ways as the same", () => {
    expect(companyKey("Unilever Nigeria PLC")).toBe(companyKey("Unilever"))
    expect(companyKey("First & Co. (Lagos) Ltd")).toBe("first co")
  })

  it("agrees with the script that fills the list", () => {
    for (const name of ["Unilever Nigeria PLC", "First & Co. (Lagos) Ltd", "Société Générale", "O'Neil-Smith Inc.", "UNICEF"]) {
      expect(script.companyKey(name)).toBe(companyKey(name))
    }
  })
})

it("has a file behind every logo on the list", () => {
  const missing = Object.values(LOGOS as Record<string, { file: string }>).filter((logo) => !existsSync(path.resolve("public/company-logos", logo.file)))
  expect(missing).toEqual([])
})

describe("companySite", () => {
  it("finds the company's own site", () => {
    expect(companySite({ url: "https://careers.example.com/jobs/1" })).toBe("example.com")
    expect(companySite({ url: "https://jobs.example.co.ke/1" })).toBe("example.co.ke")
    expect(companySite({ applicationLink: "mailto:hr@example.org?subject=Hi" })).toBe("example.org")
  })

  it("ignores job boards, mail and forms", () => {
    expect(companySite({ url: "https://www.linkedin.com/jobs/1" })).toBeNull()
    expect(companySite({ applicationLink: "mailto:someone@gmail.com" })).toBeNull()
    expect(companySite({ url: "https://docs.google.com/forms/x" })).toBeNull()
    expect(companySite({ url: "not a link" })).toBeNull()
  })
})

describe("companyLogo", () => {
  it("prefers the checked list, then the company's own icon, then nothing", () => {
    expect(companyLogo({ company: "UNICEF" })?.src).toMatch(/^\/company-logos\//)
    expect(companyLogo({ company: "Nobody Knows Us", url: "https://example.com" })?.unchecked).toBe(true)
    expect(companyLogo({ company: "Nobody Knows Us" })).toBeNull()
  })
})
