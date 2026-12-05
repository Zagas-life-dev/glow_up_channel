"use client"

/** A headline number with its change against the period before, linking to the detail. */

import Link from "next/link"
import { RiArrowRightDownLine, RiArrowRightUpLine, RiSubtractLine } from "react-icons/ri"

import type { Change } from "@/lib/analytics/health"
import { cn } from "@/lib/utils"

export function ChangeLine({ change, period }: { change: Change; period: string }) {
  const Icon = change.tone === "good" ? RiArrowRightUpLine : change.tone === "bad" ? RiArrowRightDownLine : RiSubtractLine
  return (
    <p className="mt-1 text-xs leading-5">
      {change.tone === "none" ? null : (
        <Icon
          aria-hidden
          className={cn(
            "mr-1 inline h-3.5 w-3.5 align-[-2px]",
            change.tone === "good" && "text-emerald-600 dark:text-emerald-400",
            change.tone === "bad" && "text-red-600 dark:text-red-400",
            change.tone === "flat" && "text-muted-foreground",
          )}
        />
      )}
      <span className="font-medium text-foreground">{change.text}</span>
      {period && change.tone !== "none" ? <span className="text-muted-foreground"> vs {period}</span> : null}
    </p>
  )
}

export function Kpi({ label, value, change, period = "", explain, href }: { label: string; value: string; change?: Change; period?: string; explain: string; href: string }) {
  return (
    <Link
      href={href}
      data-kpi={label}
      className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-foreground sm:text-[1.75rem]">{value}</p>
      {change ? <ChangeLine change={change} period={period} /> : null}
      <p className="mt-2 text-xs text-muted-foreground">{explain}</p>
    </Link>
  )
}

