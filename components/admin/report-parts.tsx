"use client"

/**
 * Small building blocks shared by the admin analytics summary pages: labelled
 * proportion bars (one hue: these are categories, so the length carries the
 * value), a plain table, takeaways and "see the detail" links.
 */

import Link from "next/link"
import { RiAlarmWarningLine, RiArrowRightLine, RiErrorWarningLine, RiInformationLine, RiLightbulbLine } from "react-icons/ri"

import { cn } from "@/lib/utils"

export const ORANGE = "#d95f00"

export type BarRow = { label: string; value: string; share: number | null; note?: string | null; href?: string }

export function Bars({ rows, labelWidth = "8rem", empty = "Nothing yet in this period." }: { rows: BarRow[]; labelWidth?: string; empty?: string }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const label = r.href ? (
          <Link href={r.href} className="truncate text-sm text-foreground hover:underline">
            {r.label}
          </Link>
        ) : (
          <p className="truncate text-sm text-foreground">{r.label}</p>
        )
        return (
          <div
            key={r.label}
            className="grid items-center gap-3"
            style={{ gridTemplateColumns: `${labelWidth} 1fr auto` }}
            title={`${r.label}: ${r.value}${r.note ? ` (${r.note})` : ""}`}
          >
            {label}
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full" style={{ width: `${Math.min(1, Math.max(0, r.share ?? 0)) * 100}%`, background: ORANGE }} />
            </div>
            <p className="whitespace-nowrap text-right text-sm tabular-nums text-foreground">
              {r.value}
              {r.note ? <span className="ml-1.5 text-xs text-muted-foreground">{r.note}</span> : null}
            </p>
          </div>
        )
      })}
    </div>
  )
}

export function Table({ head, rows, empty = "Nothing yet in this period." }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            {head.map((h, i) => (
              <th key={h} className={cn("whitespace-nowrap pb-2 pl-3 font-medium first:pl-0", i > 0 && "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={cn("py-2.5", j === 0 ? "max-w-[18rem] truncate text-foreground" : "whitespace-nowrap pl-3 text-right tabular-nums")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Takeaways({ items }: { items: string[] }) {
  if (!items.length) return null
  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4" data-takeaways>
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <RiLightbulbLine className="h-4 w-4 text-primary" aria-hidden />
        What this tells us
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  )
}

export function DetailLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
      {children}
      <RiArrowRightLine className="h-3.5 w-3.5" aria-hidden />
    </Link>
  )
}

export type FindingItem = { level: "serious" | "warning" | "info"; text: string; href: string }

/** Problems and facts worth knowing, worst first, each linking to the detail. */
export function Findings({ items, empty = "Nothing stands out in this period." }: { items: FindingItem[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground" data-findings="0">{empty}</p>
  return (
    <ul className="space-y-2" data-findings={items.length}>
      {items.map((f) => (
        <li key={f.text}>
          <Link href={f.href} data-finding={f.level} className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 transition-colors hover:bg-muted/40">
            {f.level === "serious" ? (
              <RiErrorWarningLine className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-label="Serious" />
            ) : f.level === "warning" ? (
              <RiAlarmWarningLine className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-label="Worth a look" />
            ) : (
              <RiInformationLine className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-label="For information" />
            )}
            <p className="min-w-0 flex-1 text-sm text-foreground">{f.text}</p>
            <RiArrowRightLine className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  )
}

export type Step = { label: string; people: number }

/**
 * A stage of the path as steps: bar length is the share of the stage's first
 * step, and each step says what share of the step before made it.
 */
export function StepBars({ steps, unit = "people" }: { steps: Step[]; unit?: string }) {
  const top = steps[0]?.people || 0
  if (!top) return <p className="text-sm text-muted-foreground">Nobody reached this stage in this period.</p>
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => {
        const before = i ? steps[i - 1].people : null
        const kept = before ? Math.min(1, s.people / before) : null
        return (
          <li key={s.label} className="grid grid-cols-[9.5rem_1fr_auto] items-center gap-3" title={`${s.label}: ${s.people.toLocaleString()} ${unit}`} data-flow-step={s.label}>
            <p className="text-sm text-foreground">{s.label}</p>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full" style={{ width: `${Math.max((s.people / top) * 100, s.people ? 1 : 0)}%`, background: ORANGE }} />
            </div>
            <p className="whitespace-nowrap text-right text-sm tabular-nums text-foreground">
              {s.people.toLocaleString()}
              {kept != null ? <span className={cn("ml-1.5 text-xs", kept < 0.5 ? "font-medium text-red-600 dark:text-red-400" : "text-muted-foreground")}>{Math.round(kept * 100)}%</span> : null}
            </p>
          </li>
        )
      })}
    </ol>
  )
}
