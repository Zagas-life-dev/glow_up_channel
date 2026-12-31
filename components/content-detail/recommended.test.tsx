import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { Recommended } from "./recommended"

const reply = (suggestions: unknown[]) =>
  vi.fn(async () => new Response(JSON.stringify({ success: true, data: { suggestions } })))

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_BACKEND_URL", "http://api.test"))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test("exact names the listing, search opens the filter, missing opens a note", async () => {
  vi.stubGlobal("fetch", reply([
    { career: "learn:excel", mode: "learn", label: "Microsoft Excel", count: 3, state: "exact", listing: { kind: "resource", id: "r1", title: "Excel for Work", org: null } },
    { career: "learn:sql", mode: "learn", label: "SQL and databases", count: 2, state: "search" },
    { career: "learn:tax", mode: "learn", label: "Tax", count: 0, state: "missing", look: "VAT, PAYE and filing returns" },
  ]))
  render(<Recommended kind="job" id="j1" />)

  const hrefOf = (name: RegExp) => screen.getByRole("link", { name, hidden: true }).getAttribute("href")
  await waitFor(() => expect(hrefOf(/Excel for Work/)).toBe("/resources/r1"))
  expect(hrefOf(/See all 3/)).toBe("/search?career=learn%3Aexcel")
  expect(hrefOf(/2 related listings/)).toBe("/search?career=learn%3Asql")

  fireEvent.click(screen.getByRole("button", { name: /Tax/, hidden: true }))
  expect(await screen.findByText(/do not have a course on this on UP yet/)).toBeTruthy()
  expect(screen.getByText(/VAT, PAYE and filing returns/)).toBeTruthy()
})

test("shows no empty heading when there is nothing to recommend", async () => {
  const fetchMock = reply([])
  vi.stubGlobal("fetch", fetchMock)
  const { container } = render(<Recommended kind="event" id="e1" />)
  await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  expect(container.innerHTML).toBe("")
})
