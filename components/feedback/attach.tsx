"use client"

/**
 * Attaching things to a Talk to UP message: images, listings, playlists or any
 * UP page link. `AttachBar` is the button plus what is picked; `AttachmentList`
 * shows what a sent message carries.
 */

import Link from "next/link"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { IconType } from "react-icons"
import {
  RiAttachment2,
  RiBriefcaseLine,
  RiCalendarEventLine,
  RiCloseLine,
  RiBookOpenLine,
  RiImageAddLine,
  RiLink,
  RiLoader4Line,
  RiLightbulbLine,
  RiPlayList2Line,
} from "react-icons/ri"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { fetchHomeListPage, type HomeListType } from "@/lib/fetch-home-list-page"
import { fetchDiscoverPage } from "@/lib/playlist-engagement"
import {
  MAX_ATTACHMENTS,
  MAX_IMAGES,
  type AttachmentKind,
  type DraftAttachment,
  type FeedbackAttachment,
  type ListingKind,
} from "@/lib/feedback"
import { cn } from "@/lib/utils"

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080"

const ICONS: Record<AttachmentKind, IconType> = {
  opportunity: RiLightbulbLine,
  job: RiBriefcaseLine,
  event: RiCalendarEventLine,
  resource: RiBookOpenLine,
  playlist: RiPlayList2Line,
  link: RiLink,
  image: RiImageAddLine,
}

type Tab = ListingKind | "playlist" | "link"

const TABS: { value: Tab; label: string }[] = [
  { value: "opportunity", label: "Opportunities" },
  { value: "job", label: "Jobs" },
  { value: "event", label: "Events" },
  { value: "resource", label: "Resources" },
  { value: "playlist", label: "Playlists" },
  { value: "link", label: "Any UP link" },
]

const LIST_TYPE: Record<ListingKind, HomeListType> = {
  opportunity: "opportunities",
  job: "jobs",
  event: "events",
  resource: "resources",
}

type Found = { id: string; title: string }

async function findItems(tab: Exclude<Tab, "link">, term: string): Promise<Found[]> {
  if (tab === "playlist") {
    const page = await fetchDiscoverPage({ seed: null, q: term, limit: 10 })
    return page.playlists.map((p) => {
      const row = p as { _id?: string; name?: string; title?: string }
      return { id: String(row._id), title: row.name || row.title || "Playlist" }
    })
  }
  const page = await fetchHomeListPage({
    type: LIST_TYPE[tab],
    cursorLastId: null,
    backendUrl: API_BASE_URL,
    query: { search: term },
    cache: false,
    throwOnError: true,
  })
  return page.items.slice(0, 10).map((i) => {
    const row = i as { _id?: string; title?: string }
    return { id: String(row._id), title: row.title || "Untitled" }
  })
}

/** A pasted UP address or path, as a path. Null when it isn't an UP page. */
export function toUpPath(input: string, origin: string): string | null {
  const raw = input.trim()
  if (!raw || /\s/.test(raw)) return null
  if (raw.startsWith("/")) return raw.startsWith("//") ? null : raw.slice(0, 300)
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    const ours = url.origin === origin || /(^|\.)glowupchannel\.com$/i.test(url.hostname)
    return ours ? `${url.pathname}${url.search}`.slice(0, 300) : null
  } catch {
    return null
  }
}

function keyOf(d: DraftAttachment) {
  if (d.kind === "image") return `image:${d.file.name}:${d.file.size}:${d.file.lastModified}`
  return d.kind === "link" ? `link:${d.path}` : `${d.kind}:${d.id}`
}

function Picker({ onPick, picked }: { onPick: (d: DraftAttachment) => void; picked: Set<string> }) {
  const [tab, setTab] = useState<Tab>("opportunity")
  const [term, setTerm] = useState("")
  const [link, setLink] = useState("")
  const [items, setItems] = useState<Found[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (tab === "link") return
    let stale = false
    setItems(null)
    setFailed(false)
    const timer = setTimeout(() => {
      findItems(tab, term.trim())
        .then((found) => !stale && setItems(found))
        .catch(() => {
          if (stale) return
          setItems([])
          setFailed(true)
        })
    }, 300)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [tab, term])

  const addLink = () => {
    const path = toUpPath(link, window.location.origin)
    if (!path) {
      toast.error("Paste a link to a page on UP.")
      return
    }
    onPick({ kind: "link", path, title: path })
  }

  const inputClass =
    "min-h-11 w-full rounded-full border border-border bg-background px-4 text-[16px] text-foreground outline-none placeholder:text-muted-foreground focus:border-up-orange"

  return (
    <div className="min-w-0">
      <div role="tablist" aria-label="What to attach" className="scrollbar-hide flex gap-1.5 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => setTab(t.value)}
            className={cn(
              "min-h-9 shrink-0 whitespace-nowrap rounded-full px-3 text-[13px] font-medium transition-colors",
              tab === t.value ? "bg-up-solid font-semibold text-up-on-solid" : "text-muted-foreground hover:bg-up-fill hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "link" ? (
        <div className="mt-3 space-y-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addLink()
            }}
            placeholder="Paste a link to any UP page"
            aria-label="UP page link"
            className={inputClass}
          />
          <Button type="button" onClick={addLink} disabled={!link.trim()} className="h-11 w-full rounded-full">
            Attach link
          </Button>
        </div>
      ) : (
        <>
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search" aria-label="Search" className={cn(inputClass, "mt-3")} />
          <div className="mt-2 h-64 overflow-y-auto">
            {items === null ? (
              <RiLoader4Line className="mx-auto mt-8 h-5 w-5 animate-spin text-muted-foreground" aria-label="Searching" />
            ) : items.length === 0 ? (
              <p className="mt-8 text-center text-sm text-muted-foreground">{failed ? "Search didn't load. Try again." : "Nothing found."}</p>
            ) : (
              <ul className="space-y-1">
                {items.map((item) => {
                  const Icon = ICONS[tab]
                  const added = picked.has(`${tab}:${item.id}`)
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => onPick({ kind: tab, id: item.id, title: item.title })}
                        className="flex min-h-11 w-full items-center gap-2.5 rounded-up-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-up-fill disabled:opacity-50"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-up-orange" aria-hidden />
                        <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
                        {added ? <span className="shrink-0 text-[12px] text-muted-foreground">Added</span> : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function Thumb({ file }: { file: File }) {
  const url = useMemo(() => URL.createObjectURL(file), [file])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="h-8 w-8 shrink-0 rounded-md object-cover" />
}

/**
 * With `children` (a chat composer) the button is a paperclip on the same row as
 * them; alone, it is a labelled button.
 */
export function AttachBar({
  value,
  onChange,
  children,
}: {
  value: DraftAttachment[]
  onChange: (next: DraftAttachment[]) => void
  children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const picked = useMemo(() => new Set(value.map(keyOf)), [value])
  const full = value.length >= MAX_ATTACHMENTS

  const add = (drafts: DraftAttachment[]) => {
    const next = [...value]
    for (const d of drafts) {
      if (next.some((n) => keyOf(n) === keyOf(d))) continue
      if (next.length >= MAX_ATTACHMENTS) {
        toast.error(`You can attach up to ${MAX_ATTACHMENTS} things.`)
        break
      }
      if (d.kind === "image" && next.filter((n) => n.kind === "image").length >= MAX_IMAGES) {
        toast.error(`You can attach up to ${MAX_IMAGES} images.`)
        break
      }
      next.push(d)
    }
    onChange(next)
  }

  const addFiles = (files: FileList | null) => {
    const chosen = Array.from(files ?? [])
    const small = chosen.filter((f) => f.size <= 10 * 1024 * 1024)
    if (small.length < chosen.length) toast.error("A picture over 10 MB was left out.")
    add(small.map((file) => ({ kind: "image", file, title: file.name })))
    if (fileRef.current) fileRef.current.value = ""
  }

  return (
    <div className="min-w-0">
      {value.length ? (
        <ul className="mb-2 flex flex-wrap gap-2" aria-label="Attached">
          {value.map((d) => {
            const Icon = ICONS[d.kind]
            return (
              <li key={keyOf(d)} className="flex max-w-full items-center gap-2 rounded-full border border-border bg-card py-1 pl-2 pr-1 text-[13px] text-foreground">
                {d.kind === "image" ? <Thumb file={d.file} /> : <Icon className="h-4 w-4 shrink-0 text-up-orange" aria-hidden />}
                <span className="max-w-[180px] truncate font-medium">{d.title}</span>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((v) => keyOf(v) !== keyOf(d)))}
                  aria-label={`Remove ${d.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-up-fill hover:text-foreground"
                >
                  <RiCloseLine className="h-4 w-4" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}

      <input ref={fileRef} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => addFiles(e.target.files)} />
      {children ? (
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={full}
            aria-label="Attach"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-up-fill disabled:opacity-40"
          >
            <RiAttachment2 className="h-5 w-5" aria-hidden />
          </button>
          {children}
        </div>
      ) : (
        <Button type="button" variant="outline" onClick={() => setOpen(true)} disabled={full} className="h-10 rounded-full">
          <RiAttachment2 className="mr-1.5 h-4 w-4" aria-hidden />
          Attach
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md font-sans">
          <DialogTitle>Attach</DialogTitle>
          <DialogDescription className="sr-only">Add an image or something from UP to your message.</DialogDescription>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setOpen(false)
              fileRef.current?.click()
            }}
            className="h-11 w-full rounded-full"
          >
            <RiImageAddLine className="mr-1.5 h-4 w-4" aria-hidden />
            Upload images
          </Button>
          <Picker
            picked={picked}
            onPick={(d) => {
              add([d])
              setOpen(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function AttachmentList({ items }: { items?: FeedbackAttachment[] }) {
  if (!items?.length) return null
  const images = items.filter((a) => a.kind === "image")
  const others = items.filter((a) => a.kind !== "image")
  return (
    <div className="my-1.5 space-y-1.5">
      {images.length ? (
        <div className="flex flex-wrap gap-1.5">
          {images.map((a) => (
            <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt="Attached image" className="h-28 rounded-up-md object-cover" />
            </a>
          ))}
        </div>
      ) : null}
      {others.map((a) => {
        const Icon = ICONS[a.kind] ?? RiLink
        return (
          <Link key={a.url} href={a.url} className="flex min-h-10 items-center gap-2 rounded-up-lg border border-border bg-card px-3 text-sm font-semibold text-foreground hover:border-up-orange">
            <Icon className="h-4 w-4 shrink-0 text-up-orange" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{a.title}</span>
          </Link>
        )
      })}
    </div>
  )
}
