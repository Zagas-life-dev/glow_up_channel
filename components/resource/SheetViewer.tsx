"use client"

/**
 * Read-only spreadsheet viewer for .xlsx / .csv resources.
 *
 * The sibling of ResourceViewer (PDFs, images) and DocxViewer (Word). Sheets are
 * never converted to PDF — a wide table split across paper pages is unreadable —
 * so the backend parses the workbook and sends its cells as text
 * (services/spreadsheetService). This draws them as a real table: one tab per
 * sheet, a sticky header row, row numbers, a filter box and fullscreen.
 *
 * Read-only like the other viewers: no editing, no selection, no context menu.
 */

import { useEffect, useMemo, useState } from "react"
import {
  RiErrorWarningLine,
  RiFullscreenExitLine,
  RiFullscreenLine,
  RiLoader4Line,
  RiSearchLine,
  RiTableLine,
} from "react-icons/ri"
import { Button } from "@/components/ui/button"
import ApiClient from "@/lib/api-client"
import { cn } from "@/lib/utils"

type Sheet = { name: string; rows: string[][]; rowCount: number; colCount: number; truncated: boolean }

/** A, B, … Z, AA, AB … */
function columnLetter(index: number): string {
  let n = index + 1
  let out = ""
  while (n > 0) {
    const r = (n - 1) % 26
    out = String.fromCharCode(65 + r) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

const NUMERIC = /^[-+]?[\d,]*\.?\d+%?$/

export default function SheetViewer({ resourceId }: { resourceId: string }) {
  const [sheets, setSheets] = useState<Sheet[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [active, setActive] = useState(0)
  const [query, setQuery] = useState("")
  const [headerRow, setHeaderRow] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    // One viewer per resource page, so there is no previous sheet to clear.
    let cancelled = false
    ApiClient.getResourceSheets(resourceId)
      .then((res) => { if (!cancelled) setSheets(res.sheets) })
      .catch(() => { if (!cancelled) setLoadError(true) })
    return () => { cancelled = true }
  }, [resourceId])

  useEffect(() => {
    if (!isFullscreen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsFullscreen(false) }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener("keydown", onKey)
    }
  }, [isFullscreen])

  const sheet = sheets?.[active] ?? null
  const width = useMemo(() => (sheet ? sheet.rows.reduce((m, r) => Math.max(m, r.length), 0) : 0), [sheet])
  const header = sheet && headerRow ? sheet.rows[0] ?? null : null
  const body = useMemo(() => {
    if (!sheet) return []
    const rows = sheet.rows.map((cells, i) => ({ cells, n: i + 1 })).slice(headerRow ? 1 : 0)
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => r.cells.some((c) => c.toLowerCase().includes(q)))
  }, [sheet, headerRow, query])

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-up-xl border border-border bg-card py-16 text-center">
        <RiErrorWarningLine className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Couldn&apos;t load this spreadsheet. Please try again.</p>
      </div>
    )
  }

  if (!sheets) {
    return (
      <div className="flex items-center justify-center rounded-up-xl border border-border bg-card py-24">
        <RiLoader4Line className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!sheet || sheet.rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-up-xl border border-border bg-card py-16 text-center">
        <RiTableLine className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">This spreadsheet is empty.</p>
      </div>
    )
  }

  const cols = Array.from({ length: width }, (_, i) => i)
  const iconBtn = "h-9 w-9 rounded-full text-muted-foreground hover:bg-card hover:text-foreground"

  return (
    <div
      className={cn(
        "flex select-none flex-col outline-none",
        isFullscreen ? "fixed inset-0 z-[70] bg-page" : "overflow-hidden rounded-up-xl border border-border bg-up-fill",
      )}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-up-bar px-2 py-2 backdrop-blur-xl sm:px-3">
        <label className="relative min-w-0 flex-1 sm:max-w-xs">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find in this sheet"
            aria-label="Find in this sheet"
            className="h-9 w-full rounded-full border-[1.5px] border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-up-orange"
          />
        </label>
        <button
          type="button"
          onClick={() => setHeaderRow((h) => !h)}
          aria-pressed={headerRow}
          className={cn(
            "h-9 rounded-full px-3 text-xs font-bold transition-colors",
            headerRow ? "bg-up-orange-tint text-up-orange-ink" : "text-muted-foreground hover:bg-card",
          )}
        >
          First row is header
        </button>
        <span className="ml-auto text-xs font-medium tabular-nums text-muted-foreground">
          {query ? `${body.length} matching` : `${body.length.toLocaleString()} rows`}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setIsFullscreen((f) => !f)}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className={iconBtn}
        >
          {isFullscreen ? <RiFullscreenExitLine className="h-5 w-5" /> : <RiFullscreenLine className="h-5 w-5" />}
        </Button>
      </div>

      {/* Grid */}
      <div
        className={cn("overflow-auto overscroll-contain bg-card", isFullscreen ? "flex-1" : "")}
        style={isFullscreen ? undefined : { maxHeight: "75vh" }}
      >
        <table className="min-w-full border-separate border-spacing-0 text-[13px] leading-snug">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="sticky left-0 z-20 w-10 border-b border-r border-border bg-up-fill px-2 py-1.5" aria-label="Row" />
              {cols.map((c) => (
                <th
                  key={c}
                  scope="col"
                  className={cn(
                    "border-b border-r border-border px-3 text-left align-bottom",
                    header ? "bg-up-lead py-2 font-bold text-up-on-navy" : "bg-up-fill py-1.5 text-center text-[11px] font-semibold text-muted-foreground",
                  )}
                >
                  {header ? (
                    <span className="block max-w-[280px] whitespace-normal">{header[c] || columnLetter(c)}</span>
                  ) : (
                    columnLetter(c)
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map(({ cells, n }) => (
              <tr key={n} className="even:bg-up-fill/60 hover:bg-up-orange-tint/50">
                <td className="sticky left-0 border-b border-r border-border bg-up-fill px-2 py-1.5 text-right text-[11px] tabular-nums text-muted-foreground">
                  {n}
                </td>
                {cols.map((c) => {
                  const v = cells[c] ?? ""
                  return (
                    <td
                      key={c}
                      className={cn(
                        "max-w-[320px] border-b border-r border-border/70 px-3 py-1.5 align-top text-foreground",
                        NUMERIC.test(v.trim()) ? "text-right tabular-nums" : "whitespace-pre-wrap [overflow-wrap:anywhere]",
                      )}
                    >
                      {v}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {body.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">No rows match “{query}”.</p>
        )}
      </div>

      {/* Sheet tabs + cap note */}
      {(sheets.length > 1 || sheet.truncated) && (
        <div className="flex items-center gap-1 overflow-x-auto border-t border-border bg-up-bar px-2 py-1.5">
          {sheets.length > 1 &&
            sheets.map((s, i) => (
              <button
                key={`${s.name}-${i}`}
                type="button"
                onClick={() => { setActive(i); setQuery("") }}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                  i === active ? "bg-up-lead text-up-on-navy" : "text-muted-foreground hover:bg-card hover:text-foreground",
                )}
              >
                {s.name}
              </button>
            ))}
          {sheet.truncated && (
            <span className="ml-auto shrink-0 px-2 text-[11px] text-muted-foreground">
              Showing the first {sheet.rows.length.toLocaleString()} of {sheet.rowCount.toLocaleString()} rows
            </span>
          )}
        </div>
      )}
    </div>
  )
}
