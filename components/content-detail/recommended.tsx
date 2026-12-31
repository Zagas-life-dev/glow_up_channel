"use client"

/**
 * The Recommended section of a listing page.
 *
 * Each suggestion is one of three things: the exact listing on UP, a search of
 * everything related, or something UP does not have yet, which opens a note on what
 * to look for elsewhere. The last is shown on purpose: a reader should learn what a
 * job needs even when UP cannot supply it.
 */

import Link from "next/link"
import { useEffect, useState, type ReactNode } from "react"
import { RiArrowRightSLine, RiBookOpenLine, RiBriefcaseLine, RiInformationLine } from "react-icons/ri"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  careerSearchHref,
  fetchRecommended,
  listingHref,
  type RecommendKind,
  type Suggestion,
} from "@/lib/recommended"

type Missing = Extract<Suggestion, { state: "missing" }>

const ROW =
  "group/row flex min-h-14 w-full items-center gap-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-up-orange rounded-up-sm"

function RowBody({ mode, title, note, chevron }: { mode: Suggestion["mode"]; title: string; note: ReactNode; chevron?: ReactNode }) {
  const Icon = mode === "learn" ? RiBookOpenLine : RiBriefcaseLine
  return (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-up-fill text-foreground">
        <Icon className="h-[18px] w-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] font-bold leading-snug text-foreground transition-colors group-hover/row:text-up-orange-ink">
          {title}
        </span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{note}</span>
      </span>
      {chevron ?? <RiArrowRightSLine className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />}
    </>
  )
}

function Row({ item, onMissing }: { item: Suggestion; onMissing: (item: Missing) => void }) {
  if (item.state === "missing") {
    return (
      <button type="button" className={ROW} onClick={() => onMissing(item)}>
        <RowBody
          mode={item.mode}
          title={item.label}
          note="Not on UP yet. See what to look for"
          chevron={<RiInformationLine className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />}
        />
      </button>
    )
  }

  const all = `See all ${item.count}`
  if (item.state === "search") {
    return (
      <Link href={careerSearchHref(item.career)} className={ROW}>
        <RowBody mode={item.mode} title={item.label} note={item.count === 1 ? "1 related listing" : `${item.count} related listings`} />
      </Link>
    )
  }

  const { listing } = item
  return (
    <>
      <Link href={listingHref(listing.kind, listing.id)} className={ROW}>
        <RowBody mode={item.mode} title={listing.title} note={[item.label, listing.org].filter(Boolean).join(" · ")} />
      </Link>
      {item.count > 1 ? (
        <Link
          href={careerSearchHref(item.career)}
          className="-mt-2 mb-1 ml-12 inline-flex min-h-11 items-center text-[13px] font-bold text-up-orange-ink underline-offset-2 hover:underline"
        >
          {all} for {item.label}
        </Link>
      ) : null}
    </>
  )
}

function MissingNote({ item }: { item: Missing }) {
  const learning = item.mode === "learn"
  return (
    <>
      <DialogHeader className="pr-10">
        <DialogTitle>{item.label}</DialogTitle>
        <DialogDescription>
          {learning
            ? "We do not have a course on this on UP yet. It is still worth learning."
            : "We do not have openings for this on UP yet. It is still worth looking for."}
        </DialogDescription>
      </DialogHeader>
      {item.look ? (
        <div>
          <p className="text-[15px] font-bold text-foreground">Look for a course that covers</p>
          <p className="mt-1 text-[15px] leading-relaxed text-foreground first-letter:uppercase">{item.look}.</p>
        </div>
      ) : null}
      {item.asks?.length ? (
        <div>
          <p className="text-[15px] font-bold text-foreground">What this work usually asks for</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {item.asks.map((ask) => (
              <li key={ask} className="rounded-full bg-up-fill px-3 py-1.5 text-[13px] font-medium text-foreground">
                {ask}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  )
}

const GROUPS = [
  { mode: "learn", title: "What to learn for this" },
  { mode: "work", title: "Where this can take you" },
] as const

/** The suggestions without a heading of their own. Renders nothing when there are none. */
function RecommendedList({ items }: { items: Suggestion[] }) {
  const [missing, setMissing] = useState<Missing | null>(null)
  const [open, setOpen] = useState(false)

  return (
    <div className="space-y-5">
      {GROUPS.map(({ mode, title }) => {
        const rows = items.filter((item) => item.mode === mode)
        if (rows.length === 0) return null
        return (
          <div key={mode}>
            <p className="text-[13px] text-muted-foreground">{title}</p>
            <ul className="divide-y divide-border">
              {rows.map((item) => (
                <li key={item.career}>
                  <Row
                    item={item}
                    onMissing={(next) => {
                      setMissing(next)
                      setOpen(true)
                    }}
                  />
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      {/* `missing` stays set while closing, so the note does not blank mid-animation. */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>{missing ? <MissingNote item={missing} /> : null}</DialogContent>
      </Dialog>
    </div>
  )
}

function useRecommended(kind: RecommendKind, id: string | null | undefined): Suggestion[] {
  const [loaded, setLoaded] = useState<{ key: string; items: Suggestion[] } | null>(null)
  const key = id ? `${kind}:${id}` : ""

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    void fetchRecommended(kind, id, controller.signal).then((items) => {
      if (!controller.signal.aborted) setLoaded({ key: `${kind}:${id}`, items })
    })
    return () => controller.abort()
  }, [kind, id])

  return loaded?.key === key ? loaded.items : []
}

/** On every listing page, right after its drawers. */
export function Recommended({ kind, id }: { kind: RecommendKind; id: string | null | undefined }) {
  const items = useRecommended(kind, id)
  if (items.length === 0) return null
  return (
    <section>
      <h2 className="mb-3 font-display text-[18px] font-bold leading-tight text-foreground">Recommended</h2>
      <RecommendedList items={items} />
    </section>
  )
}
